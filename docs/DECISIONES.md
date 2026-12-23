# Registro de decisiones

Decisiones técnicas y de producto tomadas durante la implementación, con su motivo. Las versiones y APIs se verificaron en la documentación oficial el 15-12-2026.

## D-01 · Expo SDK 58 con plantilla `blank-typescript`

- **Decisión:** Expo SDK 58 (el estable más reciente; el 59 está en beta), React Native 0.88.2, React 19.3. Plantilla sin expo-router.
- **Motivo:** el proyecto se planteó con React Navigation; expo-router añadiría un segundo sistema de rutas. La New Architecture es obligatoria desde el SDK 55.
- **Consecuencia:** hace falta un _development build_ (`expo-dev-client`) porque Google Sign-In tiene código nativo.

## D-02 · TypeScript 6.0 y ESLint 9 (no las últimas majors)

- **Decisión:** `typescript ~6.0.3` y `eslint ^9`, como fija el SDK 58.
- **Motivo:** TypeScript 7 (compilador nativo) no expone la API JS que necesita typescript-eslint (`<6.1`). Los plugins de `eslint-config-expo` solo declaran soporte hasta ESLint 9.
- **Nota:** TS 6 cambia el valor por defecto de `types` a `[]`; por eso `tsconfig.json` declara `"types": ["jest", "node"]`.

## D-03 · SDK JS de Firebase en lugar de React Native Firebase

- **Decisión:** `firebase` 13 (SDK JS modular) en Android, web e iOS.
- **Motivo:** el objetivo web es obligatorio. React Native Firebase v27 solo soporta web parcialmente (Firestore _lite_, sin `onSnapshot` ni modo sin conexión) y duplicaría el SDK JS. La guía de Expo admite ambos; el SDK JS es el recomendado para una única base de código Android + web.
- **Consecuencias:**
  - La persistencia de Auth en nativo usa `getReactNativePersistence(AsyncStorage)` (fichero `.native.ts`); en web, la persistencia del navegador.
  - Firestore en React Native solo tiene caché en memoria. El modo sin conexión (historial y perfil) se resuelve con la persistencia de React Query en AsyncStorage.
  - Sin Analytics ni Crashlytics (no se necesitan).

## D-04 · Nutri-Score: implementación propia del algoritmo 2023/2024

- **Decisión:** no usar el paquete `nutri-score` (food-nutrients). Implementar el algoritmo vigente en `src/domain/nutriscore/`.
- **Motivo:** el paquete se publicó por última vez en 2019 e implementa el algoritmo original (sodio en mg, sin categorías de quesos, grasas ni agua, tablas de bebidas antiguas). El algoritmo se revisó en 2023 (alimentos) y 2023/2024 (bebidas).
- **Fuentes:** `lib/ProductOpener/Nutriscore.pm` de Open Food Facts y el _Q&A_ V11 (17-3-2025) de Santé publique France.

## D-05 · Open Food Facts API v2 aislada tras un cliente propio

- **Decisión:** usar `GET /api/v2/product/{code}.json?fields=…`, pidiendo solo los campos necesarios.
- **Contexto:** OFF marca v2 como _deprecated, still supported_ y recomienda v3 para integraciones nuevas. En v3.5+ los nutrientes cambian de forma (`nutrition.aggregated_set`).
- **Motivo:** v2 sigue funcionando y tiene un formato de nutrientes estable. El cliente (`src/data/off/`) y el normalizador (`src/domain/product/`) aíslan la API: migrar a v3 solo toca esos dos módulos.
- **Política de uso:** User-Agent `Nutricion/1.0 (email)` (en ASCII: las cabeceras HTTP no admiten tildes). Límite de 15 lecturas de producto por minuto y por usuario: se consulta primero la caché propia. Los productos "vacíos" (encontrados, pero sin nombre ni nutrientes) se tratan como no encontrados.
- **Actualización (D-29):** la app usa ya la API v3, con la versión v3.4 fijada.

## D-06 · Gráfico de Inicio con vistas propias

- **Decisión inicial:** `react-native-gifted-charts` + `react-native-svg`, que funcionaba en Android y en web sin dependencias pesadas. victory-native 44 exige Skia (≈3 MB de WASM en web), Reanimated y una versión de Skia distinta de la que fija el SDK 58.
- **Cambio:** el gráfico pasó a ser de **barras horizontales hechas con vistas** (`VerdictBarChart`) y se quitó la librería.
  - Con barras verticales, los nombres del eje tienen un hueco fijo bajo cada barra. A 16 pt «Precaución» invadía a «No recomendado», que además salía cortado, y con letra grande era peor.
  - Ahora cada veredicto es una fila con su icono, su nombre completo (que puede ocupar varias líneas) y su cifra encima de la barra. Se lee igual a cualquier tamaño de letra.
  - Una dependencia menos, y desaparece el _stub_ que necesitaba en Jest.
  - `react-native-svg` se mantiene porque lo usa el logo.

## D-07 · Iconos con `@expo/vector-icons`

- **Decisión:** Ionicons de `@expo/vector-icons` para la barra de pestañas y los iconos de estado.
- **Nota:** requiere `expo-font` y `expo-asset` instalados en la raíz (sin ellos falla la resolución en Jest).

## D-08 · Tokens de diseño orientados a accesibilidad

- **Decisión:** texto base de 18 dp (mínimo 16), títulos de 28 dp, áreas táctiles de 48 dp. Borde de campos `#8C8C8C` en lugar de un gris más claro.
- **Motivo:** el perfil de personas mayores con problemas de visión manda. Un gris claro típico (`#C4C4C4`) no llega al contraste 3:1 exigido a los componentes de interfaz (WCAG 1.4.11). Un test verifica todos los pares de colores.

## D-09 · `applicationId` provisional

- **Decisión:** `com.nutricion.app`, configurable con la variable `APP_ID`.
- **Nota:** debe fijarse antes de registrar la app Android en Firebase (las huellas SHA se asocian a este identificador).

## D-10 · Modelo `Product` ampliado

- **Decisión:** además de los campos del modelo de datos inicial, `Product` incluye:
  - `ingredientTags` y `categories`;
  - `nutriments.alcohol100g` y `nutriments.transFat100g`;
  - `nonNutritiveSweeteners`, `isWater` e `isRedMeat`;
  - `nutriScore.notApplicable`.
- **Motivo:** las reglas de cefalea, ansiedad y colesterol (alcohol, cafeína, grasas trans) y el Nutri-Score 2023 (bebidas con edulcorantes, agua, tope de proteínas en carne roja) necesitan esos datos.
- **Semántica de "desconocido":** `allergens`, `traces` y `additives` valen `undefined` cuando OFF no tiene ingredientes. Así se distingue "no contiene" (`[]`) de "no se sabe" y el motor responde SIN_DATOS en lugar de APTO. Ejemplo real: la cerveza 03465653 no tiene ingredientes en OFF.

## D-11 · Motor de reglas: lógica de tres valores y hechos derivados

- **Decisión:** las expresiones devuelven verdadero, falso o "faltan datos". Las reglas se evalúan sobre _hechos_ derivados del producto (`buildFacts`), no sobre el JSON de OFF. Los campos usan nombres internos (`nutriments.sugars100g`, no `nutriments.sugars_100g` como en el formato de regla inicial).
- **Añadidos al formato de regla inicial:**
  - `unless`: excepción, para "salvo si lleva la etiqueta sin gluten";
  - `notIncludesAny`;
  - `missingFields` en el resultado, para decir al usuario qué dato falta.
- **Otras decisiones:**
  - Gravedad NO_RECOMENDADO > PRECAUCIÓN > SIN_DATOS > APTO.
  - Una excepción que no se puede comprobar no anula la regla (opción conservadora).
  - Las reglas de Nutri-Score D/E y de NOVA 4 llevan `exists`. Así, que falte el Nutri-Score o el NOVA no convierte la condición en SIN_DATOS: son señales complementarias.
- **Condición `general`:** se aplica siempre a todos los usuarios (NOVA 4). Es de tipo `general` y no aparece en la lista de Patologías.

## D-12 · Nutri-Score calculado por la app

- **Cuándo:** solo si OFF no trae grado (`unknown` o ausente) y la categoría no está exenta, y siempre en los productos registrados por usuarios. Si OFF dice `not-applicable` (por ejemplo, bebidas alcohólicas), se muestra "No aplicable".
- **Datos obligatorios:** energía, azúcares, saturadas, sal y proteínas, más las grasas totales en la categoría de grasas. Si falta alguno → "No calculable".
  - La fibra y el porcentaje de frutas, verduras y legumbres cuentan como 0 si faltan, igual que en OFF.
  - Si no se sabe si hay edulcorantes, no se penaliza.
- **Categoría de un producto de OFF:** se deduce de sus categorías con una heurística basada en `Food.pm` de OFF (quesos, grasas/aceites/frutos secos, bebidas —que en 2023 incluyen leches y bebidas vegetales—, agua).
- **Verificación:** el algoritmo reproduce exactamente la puntuación, el grado y los puntos de cada componente de 12 productos reales de OFF de todas las categorías (`computeNutriScore.test.ts`).

## D-13 · Fixtures reales de Open Food Facts

- **Decisión:** `scripts/capture-off-fixtures.ts` descarga una vez 15 respuestas reales de la API v2 (13 productos, un producto vacío y un 404) en `src/domain/product/__fixtures__/off/`. Los tests nunca llaman a OFF en vivo.
- **Nota:** se capturaron el 15-12-2026 con un User-Agent genérico, porque el email de contacto aún no estaba definido. Para refrescarlas, define `EXPO_PUBLIC_OFF_CONTACT_EMAIL` y vuelve a ejecutar el script.
- **Actualización (D-29):** las 15 respuestas se volvieron a capturar con la API v3.4.

