// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// functions/ is the Cloud Functions package (its own node_modules and build
// output): never part of the app bundle, and not worth watching.
const functionsDir = path.join(__dirname, 'functions').replace(/[\\/]/g, '[\\\\/]');
config.resolver.blockList = [
  ...[config.resolver.blockList].flat().filter(Boolean),
  new RegExp(`^${functionsDir}[\\\\/].*$`),
];

module.exports = config;
