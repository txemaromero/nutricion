# Manual de instalación del entorno

Guía para instalar el entorno de desarrollo de **Nutrición**, ejecutar la app y generar el APK. Se ha probado en Windows 11; en macOS y Linux los pasos son los mismos y solo cambian las rutas.

Hay dos modos de trabajo:

- **Con la Firebase Emulator Suite**: no necesita cuenta ni proyecto en Firebase. Es el modo por defecto, el de los tests y el de las pruebas E2E.
- **Con un proyecto Firebase real**: hace falta para Google Sign-In real y para distribuir el APK.

## 1. Requisitos

| Herramienta    | Versión                                                  | Para qué                                                                                                                            |
| -------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Node.js        | 24 LTS (incluye npm 11)                                  | Todo el proyecto                                                                                                                    |
| Git            | 2.40 o superior                                          | Clonar el repositorio                                                                                                               |
| JDK 25         | **25**, el Java por defecto (en el `PATH`)               | Emuladores de Firebase (`firebase-tools` 16 exige Java 25) y Maestro                                                                |
| JDK 21         | **21** (Temurin), solo en `JAVA_HOME` al compilar        | Gradle: su compilación todavía no funciona con el JDK 25                                                                            |
| Android SDK    | platform-tools, emulator e imagen de Android 16 (API 36) | Compilar y ejecutar en Android. La primera compilación descarga sola la plataforma, las build-tools, el NDK y CMake que pide Gradle |
| AVD            | Pixel 7, API 36, imagen con Google Play                  | Emulador Android                                                                                                                    |
| Maestro        | 2.x                                                      | Pruebas E2E                                                                                                                         |
| Cuenta de Expo | —                                                        | Solo para generar el APK con EAS                                                                                                    |

Firebase CLI (`firebase-tools`) está en las dependencias de desarrollo: no hace falta instalarlo aparte (se usa con `npx firebase`). `eas-cli` también se usa con `npx`.

### Android SDK sin Android Studio (Windows)

1. Descarga las _command-line tools_ de <https://developer.android.com/studio#command-line-tools-only> y descomprímelas en `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest`.
2. Con el JDK 21 en `JAVA_HOME`, instala los paquetes y acepta las licencias:

   ```powershell
   $sdk = "$env:LOCALAPPDATA\Android\Sdk"
   & "$sdk\cmdline-tools\latest\bin\sdkmanager.bat" "platform-tools" "emulator" "system-images;android-36;google_apis_playstore;x86_64"
   & "$sdk\cmdline-tools\latest\bin\sdkmanager.bat" --licenses
   & "$sdk\cmdline-tools\latest\bin\avdmanager.bat" create avd -n Pixel_7_API_36 -k "system-images;android-36;google_apis_playstore;x86_64" -d pixel_7
   ```

3. Define `ANDROID_HOME` apuntando a `%LOCALAPPDATA%\Android\Sdk` y añade `platform-tools` y `emulator` al `PATH`.

Con Android Studio basta con crear el AVD desde el _Device Manager_.

### Dos JDK: el 25 por defecto y el 21 para Gradle