## D-14 · Entorno Android local

- **Decisión:** Android SDK por línea de comandos en `%LOCALAPPDATA%\Android\Sdk` (platform 37, build-tools 37.0.0, NDK 27.1, emulador) y un AVD `Pixel_7_API_36` con Google Play, necesario para Google Sign-In. JDK 21 portable (Temurin) solo para Gradle.
- **Motivo:** React Native 0.88 compila con compileSdk 37 y AGP 9.2. El Java 25 del sistema es demasiado nuevo para Gradle. `JAVA_HOME` se fija solo al compilar, sin cambiar el Java por defecto del equipo.

## D-15 · Capa de datos Firebase

- **Inicialización:** `src/data/firebase/firebase.ts`, perezosa y única.
  - Auth: `auth.native.ts` (AsyncStorage) y `auth.ts` (web). Metro elige el fichero por plataforma.
  - Firestore: `ignoreUndefinedProperties`. En web, caché IndexedDB; en Android, solo memoria.
  - Sin proyecto real, se usa `demo-nutricion` con los emuladores, sin tocar nunca la nube.
- **Tipos de `getReactNativePersistence`:** los tipos públicos de `firebase/auth` no la declaran, porque solo existe en la build React Native que Metro resuelve. Se añade con una _module augmentation_ (`firebase-auth-rn.d.ts`), verificada con `tsc`.
- **Repositorios:** son funciones que reciben `db` o `storage`, de modo que se prueban con clientes reales autenticados en el emulador, reglas incluidas. Al leer, se valida con zod (`parseDoc`) y los `Timestamp` se convierten en `Date`.
- **Historial:**
  - **Escritura:** primer escaneo con `setDoc` y `count: 1`. Los siguientes, con `updateDoc` y `increment(1)`, que sustituye el mapa `verdicts` entero; un `merge` mezclaría condiciones antiguas. No se usa `mergeFields` con _transforms_: el emulador de reglas no lo evalúa (comprobado).
  - **Lectura:** se cargan como máximo 500 entradas. Filtros y búsqueda se aplican en el cliente, porque los veredictos se recalculan al mostrarlos con las condiciones actuales y Firestore no busca por subcadenas.
- **Reglas de seguridad:**
  - Validan claves y tipos de cada documento, exigen `serverTimestamp()` en `updatedAt` y no permiten cambiar el email ni `createdAt`. Desde D-30, el email puede pasar a ser el de la cuenta.
  - El contador del historial solo puede subir de uno en uno.
  - Los productos `user` solo los modificaba su creador, que puede anonimizarlos quitando `createdBy` al borrar la cuenta. Desde D-28, ningún cliente crea ni modifica productos (lo hacen las funciones) y al autor solo le queda esa anonimización.
  - El catálogo es de solo lectura para usuarios autenticados.
- **Emuladores en `127.0.0.1`:** evita el aviso del cortafuegos de Windows. El emulador Android llega a ellos por `10.0.2.2`. Para un móvil físico, cambiar el host a `0.0.0.0` en `firebase.json`.

## D-16 · Cloud Storage y el plan Blaze

- **Hecho:** desde el 3-2-2026, Cloud Storage for Firebase exige el plan Blaze, de pago por uso con cuota gratuita, incluso para el _bucket_ por defecto.
- **Decisión provisional:** el código usa Storage (avatares y fotos de productos) y se prueba con el emulador. Antes de la fase 5 se decide con el responsable si el proyecto real pasa a Blaze. La alternativa sin Blaze sería guardar miniaturas comprimidas en Firestore.
- **Resuelta (D-21):** el responsable decidió el 15-12-2026 usar el plan Blaze, y las fotos van a Storage.

## D-17 · Compilación Android en Windows: límite de 260 caracteres

- **Problema:** el código C++ que genera la New Architecture (codegen de `react-native-safe-area-context` y otros) produce rutas de objetos de hasta 346 caracteres, y `ninja` falla con _Filename longer than 260 characters_.
  - Activar las rutas largas de Windows exige permisos de administrador, que no hay.
  - Mapear una unidad con `subst` no basta: deja 278 caracteres.
- **Decisión:** el _config plugin_ propio `plugins/withCmakeObjectPathMax.js` añade `-DCMAKE_OBJECT_PATH_MAX=240` a la configuración CMake de la app. CMake sustituye entonces el prefijo de las rutas largas por un hash MD5 y la ruta más larga queda en 238 caracteres.
- **Por qué 240:** con 200, CMake no encuentra un separador en el que cortar y no acorta nada. Se comprobó reproduciendo la estructura real con el CMake 3.22.1 del SDK.
- **Alcance:** en Linux (EAS, CI) no tiene efecto porque las rutas son cortas. Como `android/` se genera (CNG), la corrección vive en el plugin y no en ficheros generados.

## D-18 · Autenticación y onboarding

- **Proveedores intercambiables:** `services/auth/providers` define la interfaz `SocialAuthProvider` y el registro de proveedores. La pantalla Login pinta un botón por proveedor disponible. Facebook no está registrado, así que no aparece ningún botón que no funcione.
- **Google:**
  - **Nativo** (`google.native.ts`): `@react-native-google-signin/google-signin` obtiene un `idToken` y se llama a `signInWithCredential`.
  - **Web** (`google.ts`): `signInWithPopup`.
  - **Con los emuladores y sin Web Client ID:** se usa un `idToken` falso que el emulador de Auth acepta (`emulatedGoogle.ts`). Así se prueba el primer acceso con Google sin configuración real. Nunca se usa con un proyecto real.
- **Guardas de navegación:** `computeStage` (puro y probado) decide la pantalla según la sesión y el perfil. El _stack_ raíz solo contiene las pantallas de la etapa actual, de modo que un usuario sin la política aceptada no puede llegar a la app.
- **RGPD:**
  - `users/{uid}` se crea al **aceptar** la política, con `privacyAcceptedAt` y `privacyVersion`. Los datos del formulario de Registro viven solo en memoria hasta entonces.
  - Al declinar se borra la cuenta de Auth recién creada. Si Firebase exige un inicio de sesión reciente, se cierra la sesión; como antes del consentimiento no se guardó nada, no quedan datos personales.
- **"Datos de perfil" en el alta por email:** esos datos ya se rellenaron en Registro, así que el paso se salta automáticamente si están completos (no se pide escribirlos dos veces). Con Google, el paso aparece con el nombre precargado.
- **Edad mínima de 14 años** (LOPDGDD, art. 7) en la fecha de nacimiento.
- **Verificación del email:** al registrarse con email se envía el mensaje de verificación, pero no se exige para entrar (RF-6). El aviso de Inicio se explica en D-36.
- **Recuperar contraseña:** está integrada en Login y usa el email escrito, o lo pide en un diálogo de la misma pantalla. El mensaje no revela si la cuenta existe.
- **Perfil no legible:** si Firestore no responde, se muestra una pantalla de error con "Reintentar". Nunca se asume que el perfil no existe, porque podría sobrescribirse.
- **Diálogos propios (`AppDialog`):** sustituyen a `Alert.alert`, que no funciona en react-native-web y no admite campos de texto.

## D-19 · Nombre de la aplicación

- **Decisión:** la app se llama **Nutrición**: nombre visible, texto del logo y avisos de permisos. Donde no se admiten tildes se usa `nutricion`: _slug_, _scheme_, paquete `com.nutricion.app` y User-Agent `Nutricion/1.0` de Open Food Facts.
- **Motivo:** corrección del responsable del proyecto sobre el nombre de trabajo inicial.
- **Nota:** el paquete se cambió antes de registrar la app en Firebase, así que no hay huellas SHA ni configuraciones que rehacer.

## D-20 · Escaneo y consulta de productos

- **Clave del producto:** el código se normaliza como lo hace Open Food Facts: un UPC-A de 12 dígitos pasa a 13 con un 0 delante, y un UPC-E se expande a UPC-A. Así la caché y el historial usan la misma clave, se escanee o se teclee. La entrada manual comprueba el dígito de control GS1 y avisa si hay un número mal escrito.
- **Cliente OFF** (`src/data/off/offClient.ts`):
  - Envía `User-Agent` y `X-User-Agent`; los navegadores no permiten fijar el primero, y la política CORS de OFF admite el segundo (comprobado el 15-12-2026).
  - _Timeout_ de 8 s por intento, 2 reintentos con espera de 0,5 s y 1 s, y `Retry-After` respetado con un máximo de 10 s.
  - Un 404 significa "no encontrado".
- **Email de contacto del User-Agent:** se lee de `EXPO_PUBLIC_OFF_CONTACT_EMAIL`, que el responsable define en su `.env` local. No se guarda en el repositorio. Desde D-25 quien llama a OFF es la Cloud Function, con el parámetro `OFF_CONTACT_EMAIL`.
- **Orden de búsqueda** (`scanService`): caché propia → OFF → no encontrado. Desde D-25 la consulta a OFF y el guardado en la caché los hace la Cloud Function `lookupProduct`.
  - Si falla la lectura de la caché (por ejemplo, sin conexión), se pasa a OFF.
  - Los productos de OFF se guardan en segundo plano.
  - Los de más de 30 días se devuelven al momento y se refrescan en segundo plano.
  - Los productos de usuario nunca se refrescaban. Desde D-31 se vuelve a consultar a OFF cada 30 días.
