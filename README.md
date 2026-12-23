# Nutrición

App móvil que escanea el código de barras de un alimento, consulta [Open Food Facts](https://world.openfoodfacts.org) y dice si es adecuado para las patologías, alergias e intolerancias del usuario. Está pensada para personas mayores: letra grande, alto contraste y veredictos que se entienden sin color.

Android es el objetivo principal, la web es secundaria y el código está preparado para iOS.

## Demostración

Recorrido completo por la app en el emulador de Android (10 min 45 s, con subtítulos y sin sonido): registro, patologías, escaneo y veredicto, producto nuevo, datos que faltan, inicio e historial, alertas alimentarias, perfil, letra al 200 %, modo sin conexión, verificación del email y eliminación de la cuenta.

<p align="center">
  <a href="demo.webp"><img src="demo.webp" alt="Recorrido animado por la app Nutrición en un teléfono Android, con subtítulos en español"></a>
</p>

La usuaria, el producto registrado y la alerta que llega como notificación son ejemplos creados para la demostración. Los códigos de barras se escriben a mano porque la cámara del emulador no puede leer uno real, y el enlace de verificación del email lo genera el emulador de Firebase, que no envía correos.

## Qué hace

- **Escanear** con la cámara o escribir el código a mano. La app evalúa el producto con un motor de reglas y muestra:
  - un veredicto global (**Apto**, **Precaución**, **No recomendado** o **Sin datos suficientes**) con icono, texto y color;
  - el veredicto y los motivos por cada patología;
  - el Nutri-Score 2023, con un semáforo de nutrientes, los ingredientes y los alérgenos;
  - un botón para escuchar el resultado en voz alta, en español.
- **Completar los datos que faltan:** si al producto le falta algún dato para evaluarlo, el usuario puede copiarlo del envase. Se guarda solo para él: cambia su evaluación, no la de los demás.
- **Registrar productos** que Open Food Facts no conoce: formulario con foto y Nutri-Score calculado al momento. El servidor comprueba antes que el producto no existe y calcula él mismo el Nutri-Score, para que nadie pueda publicar datos falsos para los demás.
- **Inicio:** saludo, últimos productos, gráfico por veredicto y hábitos recomendados para cada patología.
- **Historial** con filtros y búsqueda. Si el usuario cambia sus patologías, los veredictos se recalculan.
- **Perfil:**
  - avatar, datos personales, patologías y cambio de email y de contraseña;
  - eliminación de la cuenta y de todos sus datos (RGPD).
- **Cuenta** con email y contraseña o con Google. Hay que aceptar la política de privacidad antes de guardar ningún dato. Al registrarse con email llega un mensaje de verificación; mientras no se abre su enlace, Inicio lo recuerda, y el aviso desaparece al volver a la app.
- **Alertas alimentarias** de AESAN: avisos oficiales de productos retirados, los de toda la población y los de las alergias e intolerancias del usuario. Se ven en Inicio y en su propia pantalla y, si el usuario lo activa, llegan como notificación.
- **Sin conexión:** perfil, historial, catálogo y productos ya consultados quedan guardados en el teléfono.

Las reglas son datos (colección `rules` en Firestore), no código: se pueden añadir patologías sin publicar una versión nueva. Su lógica y el origen de los umbrales están en [docs/REGLAS.md](docs/REGLAS.md).

## Tecnología

| Área        | Elección                                                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| App         | Expo SDK 58 (React Native 0.88, New Architecture), TypeScript estricto, React Navigation 7                                  |
| Datos       | Firebase (Auth, Firestore, Storage, Cloud Functions, App Check) con el SDK JS modular; TanStack Query con caché persistente |
| Formularios | react-hook-form + zod                                                                                                       |
| Dispositivo | expo-camera (escáner), expo-speech (lectura en voz alta), expo-notifications + expo-background-task (avisos de alertas)     |
| Pruebas     | Jest + React Native Testing Library, Firebase Emulator Suite, Maestro (Android) y Cypress con axe (web)                     |
| Build       | EAS Build (perfil `preview` → APK)                                                                                          |
| CI          | GitHub Actions: calidad, unitarias e integración en cada subida; E2E en Android y en la web, a mano y cada lunes            |

Las decisiones de diseño y sus motivos están en [docs/DECISIONES.md](docs/DECISIONES.md).

## Puesta en marcha rápida

Necesitas Node 24, los JDK 25 (emuladores de Firebase y Maestro) y 21 (Gradle) y el Android SDK con un emulador (detalles en [docs/INSTALACION.md](docs/INSTALACION.md)).

```bash
npm ci
npm ci --prefix functions     # dependencias de las Cloud Functions
cp .env.example .env          # usa los emuladores de Firebase por defecto
npm run emulators             # terminal 1: Auth, Firestore, Storage y Functions locales
npm run seed                  # carga patologías, reglas y recomendaciones
npm run alerts:sync           # opcional: copia las alertas de AESAN al emulador
npx expo run:android          # compila e instala la development build (la primera vez)
npm start                     # las siguientes veces
```

No hace falta un proyecto de Firebase para desarrollar ni para probar. Con los emuladores, el botón de Google usa una cuenta emulada.

## Scripts

| Script                                                  | Descripción                                                                  |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm start` · `npm run android` · `npm run web`         | Servidor de desarrollo, build Android y versión web                          |
| `npm run lint` · `npm run typecheck` · `npm run format` | Calidad del código                                                           |
| `npm test`                                              | Tests unitarios con cobertura (umbral 70 % global y 90 % en `src/domain`)    |
| `npm run test:integration`                              | Tests contra los emuladores de Firebase                                      |
| `npm run e2e`                                           | Flujos E2E de Maestro en el emulador Android                                 |
| `npm run e2e:web`                                       | Pruebas E2E de Cypress en la versión web                                     |
| `npm run emulators` · `npm run seed`                    | Emuladores de Firebase y carga del catálogo                                  |
| `npm run alerts:sync`                                   | Copia las alertas de AESAN al emulador, que no ejecuta funciones programadas |

Resultados de la última ejecución: [docs/PRUEBAS.md](docs/PRUEBAS.md).

## Estructura

```
src/app/          App, proveedores y navegación
src/screens/      una carpeta por pantalla
src/components/   componentes de interfaz accesibles
src/domain/       motor de reglas, Nutri-Score, normalizador de OFF (TypeScript puro)
src/data/         Firebase, App Check, clientes de Open Food Facts y de AESAN y caché local
src/services/     autenticación, escaneo, fotos, cuenta, alertas y lectura en voz alta
src/i18n/         textos de la interfaz (español)
functions/        Cloud Functions: consulta a Open Food Facts con caché compartida,
                  registro de productos y copia periódica de las alertas de AESAN
modules/          módulo nativo de App Check (Play Integrity)
plugins/          config plugin para compilar en Windows (rutas largas)
e2e/              flujos de Maestro (Android)
cypress/          pruebas de Cypress (web)
scripts/          carga del catálogo y de las alertas, y datos de prueba
tests/            integración con los emuladores y reglas de seguridad
docs/             instalación, decisiones, reglas y pruebas
```

## Estado

Todas las funciones están hechas y probadas con los emuladores de Firebase. Falta lo que necesita cuentas reales:

- **Proyecto Firebase real:** Google Sign-In real, App Check con Play Integrity, los emails de Firebase y la función programada de las alertas. La lista de comprobaciones está en [docs/INSTALACION.md](docs/INSTALACION.md#42-comprobaciones-con-el-proyecto-real). Los avisos de alertas enviados desde el servidor (Firebase Cloud Messaging) también esperan a ese proyecto; hoy los genera el propio teléfono.
- **Cuenta de Expo** para generar el APK con EAS.
- **Texto definitivo de la política de privacidad:** hoy es un borrador, y la app lo indica como provisional.

## Documentación

- [docs/INSTALACION.md](docs/INSTALACION.md): instalación del entorno, proyecto Firebase y APK.
- [docs/DECISIONES.md](docs/DECISIONES.md): decisiones de arquitectura y de diseño.
- [docs/REGLAS.md](docs/REGLAS.md): motor de reglas y origen de los umbrales.
- [docs/PRUEBAS.md](docs/PRUEBAS.md): plan y resultados de las pruebas.

## Aviso

La app es informativa y no sustituye el consejo de un profesional sanitario. Los datos de los productos proceden de Open Food Facts, una base de datos colaborativa, o de los propios usuarios.