Los emuladores de Firebase y Maestro usan el `java` del `PATH`, que tiene que ser el JDK 25: `firebase-tools` 16 no arranca los emuladores con una versión anterior. Gradle, en cambio, usa `JAVA_HOME`. Fija el JDK 21 solo en la terminal en la que compilas, sin tocar el `PATH` (decisión D-34):

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\Temurin\jdk-21.0.13.1+2"   # ajusta a tu ruta
```

### Maestro (Windows)

1. Descarga `maestro.zip` de <https://github.com/mobile-dev-inc/maestro/releases/latest> y descomprímelo en `%LOCALAPPDATA%\Programs\maestro`.
2. Añade `%LOCALAPPDATA%\Programs\maestro\bin` al `PATH`.
3. Comprueba la instalación con `maestro --version`.

## 2. Clonar e instalar

```bash
git clone https://github.com/jmratwork/nutricion.git
cd nutricion
npm ci
npm ci --prefix functions   # Cloud Functions (Open Food Facts, registro de productos y alertas de AESAN)
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
```

`.env` no se sube nunca al repositorio. Sus variables `EXPO_PUBLIC_*` acaban dentro de la app: son identificadores, no secretos. El fichero `.env.example` explica cada una.

Open Food Facts pide un email de contacto en el `User-Agent` de quien usa su API. Desde la decisión D-25 quienes llaman a OFF son las Cloud Functions: `lookupProduct` y, desde D-28, `registerProduct`; `syncFoodAlerts` lo pone también al leer la web de AESAN (D-33). La app ya no llama a OFF. Para que lleve el email también en los emuladores, copia `functions/.env.example` a `functions/.env.local` y rellena `OFF_CONTACT_EMAIL`. Este fichero no se sube al repositorio.

## 3. Ejecutar con los emuladores de Firebase

Con `EXPO_PUBLIC_USE_EMULATORS=true` (el valor del ejemplo), la app usa los emuladores locales. En el emulador Android, `localhost` se traduce solo a `10.0.2.2`.

1. Arranca los emuladores en una terminal: Auth 9099, Firestore 8080, Storage 9199, Functions 5001 e interfaz web en <http://127.0.0.1:4000>. El comando compila antes las funciones (`npm run build:functions`). Si cambias `functions/src` o el código que comparten con la app, vuelve a compilarlas con ese mismo comando: el emulador recarga las funciones compiladas.

   ```bash
   npm run emulators           # datos en memoria
   npm run emulators:persist   # o bien: carga emulator-data/ al arrancar y guarda en él los datos al salir
   ```

2. Carga el catálogo de patologías, reglas y recomendaciones con `npm run seed`. Si no lo cargas, la app usa la copia incluida en el código y lo avisa en la pantalla de patologías.
3. Arranca el emulador Android con `emulator -avd Pixel_7_API_36`.
4. Compila e instala la _development build_. Solo hace falta la primera vez y cada vez que cambien dependencias nativas. Tarda unos 10 minutos.

   ```powershell
   # Windows: JAVA_HOME al JDK 21 en la sesión (ver arriba)
   npx expo run:android
   ```

   Google Sign-In necesita código nativo, así que la app **no funciona en Expo Go**.

5. Las veces siguientes basta con `npm start` y abrir la app instalada.

**Alertas alimentarias con los emuladores.** El emulador no ejecuta funciones programadas, así que `syncFoodAlerts` no copia las alertas de AESAN. Con los emuladores en marcha, `npm run alerts:sync` hace lo mismo que la función: lee la web de AESAN y guarda las alertas nuevas en el emulador (decisión D-33). Las notificaciones de alertas usan módulos nativos nuevos (`expo-notifications` y `expo-background-task`): si ya tenías instalada la _development build_, vuelve a compilarla (paso 4).

**Emails con los emuladores.** El emulador de Auth no envía correos: escribe en su terminal el enlace de cada mensaje (verificar el email, restablecer la contraseña o cambiar el email). Ábrelo en el navegador del ordenador; en el de restablecer la contraseña, cambia antes `NEW_PASSWORD_HERE` por la contraseña nueva. Tras verificar el email, el aviso de Inicio desaparece al volver a la app.

**Google con los emuladores.** Sin `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, el botón «Continuar con Google» inicia sesión con una cuenta de Google emulada. Así se puede probar todo el flujo sin un proyecto real.

**Web.** `npm run web` abre la app en el navegador. La cámara funciona si el navegador lo permite; si no, queda la entrada manual del código.

## 4. Proyecto Firebase real