- **El historial se escribe en segundo plano:** el resultado se muestra sin esperar a Firestore. React Query guarda los productos consultados 5 minutos, así que volver a escanear el mismo producto es inmediato.
- **Cámara:**
  - Mientras se procesa un código o se muestra un resultado, se pausa (`active=false`) y deja de leer.
  - Al leer, vibra levemente.
  - Ignora el mismo código durante 3 s.
  - Al terminar, la pantalla se desplaza sola hasta el resultado, que queda debajo del visor, como en el prototipo.
  - Sin cámara o sin permiso, se explica por qué y se ofrece la entrada manual.
- **Detalle:**
  - El veredicto se recalcula al mostrarlo con las patologías actuales (RF-4).
  - La tabla nutricional usa el semáforo de la FSA con texto ("Bajo/Medio/Alto"). En bebidas usa los umbrales de la FSA por 100 ml, que son la mitad salvo el límite bajo de la sal (0,3 g en los dos casos). Las reglas usan siempre los de alimentos (`docs/REGLAS.md`, apartado 2).
  - Los alérgenos se muestran con su nombre en español.
- **Rendimiento medido** (emulador Android, red del equipo, OFF real):
  - OFF: 628 ms (objetivo: menos de 4 s).
  - Caché de Firestore: 129 ms (objetivo: menos de 2 s).
  - No encontrado: 679 ms.
  - Se mide con un _log_ solo en desarrollo (`utils/perf.ts`), sin datos del producto.
- **"Registrar producto"** abre ya su pantalla desde "no encontrado". El formulario completo llega en la fase 5.

## D-21 · Registro de productos nuevos

- **Fotos:** Firebase Storage con el plan Blaze (decisión del responsable, 15-12-2026).
  - La foto del frontal (cámara o galería) se redimensiona a un máximo de 1024 px por el lado mayor y se guarda como JPEG de calidad 0,8 antes de subirla a `products/{barcode}/front.jpg`.
  - La galería usa el selector del sistema, que no necesita permiso de almacenamiento. La cámara sí pide permiso y, si se deniega, se explica y se ofrece la galería.
- **Formulario:** se amplía el RF-5 con dos datos que las reglas y el algoritmo necesitan:
  - **Trazas** ("puede contener"), con selección múltiple de los 14 alérgenos de la UE.
  - **Indicaciones "sin gluten" y "sin lactosa"**, que activan las excepciones de las reglas.
  - En bebidas, además, **"contiene edulcorantes"** (penalización del Nutri-Score 2023).
- **Campos:**
  - Solo el nombre es obligatorio. Los números admiten coma decimal.
  - Basta con indicar la energía en kcal o en kJ; la otra se calcula.
  - Las grasas saturadas no pueden superar a las grasas totales.
  - Sin datos suficientes, el Nutri-Score queda como "No calculable".
- **Alérgenos conocidos:** se consideran conocidos si hay ingredientes o se ha marcado algún alérgeno o traza. Si el formulario queda vacío, las alergias dan SIN_DATOS, nunca APTO.
- **Nutri-Score estimado en directo** mientras se escribe, siempre con la marca "Calculado por la app".
- **Al guardar** se escribe `products/{barcode}` con `source: 'user'` y `createdBy`, se registra en el historial y se abre el detalle. Desde D-28 lo guarda la función `registerProduct`, después de comprobar que Open Food Facts no conoce el producto. Al volver a escanear, el producto sale de la caché propia. Desde D-31, cada 30 días se comprueba si OFF ya lo conoce.
- **Verificado en el emulador Android:** foto con la cámara virtual subida a Storage, producto evaluado y, tras reiniciar la app, servido desde la caché ("scan user: 615 ms").

## D-22 · Inicio, historial y perfil

- **Recálculo del historial** (RF-4, `domain/history`):
  - Una entrada se reevalúa si las patologías actuales no coinciden con `conditionIdsAtScan`. Se usa el producto de la caché propia de Firestore, nunca OFF, para no gastar su límite de lecturas.
  - Si el producto no está en la caché, se mantiene el veredicto guardado.
  - El historial marca "Evaluación actualizada con tus patologías actuales" cuando hay recálculo.
- **Inicio:**
  - Saludo según la hora: mañana de 6 a 13 h, tarde de 14 a 20 h, noche el resto.
  - Últimos 3 productos.
  - Gráfico de barras por veredicto con periodos de 7 días, 30 días (por defecto) o todo. Cada veredicto lleva su icono, su nombre y su número junto a la barra (D-06), y el lector de pantalla recibe un resumen en texto. La barra "Sin datos" solo aparece si tiene productos.
  - Hasta 2 hábitos por patología, más los generales.
  - Si no hay historial, un estado vacío con un botón que lleva a Escanear.
- **Historial:**
  - Filtros Todos / Aptos / Precaución / No recomendados.
  - Búsqueda por nombre o marca sin distinguir mayúsculas ni tildes.
  - Páginas de 20 con un botón "Mostrar más" y el texto "Mostrando X de Y". Es más fácil de controlar que el desplazamiento infinito.
- **Perfil:**
  - **Avatar:** cámara o galería, 1024 px, en `avatars/{uid}/avatar.jpg`. La URL guardada lleva `?v=` porque la ruta es siempre la misma y, sin él, la caché de imágenes mostraría la foto anterior.
  - **Email de solo lectura** para todas las cuentas, no solo las de Google. Cambiarlo exigiría `verifyBeforeUpdateEmail` y sincronizar `users/{uid}`, cuyas reglas lo impiden. Se deja como mejora (resuelta en D-30).
  - **"Cambiar contraseña"** solo aparece en cuentas con contraseña y pide la actual (reautenticación).
- **Eliminar cuenta** (`accountService`):
  - Reautenticación con contraseña o con Google (nativo, web o emulado).
  - Después se borran el historial y, desde D-27, los datos completados; se anonimizan los productos registrados, se borran el avatar y el perfil, y por último la cuenta de Auth.
  - Si la reautenticación falla, no se borra nada (cubierto por un test de integración).
  - Al terminar, Bienvenida muestra "Tu cuenta y tus datos se han eliminado".
- **Limitación conocida:** un producto al que le faltan datos que una regla necesita aparece como "Sin datos suficientes", aunque intuitivamente sea apto. Es el comportamiento buscado: si falta un dato, el resultado es "SIN_DATOS", nunca "APTO". El ejemplo del agua mineral (sin azúcares en OFF) quedó resuelto con los datos deducidos de D-26.
- **Verificado en el emulador Android:** saludo, últimos 3, gráfico, hábitos, historial con filtros, cambio de avatar con la cámara y eliminación de la cuenta con reautenticación de Google (Storage y Firestore quedan vacíos).

## D-23 · Accesibilidad y modo sin conexión

- **Auditoría automática** (`src/__testUtils__/a11yAudit.ts` + `src/screens/a11y.test.tsx`):
  - Renderiza todas las pantallas (las 3 pestañas, el detalle de producto y el formulario de registro incluidos).
  - Comprueba que cada elemento pulsable tiene rol y nombre accesible, y que cada campo de texto tiene etiqueta.
  - También exige un número mínimo de controles por pantalla, para que un árbol vacío no pase la prueba.
- **Revisión con letra al 200 %** en el emulador Android (`font_scale 2.0`): Bienvenida, Login, Inicio, Escanear, diálogo de código, tarjeta de resultado, detalle, registro de producto, Perfil, Historial y Patologías. Se corrigieron tres problemas:
  - **Barra de pestañas:** la librería le da una altura fija (49 dp más el margen del sistema) y cortaba las etiquetas. Ahora la altura crece con la escala de letra (`tabBarHeight`).
  - **Campos de solo lectura**, como el email del perfil: en una sola línea el principio del email quedaba fuera de la vista. Ahora el texto pasa a varias líneas.
  - **Gráfico de Inicio:** los nombres de los veredictos se pisaban bajo las barras. Ahora son barras horizontales con el nombre completo encima (D-06).
- **TalkBack:** se comprobó con `uiautomator` que ningún elemento pulsable de Inicio, Escanear, Perfil, Patologías y Registrar producto queda sin nombre.
- **Modo sin conexión.** El SDK JS de Firestore solo guarda caché en memoria en Android (D-03), así que la app guarda sus propias copias en AsyncStorage (`src/data/local/offlineCache.ts`):
  - **Caché de React Query** (catálogo, historial y productos consultados) con `PersistQueryClientProvider`, válida 7 días. Las fechas se conservan con una serialización propia.
    - Una consulta cuyo refresco falla se guarda con sus últimos datos buenos. Así no se pierde justo la copia que hace falta sin red.
    - `gcTime` coincide con esos 7 días.
  - **Perfil:** el último perfil conocido permite abrir la app sin red.
  - **Al cerrar sesión o eliminar la cuenta** se borran todas las copias locales.
- **Comportamiento sin red:**
  - `onlineManager` sigue el estado de `expo-network`.
  - Inicio e Historial muestran "Sin conexión: se muestran los datos guardados en el teléfono".
  - Un producto ya consultado se evalúa con su copia guardada. Uno nuevo da enseguida el error de falta de conexión, sin esperar a los reintentos.
- **Lecturas de colecciones desde el servidor** (`getDocsFromServer`). Si el backend no responde, `getDocs` contesta con la caché local, que en Android está vacía. Ese "éxito" vacío sustituía el historial guardado: se vio en el emulador al abrir la app con Firebase inaccesible. Con `getDocsFromServer` la lectura falla y React Query conserva los datos guardados.
  - Por el mismo motivo, la anonimización de productos al eliminar la cuenta tampoco se salta en silencio sin red.
