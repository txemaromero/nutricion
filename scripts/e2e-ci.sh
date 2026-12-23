#!/usr/bin/env bash
# E2E in CI (.github/workflows/e2e.yml, D-24):
#   metro    before the Android emulator boots: starts Metro and builds the
#            app's bundle, so that both do not compete for the runner's 2 cores.
#   flows    once the emulator is up: installs the development build, waits
#            for the device to calm down and runs `npm run e2e:ci` (Firebase
#            emulators, test data and `maestro` below).
#   maestro  the flows of e2e/config.yaml in order, one Maestro run each.
set -euo pipefail

start_metro() {
  # Metro serves the JS: the development build holds only the native code.
  # It keeps running in the background for the rest of the job.
  nohup npx expo start --port 8081 > metro.log 2>&1 &
  for _ in $(seq 1 90); do
    if curl -fs http://localhost:8081/status | grep -q running; then break; fi
    sleep 2
  done
  # The bundle the app will ask for: its URL comes from the manifest Metro
  # gives the development build.
  local bundle_url
  bundle_url=$(
    curl -fs -H 'expo-platform: android' -H 'accept: application/expo+json,application/json' \
      http://localhost:8081/ |
      node -e "let s='';process.stdin.on('data',(d)=>(s+=d)).on('end',()=>console.log(JSON.parse(s).launchAsset.url))"
  )
  echo "Building the bundle: ${bundle_url%%\?*}"
  time curl -fs -o /dev/null "$bundle_url"
}

# Every 15 s: the runner's memory and load, the adb link and the processes
# taking the most memory, to tell a full runner from a broken adb link.
monitor_runner() {
  while true; do
    {
      date -u +%T
      free -m | awk 'NR > 1 { printf "  %s used %s MB, available %s MB\n", $1, $3, $7 }'
      echo "  load $(cut -d' ' -f1-3 /proc/loadavg)"
      echo "  adb: $(adb devices | sed -n 2p)"
      ps -eo rss=,comm= --sort=-rss | head -n 6 | awk '{ printf "  %6d MB %s\n", $1 / 1024, $2 }'
    } >> ci-monitor.log 2>&1
    sleep 15
  done
}

run_flows() {
  adb install -r "${APK:?APK must be the path of the development build}"
  # After booting (and installing) Android keeps busy for a while. With both
  # cores taken, the system stops answering and shows "… isn't responding"
  # over the app. Wait until its 1-minute load falls below 2, up to 3 minutes.
  for _ in $(seq 1 18); do
    load=$(adb shell cat /proc/loadavg | cut -d' ' -f1)
    echo "Device load: $load"
    if awk -v l="$load" 'BEGIN { exit !(l < 2) }'; then break; fi
    sleep 10
  done

  monitor_runner &
  local monitor=$!
  # The whole device log, not only the part of each flow Maestro keeps.
  adb logcat -v threadtime > device-logcat.log 2>&1 &
  local status=0
  npm run e2e:ci || status=$?

  kill "$monitor" 2>/dev/null || true
  echo "--- Runner: last samples ---"
  tail -n 40 ci-monitor.log || true
  echo "--- Kernel: out-of-memory messages ---"
  sudo dmesg | grep -i -E 'out of memory|oom-kill|killed process' | tail -n 10 || true
  echo "--- adb ---"
  adb devices -l || true
  tail -n 60 /tmp/adb.*.log 2>/dev/null || true
  return "$status"
}

# In CI the adb link with the emulator sometimes drops and comes back, and a
# Maestro run does not recover from it: every later flow fails at once. One
# run per flow starts each one on a fresh connection.
run_maestro() {
  local failed=0 flow
  for flow in $(sed -n '/flowsOrder:/,$ s/^ *- //p' e2e/config.yaml); do
    timeout 120 adb wait-for-device
    echo "=== $flow ($(adb devices -l | grep -o 'transport_id:[0-9]*'))"
    maestro test "e2e/$flow.yaml" || failed=1
  done
  return "$failed"
}

case "${1:-}" in
  metro) start_metro ;;
  flows) run_flows ;;
  maestro) run_maestro ;;
  *)
    echo "Usage: $0 metro|flows|maestro" >&2
    exit 2
    ;;
esac