1. En la [consola de Firebase](https://console.firebase.google.com), crea el proyecto en el **plan Blaze** y activa:
   - **Authentication**, con los proveedores Email/Contraseña y Google;
   - **Firestore**, con la ubicación `europe-southwest1` (Madrid), la misma región que las funciones `lookupProduct` y `registerProduct`;
   - **Storage**, también en `europe-southwest1`.

   Storage y Cloud Functions necesitan el plan Blaze, que incluye una cuota gratuita. La de Storage solo existe en tres regiones de Estados Unidos: en Madrid las fotos se cobran a la tarifa normal de Cloud Storage, unos céntimos con fotos de este tamaño ([condiciones de Storage desde septiembre de 2024](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)). Para no llevarte sorpresas, crea una alerta de presupuesto en Google Cloud (_Facturación › Presupuestos y alertas_), por ejemplo de 5 €.

   En _Configuración del proyecto_, pon «Nutrición» como **nombre público**: es el que aparece en los emails de Firebase (verificar el email, restablecer la contraseña, confirmar el cambio de email). La app los pide en español (`auth.languageCode = 'es'`).

2. Registra una **app web** y copia su configuración en las variables `EXPO_PUBLIC_FIREBASE_*` de `.env`.
3. Registra una **app Android** con el paquete `com.nutricion.app` y añade las huellas SHA-1 y SHA-256 de cada keystore que firme la app:
   - keystore de depuración (builds locales):

     ```bash
     keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android
     ```

   - keystore de EAS (el APK de `preview`): `npx eas-cli credentials -p android` muestra sus huellas.
4. En _Authentication > Sign-in method > Google_, copia el **ID de cliente web** en `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
5. Copia `functions/.env.example` a `functions/.env.<id-del-proyecto>` y rellena `OFF_CONTACT_EMAIL`. Cambia `ENFORCE_APP_CHECK` a `false` (el ejemplo trae `true`) hasta completar el apartado 4.1.
6. Despliega las reglas, los índices y las funciones (`lookupProduct`, `registerProduct` y `syncFoodAlerts`). `predeploy` las compila antes de subirlas. Indica siempre el proyecto con `--project`: el de `.firebaserc` es `demo-nutricion`, el de los emuladores.

   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes,storage,functions --project <id-del-proyecto>
   ```

   - **Regiones.** `lookupProduct` y `registerProduct` van a Madrid (`europe-southwest1`), con Firestore. `syncFoodAlerts` es una función programada y va a Bélgica (`europe-west1`): la ejecuta Cloud Scheduler, que [no existe en Madrid](https://docs.cloud.google.com/scheduler/docs/locations), y Firebase crea su tarea en la región de la función (decisión D-33).
   - **La primera vez** la CLI activa las API que necesitan las funciones (Cloud Build, Artifact Registry, Cloud Run, Eventarc, Pub/Sub y Cloud Scheduler). Si el despliegue falla por una API recién activada, espera unos minutos y repítelo.
   - Si la CLI pregunta cuántos días guardar las imágenes de los contenedores de las funciones, basta con 1: las antiguas solo ocupan espacio de pago.
   - **Las alertas sin esperar 6 horas:** en la consola de Google Cloud, _Cloud Scheduler_ (región `europe-west1`), la tarea `firebase-schedule-syncFoodAlerts-europe-west1` › _Forzar ejecución_. Su registro aparece en _Functions › syncFoodAlerts › Registros_.

   Las reglas de Storage consultan Firestore para impedir que se cambie la foto de un producto ya registrado (decisión D-28). La primera vez, la CLI pide conceder a Storage un rol de IAM para leer Firestore: acepta. Si lo deniegas, las subidas de fotos fallarán hasta concederlo, desde la CLI o desde la consola.

7. Carga el catálogo con una cuenta de servicio. El JSON de la cuenta de servicio no se sube al repositorio.

   ```bash
   # PowerShell: $env:FIREBASE_PROJECT_ID="<id>"; $env:GOOGLE_APPLICATION_CREDENTIALS="C:\ruta\service-account.json"
   npm run seed -- --prod
   ```

8. Pon `EXPO_PUBLIC_USE_EMULATORS=false` en `.env` y reinicia Metro con `npx expo start --clear`.

### 4.1 App Check

App Check hace que Firestore, Storage y las funciones solo respondan a la app auténtica (decisión D-25). Actívalo en este orden; los menús están en _Security > App Check_.

1. **App Android con Play Integrity:**
   - Activa la API de Play Integrity en el proyecto de Google Cloud.
   - Registra la app Android con el proveedor Play Integrity y la huella **SHA-256** de cada keystore que firme la app (depuración y EAS).
   - Mientras distribuyas el APK fuera de Google Play, en la configuración de Play Integrity pon _PLAY_RECOGNIZED_ y _LICENSED_ como «no requerido» y deja la integridad del dispositivo. Los emuladores sin Google Play no pasan esta comprobación: usa el token de depuración del punto 3.
   - En `.env` (y en EAS) escribe el **App ID** de la app Android (`1:…:android:…`) en `EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID` y su **clave de API** en `EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY`. Los dos están en _Configuración del proyecto > Tus apps_ o en el `google-services.json` que descarga la consola (campos `mobilesdk_app_id` y `current_key`); el fichero en sí no hace falta.
2. **App web con reCAPTCHA Enterprise:**
   - Crea una clave web basada en puntuación, sin casilla de verificación, con tus dominios. No añadas `localhost`.
   - Regístrala en App Check y escríbela en `EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`.
3. **Desarrollo contra el proyecto real:**
   - Genera un UUID y regístralo como token de depuración de la **app web**: _Apps > ⋮ > Administrar tokens de depuración_. El SDK JS lo canjea con el ID de la app web.
   - Escríbelo en `EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN`. Solo se usa en _development builds_ (`__DEV__`). Nunca lo configures en EAS: dejaría pasar a cualquiera.
4. **Comprueba las métricas.** Usa la app y revisa en App Check que las peticiones a Firestore, Storage y Functions aparecen como **verificadas**.
5. **Exige App Check:**
   - Pulsa _Aplicar_ en Firestore y en Storage; tarda hasta 15 minutos en surtir efecto.
   - Pon `ENFORCE_APP_CHECK=true` en `functions/.env.<id-del-proyecto>` y vuelve a desplegar con `npx firebase deploy --only functions --project <id-del-proyecto>`.

Con los emuladores no hace falta nada de esto: no aplican App Check.

### 4.2 Comprobaciones con el proyecto real

Lo que los emuladores no pueden probar y queda pendiente de comprobar con el proyecto real:

- **Google Sign-In real** en el APK (huellas del apartado 4, paso 3) y en la web.
- **Emails de Firebase:** llegan en español y con el nombre «Nutrición» (verificación, contraseña y cambio de email), y tras abrir el de verificación el aviso de Inicio desaparece al volver a la app.
- **App Check:** las peticiones aparecen como verificadas con Play Integrity y, tras exigirlo, la app sigue funcionando (D-25).
- **Foto de un producto nuevo:** se puede subir mientras el código no tiene producto y deja de poder cambiarse cuando ya lo tiene (regla entre servicios, D-28).
- **Cambio de email:** tras aplicar el enlace, las sesiones abiertas en otros dispositivos se cierran (D-30).
- **Alertas de AESAN:** tras forzar la ejecución de `syncFoodAlerts`, su registro dice cuántas alertas ha copiado y la app las muestra (D-33).
- **Caché de Open Food Facts:** un producto escaneado por primera vez aparece en `products`, con `source: 'off'` (D-25).

## 5. Generar el APK con EAS

`eas.json` define dos perfiles:

- `development`: _development build_ instalable;
- `preview`: APK autónomo para distribuir.

1. Inicia sesión y vincula el proyecto:

   ```bash
   npx eas-cli login
   npx eas-cli init
   ```

   `init` crea el proyecto en Expo y te pide añadir su `projectId` a la configuración (`extra.eas.projectId` en `app.config.ts`).

2. EAS no lee el `.env` local, que está en `.gitignore`. Crea las mismas variables en el entorno `preview` de EAS, una por variable:

   ```bash
   npx eas-cli env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility plaintext
   # … resto de EXPO_PUBLIC_FIREBASE_* y EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
   npx eas-cli env:create --environment preview --name EXPO_PUBLIC_USE_EMULATORS --value false --visibility plaintext
   # App Check (apartado 4.1): EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID y EXPO_PUBLIC_FIREBASE_ANDROID_API_KEY.
   # Nunca EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN ni EXPO_PUBLIC_OFF_CONTACT_EMAIL.
   ```

   Las variables `EXPO_PUBLIC_*` quedan escritas dentro del APK, que puede abrir cualquiera. Por eso no van ni el token de depuración, que dejaría pasar App Check, ni tu email: la app ya no llama a Open Food Facts (lo hacen las funciones, con su `OFF_CONTACT_EMAIL`).

3. Lanza la compilación:

   ```bash
   npx eas-cli build -p android --profile preview
   ```

   EAS genera y guarda el keystore de la app. Registra sus huellas en Firebase (apartado 4, paso 3) para que funcione Google Sign-In, y la SHA-256 también en App Check (apartado 4.1).

4. Descarga el `.apk` del enlace que devuelve EAS e instálalo con `adb install nutricion.apk`, o ábrelo en el dispositivo.

## 6. Pruebas

| Comando                                                       | Qué hace                                             |
| ------------------------------------------------------------- | ---------------------------------------------------- |
| `npm run lint` · `npm run typecheck` · `npm run format:check` | Calidad estática                                     |
| `npm test`                                                    | Tests unitarios con cobertura                        |
| `npm run test:integration`                                    | Tests contra los emuladores (los arranca y los para) |
| `npm run e2e`                                                 | Flujos de Maestro (ver `docs/PRUEBAS.md`)            |
| `npm run e2e:web`                                             | Pruebas de Cypress en la versión web                 |

Para `npm run e2e` tienen que estar abiertos el emulador Android con la _development build_ instalada y Metro (`npm start`). Maestro tiene que estar en el `PATH` y usa el mismo Java que los emuladores, el 25. El comando arranca los emuladores de Firebase, carga los datos de prueba y ejecuta los flujos. Si los emuladores ya están en marcha, usa `npm run e2e:flows`.

`npm run e2e:web` no necesita nada abierto: exporta la web, arranca los emuladores y ejecuta Cypress con su propio navegador, que se descarga al instalar las dependencias (en la caché de Cypress, fuera del proyecto). Para escribir pruebas nuevas, con los emuladores en marcha (`npm run emulators`) y la web (`npm run web`), carga los datos con `npx tsx scripts/e2e-setup.ts` y abre Cypress con `npx cypress open --config baseUrl=http://localhost:8081`.

Las E2E también se ejecutan en GitHub Actions, cada lunes a las 04:37 UTC o a mano: en GitHub, **Actions › E2E › Run workflow**, o `gh workflow run e2e.yml`. Las de Android tardan unos 14 minutos, y 16 más si ha cambiado algo nativo y hay que compilar la _development build_; las web, unos 3. Si fallan, las capturas y los registros quedan en los artefactos de la ejecución (`e2e-registros` y `e2e-web-registros`).

## 7. Problemas conocidos (Windows)

- **`Filename longer than 260 characters` al compilar.** Lo resuelve el plugin `plugins/withCmakeObjectPathMax.js`, que fija `CMAKE_OBJECT_PATH_MAX=240` (decisión D-17). Si vuelve a aparecer, clona el proyecto en una ruta más corta.
- **Gradle falla con `Unsupported class file major version`.** Gradle está usando el JDK 25 del sistema: fija el JDK 21 en `JAVA_HOME` en la sesión.
- **Los emuladores no arrancan: `firebase-tools no longer supports Java version before 25`.** El `java` del `PATH` es el JDK 21, por ejemplo porque lo antepusiste en la sesión. Deja el 25 en el `PATH`: a Gradle le basta con `JAVA_HOME`.
- **El _Gradle worker_ se cae o tarda mucho.** No compiles Android a la vez que se ejecutan Jest y los emuladores: el equipo se satura.
- **Maestro no consigue ocultar el teclado y los flujos vuelven a Bienvenida.** Gboard ha pasado a su barra flotante de teclado físico, que no se cierra con «Atrás». Suele ocurrir después de escribir en el emulador con `adb shell input`. Reinicia el emulador y lanza las E2E sin escribir antes a mano.
- **Maestro falla con `device offline` o `Device server died`.** La conexión de adb con el emulador se ha degradado tras horas encendido. Cierra el emulador y vuelve a arrancarlo.
- **`Failed to start functions in …: Failed to load function` en el emulador.** La primera llamada a cada función arranca un proceso nuevo (_worker_). Con el equipo saturado (emulador Android, Metro y Maestro a la vez), ese arranque puede superar el plazo de 30 s del emulador, y la petición se queda sin respuesta hasta que la app desiste a los 70 s. Por eso los scripts que arrancan los emuladores fijan `FUNCTIONS_DISCOVERY_TIMEOUT=120` con `cross-env`. Si arrancas `firebase emulators:start` a mano, fija tú esa variable. En condiciones normales el _worker_ arranca en unos 3-6 s.
- **`firebase emulators:export` falla con `EPERM`.** Metro u otro proceso que vigila la carpeta del proyecto bloquea el renombrado final. Copia la carpeta temporal `firebase-export-*` a `emulator-data/` y bórrala.
- **La app se recarga al escribir con Maestro dentro de un diálogo.** En la _development build_, pulsar dos veces la «r» recarga la app (el atajo de React Native), y dentro de un `Modal` las teclas también le llegan. Si el texto que escribe Maestro tiene «rr» (por ejemplo, «Recorrido»), la app se recarga. No pasa en el APK ni con el teclado de la pantalla: usa textos sin «rr» en los diálogos.
- **Sesión cerrada tras reiniciar los emuladores.** El emulador de Auth no conserva los tokens, aunque se importen los datos: vuelve a iniciar sesión. Con Firebase real no ocurre.