- **Catálogo:**
  - Si Firestore falla y ya había un catálogo leído de Firestore, se conserva ese catálogo en lugar de volver a la semilla, que puede ser más antigua.
  - La semilla, cuando se usa como respaldo, se da por caducada enseguida. Así se vuelve a pedir el catálogo en cuanto hay red, en vez de esperar 24 h.
- **Consola sin avisos en el uso normal:**
  - **DateTimePicker:** se usa `onValueChange` en lugar de `onChange`, que está obsoleto.
  - **Fast Refresh:** al recargar, la inicialización de Firebase reutiliza la app ya creada y sus servicios (`auth/already-initialized`, `initializeFirestore() has already been called`).
  - **Avisos de conexión de Firestore:** los que emite sin backend son esperables sin red y la app ya muestra su propio aviso. Se ocultan solo de LogBox y siguen saliendo en la consola de Metro.
- **Verificado en el emulador Android:**
  - Modo avión con la app abierta: aviso, producto guardado evaluado, producto nuevo con error claro e Inicio con datos.
  - Arranque en frío con Firebase inaccesible: Inicio con perfil, historial y el aviso de datos guardados.
- **Nota para pruebas con emuladores:** el emulador de Auth no conserva los tokens al reiniciarse, aunque se importen los datos. Tras reiniciarlo hay que volver a iniciar sesión (la cuenta sí se conserva). Con Firebase real no ocurre.

## D-24 · Pruebas E2E con Maestro

- **Maestro sobre la _development build_.** No se usa un APK de release:
  - el APK de release no permite tráfico HTTP sin cifrar, que es el que usan los emuladores de Firebase;
  - habilitarlo solo para las pruebas complicaría la configuración de producción.
- **Arranque de cada flujo:**
  - se borran los datos de la app (`clearState`), así que cada flujo empieza sin sesión ni caché;
  - se abre el _bundle_ de Metro con el enlace del _dev client_ y se cierra su menú de desarrollo si aparece (`e2e/subflows/launch.yaml`).
- **Datos deterministas** (`scripts/e2e-setup.ts`):
  - emuladores vacíos y catálogo cargado;
  - una cuenta completa;
  - el producto de prueba en la caché, de modo que los flujos no dependen de Open Food Facts ni de su límite de lecturas.
  - Los registros usan un email aleatorio, así que los flujos se pueden repetir.
- **Contraseña ASCII en las pruebas:** Maestro escribe mediante adb, que no admite «ñ».
- **Defecto encontrado por los flujos.** Con el teclado abierto, los campos de debajo no se podían desplazar a la vista: Android dibuja de borde a borde y la ventana ya no se encoge.
  - `KeyboardAvoidingView` no corrigió el problema en el dispositivo.
  - `Screen` añade ahora el alto del teclado como espacio al final del contenido (`useKeyboardHeight`, hoy `useKeyboard`). Desde D-32, además, lleva a la vista el campo que recibe el foco.
- **También en la CI** (`.github/workflows/e2e.yml`, 17-12-2026). Al principio se dejaron fuera porque necesitan un emulador con aceleración por hardware. Desde abril de 2024 GitHub la ofrece también en los ejecutores Linux estándar: en un repositorio privado, 2 núcleos, 8 GB de RAM y 14 GB de disco.
  - **Cuándo:** a mano (Actions › E2E › Run workflow, o `gh workflow run e2e.yml`) y cada lunes a las 04:37 UTC. No en cada subida: consume minutos de Actions. No a la hora en punto: es el momento de más carga de GitHub, en el que puede descartar las ejecuciones programadas (la de las 04:00 del 21-12-2026 no llegó a ejecutarse).
  - **La _development build_** se compila solo para x86_64 y se guarda en la caché. Solo se recompila si cambia lo nativo, porque el JS lo sirve Metro.
  - **La clave de esa caché es la huella nativa de Expo** (`@expo/fingerprint`). Cambia con los módulos nativos y sus versiones, `app.config.ts` con sus plugins e iconos, `plugins/` y `modules/`. No cambia con el JS, los scripts de npm, las herramientas de desarrollo ni `.gitignore`: así, actualizar `firebase-tools` ya no obliga a recompilar (unos 10 minutos). Comprobado en local cambiando cada uno de esos ficheros.
  - **El emulador:** el mismo dispositivo que el AVD local (Pixel 7, API 36, x86_64, 2 GB) con la imagen ATD (`google_atd`), la de Google para CI.
  - **Maestro 2.14.0** se descarga de su versión en GitHub y se comprueba su SHA-256.
  - **Si algo falla,** se guardan 14 días las capturas de Maestro, el logcat completo, el registro de Metro y el uso de memoria, carga y adb del ejecutor.
  - **Duración:** unos 14 minutos con la _build_ en caché (los flujos, 7 min 40 s); 16 minutos más cuando hay que compilarla.
- **Problemas de la CI y cómo se resolvieron** (`scripts/e2e-ci.sh`):
  - **«Process system isn't responding» sobre la app en los 7 flujos.** El primer arranque de la imagen con servicios de Google y Metro creando el _bundle_ saturaban los 2 núcleos, y el diálogo tapaba la app. Se usa la imagen ATD, Metro prepara el _bundle_ antes de arrancar el emulador y los flujos esperan a que la carga del dispositivo baje de 2. Por si acaso, `launch.yaml` pulsa «Wait» si aparece el aviso.
  - **Maestro perdía el emulador tras unos 165 s de sesión.** El enlace adb caía y volvía solo, pero Maestro no se recupera: los flujos siguientes fallaban al instante. No era falta de memoria (quedaban 2,6 GB libres) ni un reinicio de Android. En la CI cada flujo se ejecuta en su propio proceso de Maestro (`npm run e2e:ci`) y espera a que adb vea el emulador. El enlace todavía cae de vez en cuando, pero entre flujos: en la ejecución tras actualizar `firebase-tools` cayó dos veces (`transport_id` 1 → 3) y los 7 flujos pasaron.

- **E2E web con Cypress** (`cypress/`, 18-12-2026). Las mismas siete tareas que los flujos de Maestro, en la versión web y contra los mismos emuladores y datos (`scripts/e2e-setup.ts`; la cuenta y el producto están en `scripts/e2e-data.ts`).
  - **Cómo:** `npm run e2e:web` exporta la web (`expo export`), arranca los emuladores, carga los datos y sirve la exportación en el puerto 8090 (`scripts/e2e-web.ts`, sin dependencias nuevas) para que Cypress 16 la recorra con su navegador Electron, en una pantalla de móvil (412 × 915).
  - **Selectores:** react-native-web convierte cada `testID` en `data-testid`, así que se usan los mismos identificadores que en Maestro.
  - **Cada prueba empieza sin sesión:** Cypress borra el almacenamiento local entre pruebas, pero no IndexedDB, donde Firebase guarda la sesión; `openApp()` la borra antes de cargar la app.
  - **En la web, las pantallas anteriores siguen en la página, ocultas.** Las comprobaciones se limitan a la pantalla visible, y el botón de volver se busca por su nombre accesible: en la web no tiene `testID` y puede ser un enlace o un botón.
  - **Duración:** las 7 pruebas tardan unos 30 s; el comando completo, unos 3 minutos. En la CI es el trabajo `web` del flujo E2E (a mano y cada lunes).
- **Defectos que encontraron las pruebas web** (corregidos):
  - **La web no arrancaba desde las alertas alimentarias (D-33).** `useOpenAlertsFromNotification` llamaba a `Notifications.useLastNotificationResponse()`, que en el navegador lanza un error y tiraba la app entera. La comprobación de la plataforma estaba dentro del efecto, demasiado tarde. Ahora la web usa `useOpenAlertsFromNotification.web.ts`, que no hace nada. Los tests unitarios no lo vieron porque simulan expo-notifications.
  - **En la web los lectores de pantalla no sabían si una casilla estaba marcada.** react-native-web 0.21 ya no traduce `accessibilityState` a atributos ARIA. Las casillas, los botones de opción y los chips usan ahora `aria-checked`; el botón de la linterna, `aria-selected`; y `Button`, `aria-disabled` y `aria-busy`. React Native los entiende igual en Android, así que no cambia nada allí.
- **El botón de volver se anunciaba como «Volver, back» en la web.** React Navigation añade «, back» y no deja cambiarlo. En la web se usa ahora el mismo botón con el nombre «Volver» (`WebBackButton`, en `src/app/navigation/backHeader.tsx`); en Android la cabecera nativa conserva el suyo. La prueba web de las alertas lo busca por ese nombre exacto.

## D-25 · Caché de Open Food Facts en el servidor y App Check

**Problema.** Las reglas permitían que cualquier usuario con sesión creara o reescribiera las copias de OFF (`products/{barcode}` con `source: 'off'`), siempre que tuvieran un formato válido. Esa caché la comparten todos los usuarios y de ella salen sus veredictos: un usuario malintencionado podía publicar datos nutricionales falsos para todos.

**Cloud Function `lookupProduct`** (`functions/`, Node 24, `europe-southwest1`):

- Es una función _callable_ que recibe un código de barras y aplica la misma política que antes tenía el teléfono (`lookupOnServer`, en `src/domain/product/serverLookup.ts`):
  - si hay una copia válida, o un producto de usuario, la devuelve tal cual;
  - si no, consulta OFF y guarda la respuesta en la caché;
  - si OFF falla o ya no conoce el producto, devuelve la copia caducada antes que nada.
- **Es la única que escribe copias de OFF:** usa el Admin SDK. Las reglas ya no permiten al cliente crear ni modificar productos con `source: 'off'`; el cliente solo escribe los productos que registran sus usuarios, como su autor. Desde D-28, tampoco esos: los crea la función `registerProduct`.
- **El teléfono sigue leyendo la caché directamente,** que es lo rápido y no cuesta invocaciones. Solo llama a la función cuando el producto falta o está caducado.
- **Protecciones:**
  - exige sesión;
  - comprueba el dígito de control del código;
  - devuelve el producto sin el identificador de su autor;
  - limita las instancias a 10 y el tiempo a 30 s.
  - Los errores de OFF llegan al teléfono con su tipo (`details.kind`), así que se siguen mostrando los mismos mensajes.
- **Código compartido:** la función reutiliza el dominio y el cliente de OFF de la app. esbuild los empaqueta en `functions/lib/index.js`, de unos 790 KB (casi todo zod). Se compila con `npm run build:functions` y también antes de desplegar (`predeploy`).
- **Parámetros** (`functions/.env.<proyecto>`, sin subir al repositorio):
  - `OFF_CONTACT_EMAIL`: el email del User-Agent.
  - `ENFORCE_APP_CHECK`: activo por defecto; se puede desactivar durante el despliegue gradual de App Check.
- **Plan Blaze:** desplegar funciones lo exige, y ya hacía falta para Storage (D-16). La cuota gratuita (2 millones de invocaciones al mes) sobra para este proyecto.
- **Límite de OFF:** todas las consultas nuevas salen ahora de los servidores de Google, así que el límite de 15 lecturas por minuto se comparte. La caché compartida lo amortigua. Si la app creciera, habría que pedir a OFF un límite mayor o usar sus volcados de datos.

**App Check** (`src/data/firebase/appCheck.ts`):

- **Android: Play Integrity.** El SDK JS en React Native solo admite un `CustomProvider`, así que el token lo obtiene un módulo nativo local (`modules/nutricion-app-check`, unas 60 líneas de Kotlin). El módulo crea su propia app de Firebase con los identificadores de la app Android (`EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID` y `…_API_KEY`). No necesita `google-services.json` ni React Native Firebase, que habría exigido ese fichero y complicado la compilación de iOS.
- **Web:** reCAPTCHA Enterprise, gratis hasta 10.000 evaluaciones al mes.
- **iOS:** sin proveedor, porque aún no se publica. El módulo no tiene código iOS, así que iOS sigue compilando.
- **Desarrollo:**
  - Con los emuladores no se usa App Check: no lo aplican, y la función lo desactiva en el emulador.
  - Una _development build_ contra el proyecto real puede usar un token de depuración (`EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN`). Solo se usa si `__DEV__`, y nunca se configura en EAS.
- **Activación en la consola**, en este orden (pasos en `docs/INSTALACION.md`):
  1. Registrar las apps.
  2. Comprobar en las métricas que las peticiones llegan verificadas.
  3. Exigir App Check en Firestore y Storage.
  4. Poner `ENFORCE_APP_CHECK=true` en la función.
- **Sin verificar todavía.** El módulo compila y la lógica tiene tests, pero obtener un token real de Play Integrity necesita el proyecto Firebase real. Queda pendiente para cuando exista.

**Riesgo residual.** Un usuario todavía puede registrar como «producto de usuario» un código que OFF sí conoce pero que nadie ha consultado aún. Las reglas no pueden preguntar a OFF. La solución es registrar los productos a través de una función que compruebe antes con OFF que el producto no existe (siguiente iteración). Resuelto en D-28.

## D-26 · Menos «Sin datos» y lectura del veredicto en voz alta

**Medición previa.** Con las respuestas reales de OFF guardadas, 13 de 169 resultados (13 productos × 13 condiciones) salían «Sin datos». Se debían a dos casos:

- **Agua mineral.** OFF no trae sus azúcares ni sus grasas, así que salía «Sin datos» para diabetes, colesterol y ansiedad.
- **Una cerveza sin tabla nutricional ni ingredientes.** No hay nada de qué deducir.

**Datos deducidos** (`src/domain/product/deductions.ts`, detalle en `docs/REGLAS.md`):

- **Solo lo que se deduce con certeza del propio producto:**
  - el agua no tiene grasas, hidratos, azúcares ni alcohol;
  - sin grasas no hay saturadas ni trans;
  - sin hidratos no hay azúcares.
- **Una parte nunca supera su total:** saturadas y trans ≤ grasas, azúcares ≤ hidratos. Con el total conocido, una regla con umbral se decide si todo el intervalo posible queda a un lado (por ejemplo, con 3 g de hidratos, «azúcares > 5» es falsa).
- **No se supone nada por categoría** (como que la cerveza no tiene grasas): sería un dato inventado.
- **La sal del agua no se deduce:** hay aguas minerales con mucho sodio.
- **Hidratos de carbono en el modelo.** Para acotar los azúcares hacía falta este dato, que OFF trae en casi todos los productos y antes se descartaba. Ahora está en el modelo, en las reglas de Firestore, en la tabla nutricional y en el formulario de registro, que además comprueba que los azúcares no superan a los hidratos.
- **Transparencia.** El detalle muestra «Datos deducidos» con una frase por motivo, para que ningún veredicto descanse en datos que el usuario no ve.
- **Resultado con las respuestas guardadas:** 10 de 169 «Sin datos», todos de la cerveza sin datos. Para esos casos falta la mejora de «completar el dato que falta».

**Lectura en voz alta** (`expo-speech`, botón «Escuchar» en el resultado del escaneo y en el detalle):

- **Qué lee:** el nombre, el veredicto global, cada patología con su veredicto y sus motivos, los datos que faltan y el Nutri-Score. Es el mismo contenido que la pantalla, en orden de lectura.
- **Cómo lo lee:**
  - en español de España (`es-ES`) y algo más despacio que lo normal (`rate 0.9`);
  - las unidades se dicen enteras («gramos por cada 100 gramos», «E 951») y los paréntesis se convierten en pausas;
  - el botón pasa a «Detener», y la lectura se para al salir de la pantalla.
- **Por qué no se lee sola:** el botón es explícito porque quien usa TalkBack ya oye la pantalla, y una lectura automática se solaparía.
- **Voz:** usa la del sistema y elige una voz instalada de España, prefiriendo las que funcionan sin conexión.
  - **Fallo de `expo-speech` en Android:** construye el idioma con `Locale.Builder().setLanguage()`, que solo admite el idioma («es»). Con «es-ES» falla en silencio y lee en el idioma del teléfono; en el emulador, que está en inglés, leía en inglés. En Android se le pasa «es» más la voz elegida. Comprobado en el emulador: síntesis `spa-ESP` con la voz `es-es-x-eef-local`.
  - Si el teléfono no tiene ninguna voz en español, Android usa la que tenga.

## D-27 · Completar el dato que falta

Cuando un producto sale «Sin datos», el usuario puede copiar del envase lo que falta y la app vuelve a evaluarlo.

- **Privado, por usuario** (`users/{uid}/completions/{barcode}`). Los datos del usuario nunca van a la caché compartida `products`: sería el mismo agujero que cerró D-25, porque cualquiera podría cambiar el veredicto de los demás. Solo cambian sus propias evaluaciones. Las reglas lo hacen privado y validan cada campo; la eliminación de la cuenta (RGPD) los borra.
- **Solo lo que está en el envase** (`src/domain/product/completion.ts`):
  - azúcares, grasas saturadas y sal por 100 g o 100 ml;
  - la lista de ingredientes, que resuelve alcohol, cafeína, grasas hidrogenadas y aditivos;
  - alérgenos y trazas.
  - NOVA y Nutri-Score no se piden, porque no figuran en todos los envases.
  - El formulario pregunta solo lo que causa algún «Sin datos», más lo que el usuario ya hubiera guardado (para poder editarlo).
- **Nunca sustituye** lo que declara el producto: solo rellena lo que falta.
- **Alérgenos y trazas exigen una respuesta explícita:** «No lo he mirado», «El envase no indica ninguno» o «El envase indica estos». Una pregunta sin contestar sigue siendo desconocida. Si se interpretara como «ninguno», un dato que falta se convertiría en un «Apto» falso para una alergia.
- **Dónde se aplica:** en el escaneo, en el detalle y en el recálculo del historial.
  - El detalle ofrece «Completar los datos que faltan» o, si ya hay datos, «Datos añadidos por ti» con «Editar mis datos».
  - Al guardar o borrar, la entrada del historial se actualiza con el nuevo veredicto **sin contar un escaneo**. Para eso las reglas admiten una reevaluación que solo cambia `globalVerdict`, `verdicts` y `conditionIdsAtScan`.
- **Sin conexión:** se leen en una sola consulta que React Query guarda también para el modo sin conexión. Guardar exige conexión: el botón se desactiva y se muestra el aviso.
- **Comprobado en el emulador:**
  - La cerveza sin datos, consultada a través de la función, salía «Faltan datos» para diabetes. Al copiar 0,3 g de azúcares pasa a «Apto».
  - La entrada del historial cambia a APTO con `count` 1, y al volver a escanearla también sale «Apto».
- **Observación para la revisión de las reglas** (siguiente iteración): ninguna regla de diabetes tiene en cuenta el alcohol, así que una cerveza baja en azúcares sale «Apto». Es una cuestión del catálogo de reglas, no de esta mejora, y conviene que la valore un dietista-nutricionista.

## D-28 · Registro de productos en el servidor

**Problema** (riesgo residual de D-25). El teléfono creaba `products/{barcode}` con `source: 'user'`, y las reglas no pueden preguntar a OFF. Así, un usuario podía registrar como suyo un código que OFF sí conoce pero que nadie había consultado aún. Como los productos de usuario no caducan, ese producto inventado taparía para siempre los datos de OFF, y para todos. Había, además, otros tres huecos:

- el Nutri-Score lo calculaba el teléfono y las reglas solo comprobaban su formato, así que una app modificada podía guardar una «A» falsa;
- el autor podía reescribir su producto en cualquier momento;
- cualquier usuario podía sustituir la foto de cualquier producto o subir otros ficheros a su carpeta.

**Cloud Function `registerProduct`.** Usa la misma región, los mismos límites y el mismo App Check que `lookupProduct`. Su lógica es pura y está en `src/domain/product/serverRegistration.ts`:

- **Recibe lo que el usuario escribió, nunca un producto terminado** (`userProductInputSchema`, con los mismos límites que el formulario). Si llega un Nutri-Score, un `source` o un autor, la rechaza.
- **No sustituye nada.** Si el código ya tiene producto en la caché (copia de OFF o producto de otro usuario), devuelve ese producto (`status: 'exists'`).
- **Pregunta a OFF.** Si lo conoce, guarda la copia en la caché y la devuelve. Si OFF no responde, no registra nada y devuelve el error con su tipo, como en el escáner: nada se registra sin comprobar.
- **Construye el producto y su Nutri-Score en el servidor** con `buildUserProduct`, el mismo código que la vista previa del formulario.
- **Vale el primer registro.** El producto se crea con `create()`, que es atómico: si dos personas registran el mismo código a la vez, la segunda recibe el producto de la primera.
- **Solo acepta la foto del propio producto:** la URL de descarga de `products/{barcode}/front.jpg` en el _bucket_ del proyecto. No admite la foto de otro producto ni una imagen de fuera.

**Sin una segunda consulta a OFF.** El registro casi siempre llega justo después de un escaneo que no encontró nada:

- `lookupProduct` anota ese «no encontrado» en `offMisses/{barcode}`, una colección que solo usan las funciones;
- el registro da la nota por buena durante 24 horas y no gasta otra lectura del límite de OFF, que comparten todos los usuarios (D-25);
- solo podría colarse un producto que se añadiera a OFF entre el escaneo y el registro;
- la nota se borra en el mismo lote que crea el producto.

**Reglas:**

- **Firestore:** ningún cliente crea ni modifica productos. El autor solo puede quitar su identificador (`createdBy`) al eliminar la cuenta (RGPD): la regla admite únicamente ese cambio, junto con `updatedAt`.
- **Storage:** la foto solo se puede subir a `products/{barcode}/front.jpg`, y solo mientras el código no tiene producto. Una vez registrado (o copiado de OFF), queda fija. Lo comprueba una regla entre servicios (`firestore.exists`), que cuesta una lectura de Firestore por subida. Al desplegarla, la CLI pide conceder a Storage el permiso para leer Firestore (`docs/INSTALACION.md`).

**En la app:**

- El formulario no cambia. Al guardar, sube la foto y llama a la función.
- Si el producto ya existía, se abre su detalle con el aviso «Este producto ya estaba registrado…», y el historial guarda el producto real.
- Si OFF no puede confirmar que el producto es nuevo (límite de lecturas, caída o lentitud), se explica, y el formulario conserva los datos para reintentarlo.

**Pruebas:**

- **Unitarias:** todas las ramas del dominio, el contrato entre el formulario y el esquema del servidor, el cliente de la función y la pantalla.
- **Integración:**
  - las reglas de Firestore y de Storage;
  - la función a través del emulador: registro, producto existente, primer registro, datos falsificados, fotos ajenas y llamada sin sesión;
  - la rama «OFF lo conoce», con la lógica de la función y una respuesta guardada de OFF, sin red.

**Comprobado en el emulador Android** (16-12-2026):

- Un código desconocido, escaneado a través de la función, sale «no encontrado». Registrado con una foto de la galería, se guarda con el Nutri-Score calculado en el servidor. La URL de la foto (servida por el emulador en 10.0.2.2) se acepta y la imagen se ve en el detalle. La nota de «no encontrado» desaparece.
- Con el formulario de otro código desconocido ya relleno, se simula que otra persona lo registra antes. Al guardar se abre su producto con el aviso, el documento no cambia y el historial muestra el producto real.
- Las seis E2E siguen pasando (`docs/PRUEBAS.md`).

**Observación:** si OFF llegaba a conocer más adelante un código registrado por un usuario, la app seguía mostrando el producto del usuario. Resuelto en D-31.

## D-29 · Migración a la API v3 de Open Food Facts

**Motivo.** La documentación de OFF marca la API v2 como obsoleta (_deprecated, still supported for backward compatibility_) y recomienda la v3 para todas las integraciones. Si OFF la retirara, el escáner dejaría de encontrar productos.

**Versión fijada: v3.4** (`OFF_API_VERSION` en `src/data/off/offClient.ts`):

- **Cómo funcionan las versiones.** La v3 tiene versiones menores con cambios incompatibles, y OFF convierte cada respuesta a la versión que se pide. `/api/v3/` a secas equivale a la v3.0; la última es la v3.6.
- **Por qué no la v3.5 o la v3.6.** Desde la v3.5, `nutriments` llega vacío y los nutrientes vienen en `nutrition.aggregated_set`. OFF declara esa estructura «todavía en desarrollo activo». Además mezcla con los del envase valores estimados (`"source": "estimate"`, `"modifier": "~"`). Aceptarlos iría contra D-26, que solo deduce lo que es seguro.
- **Qué cambia de la v2 a la v3.4 en lo que usamos:**
  - el sobre de la respuesta: `status` pasa a ser `"success"` / `"failure"`, con `result.id` (`product_found`, `product_not_found`) y listas de `errors` y `warnings`;
  - las marcas en `brands_tags` llevan el prefijo `xx:`, pero la app lee `brands`;
  - desaparece `ingredients_hierarchy`, que no se usaba;
  - el resto de campos y `nutriments` siguen igual.
- **Un producto inexistente** sigue respondiendo con HTTP 404. Si el código es de cosmética o de comida para mascotas, la API de alimentos también da 404.

**Cambios:**

- **Cliente:** pide `/api/v3.4/product/{código}?fields=…`.
- **Normalizador:** acepta un producto cuando `status` empieza por `success`, aunque traiga avisos o errores, y deja de entender el sobre de la v2.
- **Respuestas guardadas:** las 15 se han vuelto a capturar con la v3.4, y cada una registra la versión con la que se capturó. Un test exige que coincida con la del cliente, así que cambiar de versión obliga a capturarlas de nuevo.
- **Caché de Firestore:** no hace falta migrarla, porque guarda el producto ya normalizado, no la respuesta de OFF.

**Comprobación:**

- **Mismos productos:** al normalizar las 15 respuestas reales con la v2 y con la v3.4, los productos salen idénticos, incluido el producto vacío y el inexistente.
- **Pruebas:** unitarias, integración con la función y una consulta real del cliente a la v3.4 (un producto encontrado en 203 ms y otro inexistente en 113 ms).

**Siguiente paso:** pasar a la estructura nueva de nutrientes cuando OFF la dé por estable. Habrá que decidir qué fuentes se aceptan (envase, fabricante, estimación) para no presentar estimaciones como datos del envase.

## D-30 · Cambiar el email desde el perfil

**Antes** el email era de solo lectura (D-22). Ahora las cuentas con contraseña lo pueden cambiar desde «Ajustes de la cuenta» > «Cambiar email».

**Cómo funciona** (`requestEmailChange`, pantalla `ChangeEmail`):

- **Datos que se piden:** el nuevo email y la contraseña actual. Firebase exige un inicio de sesión reciente para cambiar el email, y la contraseña además confirma que es el titular.
- **Enlace de confirmación:** se usa `verifyBeforeUpdateEmail`, que envía un enlace al nuevo email. El cambio solo se hace al abrirlo, así que una errata nunca deja al usuario sin poder entrar. Hasta entonces, el email sigue siendo el actual.
- **Sesión:** según la documentación de Firebase, un cambio de email cierra las sesiones abiertas, y el usuario vuelve a entrar con el nuevo email. La pantalla lo avisa antes de enviar el enlace.
- **Errores con mensaje propio:** email igual al actual, email ya usado por otra cuenta y contraseña incorrecta. Los genéricos hablarían de «iniciar sesión».
- **Cuentas de Google:** no ven la opción. Su email es el de Google, y el perfil lo explica.

**Sincronizar `users/{uid}`** (`useProfileEmailSync`, en `RootNavigator`):

- **Qué hace:** al volver a entrar, el perfil todavía tiene el email antiguo, y la app copia el de la cuenta.
- **Reglas:** el email del perfil ya no es inmutable. Puede quedarse igual o pasar a ser exactamente el de la cuenta con la que se ha iniciado sesión (`request.auth.token.email`), así que nadie puede poner otro.
- **Si la copia falla** (por ejemplo, sin conexión), se repite cuando cambia la sesión o el perfil.

**Comprobado:**

- **Integración con el emulador:**
  - el email solo cambia al aplicar el enlace;
  - el email anterior deja de iniciar sesión;
  - el nuevo entra verificado;
  - el perfil se sincroniza;
  - se rechazan la contraseña incorrecta, el email de otra cuenta y un email del perfil que no es el de la cuenta.
- **Diferencia con el proyecto real:** el emulador no cierra la sesión abierta al cambiar el email; eso queda por comprobar con el proyecto real.
- **Emulador Android:**
  - la petición desde Perfil muestra «Te hemos enviado un enlace a…»;
  - tras aplicar el enlace, se entra con el nuevo email y el perfil lo muestra;
  - `users/{uid}.email` se actualiza al entrar;
  - la pantalla y la ayuda del perfil se leen bien con la letra al 200 %.

## D-31 · Volver a consultar a OFF los productos de usuario

**Problema** (observación de D-28). Un producto que registra un usuario no caducaba nunca. Si Open Food Facts llegaba a conocer ese código más adelante, la app seguía mostrando para siempre los datos del usuario, que suelen estar menos completos que los de OFF (sin etiquetas de ingredientes, NOVA ni Nutri-Score oficial).

**Solución.** Se reutiliza el refresco en segundo plano de las copias de OFF (D-25):

- **Cada 30 días** un producto de usuario cuenta como pendiente de revisar (`isStaleCache`, `USER_PRODUCT_RECHECK_DAYS`). Su `fetchedAt` pasa a significar «última vez que se preguntó a OFF». Al registrarlo ya se comprobó que OFF no lo conocía (D-28), así que el valor inicial es correcto y no hace falta migrar nada.
- **La app** sigue mostrando el producto al instante. Si toca revisarlo, pide a `lookupProduct` en segundo plano que pregunte a OFF; el resultado se ve en el siguiente escaneo.
- **La función** (`lookupOnServer`):
  - Si OFF lo conoce **con datos de la tabla nutricional**, guarda la copia de OFF en su lugar, sin el autor.
  - Si OFF no lo conoce, o solo sabe su nombre, se queda el del usuario y se anota la consulta para no repetirla hasta dentro de 30 días (`markUserProductChecked`). Cambiar una tabla nutricional por un producto sin ella dejaría al usuario con menos datos y más «Sin datos».
  - Si OFF no responde, no se toca nada y se vuelve a intentar en el siguiente escaneo.
- **No se mezclan fuentes.** El producto es el del usuario o el de OFF, nunca una mezcla, para que la fuente que muestra el detalle sea siempre cierta. La foto del usuario queda en Storage sin usar: las reglas la fijan en cuanto el producto existe (D-28).
- **Coste:** como mucho, una lectura de OFF cada 30 días por producto de usuario que se escanee.

**Pruebas:**

- **Unitarias:** todas las ramas del dominio y el refresco en segundo plano de la app.
- **Integración con Firestore:**
  - un producto de usuario de hace 40 días que OFF conoce pasa a ser la copia de OFF;
  - uno que OFF no conoce se conserva con la consulta anotada;
  - en el siguiente escaneo, este último no vuelve a preguntar.

## D-32 · El campo con foco, siempre por encima del teclado

**Problema** (pendiente de D-24). Android dibuja de borde a borde y la ventana ya no se encoge con el teclado. `Screen` dejaba espacio para desplazarse, pero un campo de la mitad baja quedaba tapado al tocarlo hasta que el usuario desplazaba la pantalla a mano. Para personas mayores, escribir sin ver el campo es un obstáculo serio.

**Solución propia, sin dependencias nuevas** (decisión del responsable, 17-12-2026):

- **Alternativa descartada:** `react-native-keyboard-controller` exigía además `react-native-reanimated` y `react-native-worklets`, es decir, tres módulos nativos, cambios en Babel y Jest y recompilar la _development build_ y el APK.
- **Cómo funciona:**
  - `TextField` avisa a su `Screen` cuando recibe y pierde el foco, mediante el contexto `FocusedFieldContext`.
  - `useFocusedFieldScroll` mide el campo **entero** (etiqueta, caja, ayuda y error) y la parte visible de la pantalla, desde la cabecera hasta el borde superior del teclado, que da `useKeyboard`.
  - Desplaza solo lo justo para dejar 24 dp de margen (`scrollDeltaToShow`). Un campo ya visible no se mueve, y uno más alto que el hueco muestra su parte superior, donde empieza a escribirse.
- **Cuándo actúa:**
  - al abrirse el teclado, después de la primera pulsación, cuando ya está colocado el espacio inferior;
  - al cambiar de campo con el teclado abierto;
  - cuando el teclado cambia de tamaño, porque el numérico es más bajo.
- **Diálogos:** los campos de `AppDialog` no desplazan la pantalla que tienen detrás. El diálogo, en cambio, sí se coloca por encima del teclado: la ventana del `Modal` tampoco se encoge, así que suma el alto del teclado como margen inferior. Sin eso, al escribir la contraseña en «Eliminar cuenta» el teclado tapaba el botón de confirmar (encontrado en el recorrido completo del 21-12-2026).
- **Web:** no hay eventos de teclado y el navegador ya lo hace solo.
- **Primer intento:** medía solo la caja de texto, y la ayuda de debajo («Mínimo 8 caracteres») quedaba medio tapada. Ahí es donde salen también los errores, así que se mide el campo completo.

**Comprobado en el emulador Android:**

- **Registro, al tocar la contraseña:**
  - la pantalla se desplaza sola;
  - la ayuda termina a 24 dp del teclado: en y = 1454 px, con el teclado en y = 1517 (densidad 2,625);
  - con la letra al 200 % queda igual.
- **Producto nuevo, campo de fibra:** con el teclado numérico, pasa de quedar debajo del teclado (y = 1671–1778) a verse por encima (y = 1448–1555, con el teclado en y = 1633).
- **E2E:** las seis siguen pasando.

## D-33 · Alertas alimentarias de AESAN

**La necesidad.** Las personas mayores necesitan que se les recuerden a menudo las alertas sobre productos concretos, que pueden poner en riesgo su salud, y no suelen tener nada que les avise al momento. Son las alertas oficiales sobre productos retirados (Listeria, Salmonella, alérgenos no declarados…), no recordatorios de hábitos.

**Fuente: AESAN** (Red de Alerta Alimentaria, [aesan.gob.es/alertas](https://www.aesan.gob.es/alertas/alertas-alimentarias)):

- **Por qué AESAN y no RASFF.** La red europea RASFF no publica marcas ni operadores, así que no permite saber qué producto concreto está afectado.
- **Sin feed ni API.** AESAN no ofrece RSS, JSON ni datos abiertos de alertas, así que se leen sus páginas públicas.
- **Uso permitido.** Su [aviso legal](https://www.aesan.gob.es/aviso-legal) autoriza la reutilización, también comercial, sin desnaturalizar el contenido, citando la fuente y la fecha de la última actualización.
- **Tres secciones:** toda la población, personas con alergias o intolerancias, y consumidores de complementos alimenticios. En 2026 se publicaron unas 90 alertas, unas 7 u 8 al mes.
- **Sin código de barras.** Las alertas no publican EAN, solo nombre, marca, lote y fecha de consumo preferente. Por eso no se cruzan con los productos escaneados (decisión del responsable, 17-12-2026).

**Servidor: función programada `syncFoodAlerts`** (cada 6 horas, hora de Madrid):

- Lee el listado, abre solo las alertas que aún no tiene (con una pausa de 1 s entre páginas) y las guarda en `foodAlerts/{id}`.
- Una alerta publicada no cambia: las ampliaciones y las retiradas llegan como páginas nuevas.
- Un listado vacío se trata como un error (la página ha cambiado de formato), nunca como «no hay alertas».
- **Lector** (`src/data/aesan/parseAesan.ts`, con `node-html-parser`): título, fecha, sección, resumen, zona de distribución y productos. Los productos salen de las líneas «Nombre del producto», «Marca», «Lote», «Fecha de consumo preferente» y similares. Cuando la alerta los enumera en una lista, los datos comunes (marca, lotes) se aplican a cada uno.
- **Textos sin tocar.** Se guardan tal como los escribe AESAN y la app siempre enlaza a la alerta original.
- **Alérgenos** (`src/domain/alerts/allergens.ts`): se leen primero de «personas con alergia a…», luego de «presencia de… no declarado» y, en último caso, del título. Así, en «sulfitos no declarados en el etiquetado de gamba blanca» el alérgeno es el sulfito y no el marisco.
- **Reglas:** `foodAlerts` se lee con sesión iniciada y solo la escribe la función.
- **Región: Bélgica (`europe-west1`).** Cloud Scheduler, que ejecuta las funciones programadas, no existe en Madrid, y Firebase crea su tarea en la región de la función. El emulador no ejecuta funciones programadas, así que se descubrió al revisar la guía de instalación (21-12-2026); un test lo fija (`SCHEDULED_FUNCTIONS_REGION`). La función solo lee AESAN y escribe en Firestore cuatro veces al día: la distancia no importa.

**Qué alertas ve cada usuario** (`alertsForProfile`, decidido en el teléfono, así que las patologías no salen de él):

- Las de toda la población, todos.
- Las de alergias, quien tenga marcado ese alérgeno o intolerancia. Los alérgenos de cada condición se leen del catálogo de reglas, así que una alergia nueva en el catálogo recibe sus alertas sin publicar otra versión. Si no se pudo leer el alérgeno de una alerta, la recibe cualquiera con alguna alergia o intolerancia: es preferible un aviso de más que uno de menos.
- Las de complementos alimenticios quedan fuera.

**Cómo se entera el usuario** (decisión del responsable: notificación local y aviso en la app):

- **Pantalla «Alertas alimentarias»:** la más reciente primero, con el tipo (alerta, ampliación o retirada), la fecha, el resumen, hasta tres productos con sus datos y el botón «Ver la alerta en la web de AESAN». Al pie, la fuente y la fecha de la copia, como pide AESAN.
- **Inicio:** un aviso naranja arriba («Hay 2 alertas alimentarias nuevas que te afectan») o, si no hay nuevas, una tarjeta discreta abajo. Una alerta deja de ser nueva al salir de la pantalla de alertas.
- **Lista al día.** La lista se guarda 30 minutos. En el teléfono, React Query no la vuelve a pedir cuando la app vuelve a primer plano, e Inicio no se desmonta. Por eso la app la pide de nuevo si al volver tiene más de 30 minutos (la antigüedad se calcula con el reloj en ese momento: el temporizador que la marca como antigua puede no haber corrido en segundo plano).
- **Notificación local** (`expo-notifications`), si el usuario la activa en la pantalla de alertas:
  - pide el permiso del sistema;
  - una tarea en segundo plano (`expo-background-task`) comprueba cada pocas horas, como mínimo cada 3, cuando Android lo permite;
  - avisa una sola vez de las alertas de los últimos 14 días que ni se han notificado ni se han visto;
  - al activarla, las alertas que ya están en pantalla cuentan como avisadas, para no notificar el pasado;
  - al tocar la notificación se abre la pantalla de alertas y se vuelve a pedir la lista: la que había en memoria podía ser anterior a la alerta avisada.
- **Privacidad:**
  - una alerta de alergia revela un dato de salud, así que la notificación nunca nombra un alérgeno. Si hay alguna alerta de alergias, solo dice «Ábrelas en Nutrición para ver los productos afectados». Las de toda la población muestran su título, que no dice nada del usuario;
  - no basta con el canal: Android no aplica la visibilidad en la pantalla de bloqueo que fija la app (lo deciden los ajustes del teléfono; comprobado con `dumpsys notification`);
  - lo visto y lo avisado se guarda solo en el teléfono y se borra al cerrar sesión.
- **Comprobado en el emulador Android** (17-12-2026):
  - activar la casilla pide el permiso;
  - con una alerta nueva en el emulador y la tarea forzada (`adb shell cmd jobscheduler run -f -n androidx.work.systemjobscheduler com.nutricion.app <id>`), llega «Nueva alerta alimentaria» con su título;
  - con otra alerta nueva, la comprobación siguiente avisa solo de ella, sin repetir la ya avisada;
  - al tocar la notificación se abre la pantalla con esa alerta arriba, marcada como «Nueva»;
  - los textos nuevos se leen bien con la letra al 200 %.
- **Push desde el servidor (FCM).** Queda para cuando exista el proyecto Firebase real, porque necesita su configuración (`google-services.json`).

**Coste:** cuatro ejecuciones al día de la función y una lectura de, como mucho, 50 documentos por comprobación del teléfono.

## D-34 · firebase-tools 16 y dos JDK

- **Por qué.** `firebase-tools` 15 arrastraba `tar` ≤ 8.0.1, la única vulnerabilidad alta de `npm audit` (una veintena de avisos sobre la extracción de archivos). La versión 16.0.0 (16-12-2026) la corrige: `npm audit` pasa de 37 avisos (1 alto) a 30, ninguno alto.
- **El coste: Java 25.** En la versión 16 los emuladores de Firebase solo arrancan con Java 25 o posterior. Gradle sigue necesitando el JDK 21. Por eso hay dos JDK:
  - el **25** es el Java por defecto, en el `PATH`, y lo usan `firebase-tools` y Maestro;
  - el **21** solo se fija en `JAVA_HOME` al compilar Android: Gradle usa `JAVA_HOME`, y `firebase-tools` el `java` del `PATH`.
  - En la CI, `setup-java` instala los dos con el 25 por defecto, y el paso de Gradle de las E2E fija `JAVA_HOME` al 21 (`JAVA_HOME_21_X64`).
- **El resto de cambios de la versión 16 no nos afecta:** claves obsoletas de `firebase.json` que no usamos, Node 20, extensiones y funciones en Dart.
- **Comprobado** (17-12-2026): unitarias 682/682, integración 77/77 y E2E locales 7/7 con los emuladores y Maestro en Java 25; la compilación con `JAVA_HOME` en el JDK 21 y Java 25 en el `PATH`.

## D-35 · Auditoría automática de accesibilidad en la web (axe)

- **Por qué.** Las pruebas web encontraron un defecto de accesibilidad que la auditoría de Android no podía ver: el estado de las casillas no llegaba al navegador (D-24). Para buscar ese tipo de problemas de forma sistemática, las pruebas de Cypress auditan cada pantalla que recorren.
- **Cómo.** `auditA11y()` (`cypress/support/a11y.ts`) ejecuta axe-core 4.14 con las reglas de WCAG 2.2, niveles A y AA, el nivel de accesibilidad que se exige a la app.
  - Se auditan 16 pantallas y estados: Bienvenida (también con el aviso de cuenta no creada), Política, Patologías (en el registro y en el perfil), Inicio (usuario nuevo y con alertas), el diálogo de declinar, Iniciar sesión (también con el aviso del enlace), Perfil (también con el aviso de datos guardados), Escanear, el resultado, el detalle y Alertas.
  - Cualquier incidencia hace fallar la prueba, con la regla, su impacto y los elementos afectados.
  - No se usa `cypress-axe`: su última versión (1.7.0) no admite Cypress 16, así que el ayudante inyecta axe-core directamente.
- **Primera auditoría** (18-12-2026): 10 de las 16 pantallas con incidencias, de 6 tipos, todas corregidas:
  - **Indicadores de carga sin nombre.** Ahora se anuncian como «Cargando…». El de dentro de un botón ocupado queda oculto: el botón ya dice que está ocupado.
  - **Páginas sin título (WCAG 2.4.2).** Las pantallas con botón de volver tenían el título vacío. Cada pantalla lleva ahora el de su encabezado, por ejemplo «Login · Nutrición» (`src/app/navigation/documentTitle.ts`).
  - **Texto visible que no formaba parte del nombre accesible (WCAG 2.5.3).** Importa a quien controla el teléfono con la voz, también en Android. Afectaba al botón de Google, ahora «Continuar con Google», al de «Escuchar», ahora «Escuchar el resultado en voz alta», y a la tarjeta del resultado, que ahora se nombra con lo que muestra.
  - **`aria-selected` en el botón de la linterna,** que no es válido en un botón. Sobraba: la etiqueta ya dice si enciende o apaga.
  - **Fotos de producto sin texto alternativo.** Son decorativas (el nombre está al lado), así que en la web llevan ahora `alt=""`.
  - **`aria-modal` sin rol de diálogo.** Era la animación de entrada del diálogo: al terminar, react-native-web le da el rol de diálogo y activa la trampa de foco. La prueba espera a ese momento para auditar.
- **Límites.** Las herramientas automáticas solo encuentran una parte de los problemas de accesibilidad: no sustituyen la revisión con lector de pantalla ni la prueba con usuarios. En Android siguen la auditoría de los tests unitarios (`src/screens/a11y.test.tsx`) y la revisión manual.

## D-36 · Aviso de email sin verificar

- **Decisión:** al registrarse con email se envía el mensaje de verificación, pero la app no exige verificarlo para entrar (RF-6). Mientras no se verifica, Inicio muestra un aviso con «Reenviar email». Las cuentas de Google no lo ven: su email es el de Google.
- **Problema** (21-12-2026): después de abrir el enlace, el aviso seguía en Inicio hasta cerrar la app y volver a abrirla.
  - El enlace se abre fuera de la app, en el correo o en el navegador.
  - El SDK de Firebase solo vuelve a leer la cuenta al arrancar: `user.emailVerified` no cambia solo, y `reload()` no avisa a `onAuthStateChanged` si el usuario es el mismo.
- **Solución** (`useEmailVerified` y `refreshEmailVerified`):
  - Cuando la app vuelve a primer plano y el email sigue sin verificar, vuelve a leer la cuenta (`reload`). Si ya está verificada, quita el aviso.
  - Solo escucha mientras queda algo por comprobar. Con el email verificado, o en una cuenta sin contraseña, no hace ninguna petición.
  - Sin sondeo periódico: como el enlace se abre fuera de la app, el cambio se nota al volver a ella. Si se abre en otro dispositivo con la app delante, el aviso se va la siguiente vez que la app vuelve a primer plano o arranca.
  - Si la lectura falla (por ejemplo, sin conexión), el aviso se mantiene y se vuelve a intentar la próxima vez.
- **Pruebas:**
  - **Unitaria del aviso:** en segundo plano no pregunta; sin conexión o sin verificar, se mantiene; verificado, desaparece y deja de preguntar.
  - **Integración con el emulador de Auth:** tras aplicar el enlace, `emailVerified` sigue en falso hasta que se vuelve a leer la cuenta.
- **Comprobado en el emulador Android** (21-12-2026): con el enlace que genera el emulador de Auth abierto en Chrome, el aviso desaparece al volver a la app, sin cerrarla.
- **Pendiente con el proyecto real:** que el email llegue en español y con el nombre «Nutrición» (`docs/INSTALACION.md`, apartado 4.2).

## Siguiente iteración (fuera de alcance ahora)

- Avisos de alertas alimentarias enviados por el servidor (Firebase Cloud Messaging) cuando exista el proyecto Firebase real; hoy los genera el propio teléfono (D-33).
- Login con Facebook. La interfaz `SocialAuthProvider` admite añadir el proveedor (D-18).
- Envío a Open Food Facts de los productos registrados por usuarios.
- Adoptar la estructura nueva de nutrientes de la API v3.5+ de Open Food Facts cuando OFF la dé por estable, decidiendo qué fuentes de datos se aceptan (D-29).
- Revisión del catálogo de reglas con un dietista-nutricionista. Por ejemplo, ninguna regla de diabetes tiene en cuenta el alcohol (D-27), y los sulfitos no tienen condición asociada (`docs/REGLAS.md`).
- Texto definitivo de la política de privacidad, revisado por un responsable legal; hoy es un borrador marcado como TODO.
