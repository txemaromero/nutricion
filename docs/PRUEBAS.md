# Plan y resultados de pruebas

Pruebas de la app **Nutrición**. Resultados del 18-12-2026, tras añadir las E2E web y su auditoría de accesibilidad (decisiones D-24 y D-35). Las unitarias y las de integración se volvieron a ejecutar el 21-12-2026, tras la comprobación del email verificado al volver a la app.

## Resumen

| Tipo                 | Herramienta                                           | Alcance                                           | Resultado                                                                       | Comando                                                     |
| -------------------- | ----------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Estática             | ESLint 9, Prettier, TypeScript 6 estricto             | Todo el código                                    | Sin errores ni avisos                                                           | `npm run lint`, `npm run format:check`, `npm run typecheck` |
| Unitarias            | Jest 30 + React Native Testing Library 14             | 78 ficheros, 691 tests                            | **691/691**. Cobertura: 94,0 % de sentencias en global y 99,2 % en `src/domain` | `npm test`                                                  |
| Integración          | Jest + Firebase Emulator Suite                        | 11 ficheros, 78 tests (Cloud Functions incluidas) | **78/78**                                                                       | `npm run test:integration`                                  |
| E2E                  | Maestro 2.14 en el emulador Android (Pixel 7, API 36) | 7 flujos                                          | **7/7** en 7 min 31 s; en GitHub Actions, 7/7 en 7 min 40 s                     | `npm run e2e`                                               |
| E2E web              | Cypress 16.6 (Electron) sobre la exportación web      | 7 pruebas y 16 auditorías de accesibilidad (axe)  | **7/7** en unos 30 s, sin incidencias de WCAG 2.2 AA                            | `npm run e2e:web`                                           |
| Accesibilidad        | Auditoría automática + revisión manual                | Todas las pantallas                               | Sin incidencias abiertas                                                        | Incluida en `npm test`                                      |
| Integración continua | GitHub Actions                                        | Calidad estática, unitarias e integración; E2E    | En verde en cada subida a `main`; E2E a mano y cada lunes                       | `.github/workflows/ci.yml`, `e2e.yml`                       |

Umbrales de cobertura exigidos por Jest: 70 % global y 90 % en `src/domain`. La configuración excluye los ficheros que solo envuelven el SDK de Firebase (inicialización y repositorios), porque los cubren los tests de integración.

## Pruebas unitarias

- **Motor de reglas** (`src/domain/suitability`):
  - Cada operador, `all`/`any`, `unless` y la lógica de tres valores, en la que la falta de un dato da `SIN_DATOS` y nunca `APTO`.
  - Severidad y veredicto global.
  - Cada regla de la semilla con productos que la cumplen y que no.
- **Nutri-Score 2023** (`src/domain/nutriscore`):
  - 12 productos reales de Open Food Facts de distintas categorías (general, bebidas, agua, queso y grasas y aceites; el tope de proteínas de la carne roja tiene su propio test). El grado calculado coincide con el oficial.
  - Casos "no calculable".
- **Normalizador de OFF:** 15 respuestas reales de la API v3.4 guardadas en `__fixtures__` (un test exige que sean de la versión que pide el cliente), más productos vacíos, inexistentes y con la energía solo en kJ. Los códigos de barras (dígito de control, UPC-A y UPC-E) tienen sus propios tests.
- **Historial:** recálculo de veredictos, filtros, búsqueda sin tildes y periodos del gráfico.
- **Datos deducidos:** valores del agua, partes de un total nulo y máximos (saturadas ≤ grasas, azúcares ≤ hidratos) en las comparaciones. Con las respuestas guardadas, «Sin datos» pasa de 13 a 10 de 169 resultados (decisión D-26).
- **Completar datos:** qué se pregunta según lo que falta, que nunca se sustituya lo que declara el producto, que una pregunta de alérgenos sin contestar siga siendo desconocida, y el flujo completo desde el detalle (guardar, editar, borrar y error al guardar).
- **Registro en el servidor** (decisión D-28):
  - todas las ramas de la función: producto ya en la caché, OFF lo conoce, OFF no responde, nota de «no encontrado» reciente o caducada, y registro simultáneo;
  - lo que genera el formulario pasa el esquema del servidor, que rechaza un producto terminado (Nutri-Score inventado, `source` o autor);
  - solo se acepta la URL de la foto del propio producto;
  - la pantalla abre el producto que ya existía con su aviso, y explica cuándo OFF no puede confirmar que el producto es nuevo.
- **Alertas alimentarias** (decisión D-33):
  - el lector de AESAN con su listado y seis alertas reales guardadas en `src/data/aesan/__fixtures__`: alergias con uno o varios alérgenos, retirada, ampliación, complementos y una lista de productos que comparten marca y lotes; lo que sale cumple el esquema guardado;
  - la sección y el tipo de cada alerta, y el alérgeno: lo encontrado, no el producto en el que se encontró;
  - qué alertas ve cada usuario según sus patologías, con los alérgenos leídos del catálogo de reglas;
  - la sincronización: solo lee las alertas nuevas, sigue tras una página que falla y trata un listado vacío como un error;
  - la comprobación en segundo plano (solo lo reciente, ni avisado ni visto), el permiso, y una notificación que nunca nombra un alérgeno;
  - la pantalla de alertas, el aviso de Inicio, la apertura desde la notificación con la lista pedida de nuevo, y la nueva consulta al volver la app a primer plano si la lista tiene más de 30 minutos.
- **Verificación del email** (decisión D-36): el aviso de Inicio desaparece cuando la app vuelve a primer plano y la cuenta ya está verificada; sin conexión, o si aún no se ha abierto el enlace, se mantiene.
- **Lectura en voz alta:** el texto leído, la conversión de unidades, la elección de la voz y el botón «Escuchar»/«Detener».
- **Utilidades:**
  - contraste AA de todos los tokens de color;
  - fechas en español;
  - fortaleza de la contraseña;
  - validaciones de los formularios;
  - serialización de la caché sin conexión;
  - desplazamiento del campo con foco por encima del teclado (D-32): el cálculo, el teclado que se abre o cambia de tamaño, y que los campos de un diálogo no muevan la pantalla.
- **Pantallas y componentes** con React Native Testing Library: cada pantalla de la app con sus estados de carga, error, vacío y éxito, y la navegación entre ellas.
- **Auditoría de accesibilidad** (`src/screens/a11y.test.tsx`):
  - Recorre todas las pantallas y comprueba que cada control pulsable tiene rol y nombre accesible, y que cada campo de texto tiene etiqueta.
  - Exige además un número mínimo de controles por pantalla, para que una pantalla vacía no pase la prueba.

## Pruebas de integración

Se ejecutan contra la Firebase Emulator Suite (proyecto `demo-nutricion`). `npm run test:integration` la arranca y la para.

| Fichero                                             | Qué comprueba                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/firebase/repos.int.test.ts`               | Repositorios de usuarios, historial (alta, nuevo escaneo con `count + 1`, borrado), productos y catálogo, con validación zod al leer                                                                                                                                                                                                                                                                                            |
| `tests/rules/firestore.rules.int.test.ts`           | Reglas de Firestore: ningún cliente crea ni modifica productos (solo las funciones); el autor solo puede anonimizar el suyo; `offMisses` es solo del servidor; `foodAlerts` se lee con sesión y solo la escribe la función (D-33); cada usuario accede solo a lo suyo, campos validados, `updatedAt == request.time`, `createdAt` inmutable y email que solo puede pasar a ser el de la cuenta (D-30), catálogo de solo lectura |
| `tests/rules/storage.rules.int.test.ts`             | Reglas de Storage: solo imágenes de menos de 5 MB; avatar solo del propietario; la foto de un producto, solo en `front.jpg` y solo mientras el código no tiene producto (regla entre servicios)                                                                                                                                                                                                                                 |
| `tests/auth/authFlows.int.test.ts`                  | Alta, login, declinar la política (se borra la cuenta), guardado del perfil y de las patologías; el email verificado con el enlace se detecta al volver a leer la cuenta                                                                                                                                                                                                                                                        |
| `tests/auth/changeEmail.int.test.ts`                | Cambio de email (D-30): solo cambia al aplicar el enlace, el email anterior deja de entrar, el nuevo entra verificado y el perfil se sincroniza. Se rechazan la contraseña incorrecta y el email de otra cuenta                                                                                                                                                                                                                 |
| `tests/scan/scanFlow.int.test.ts`                   | Escaneo completo con OFF simulado: producto en caché, en OFF (la lógica de la función escribe la copia con el Admin SDK y la app la lee) o en ninguno, y escritura del historial. Productos de usuario de hace más de 30 días: OFF los sustituye si ya los conoce; si no, se conservan con la consulta anotada (D-31)                                                                                                           |
| `tests/products/userProduct.int.test.ts`            | Registro de un producto nuevo con foto a través de la función, nuevo escaneo desde la caché y foto ya fija; con un código que OFF conoce, se guarda y se devuelve el de OFF                                                                                                                                                                                                                                                     |
| `tests/account/deleteAccount.int.test.ts`           | Eliminación de la cuenta (RGPD): historial, perfil, avatar y anonimización. Si la reautenticación falla, no se borra nada                                                                                                                                                                                                                                                                                                       |
| `tests/functions/lookupProduct.int.test.ts`         | La función `lookupProduct` llamada como la llama la app, a través del emulador de Functions: exige sesión, rechaza códigos no válidos y sirve la caché sin el identificador del autor. Ningún caso llama a Open Food Facts                                                                                                                                                                                                      |
| `tests/functions/registerProduct.int.test.ts`       | La función `registerProduct` a través del emulador de Functions: registra con el Nutri-Score calculado en el servidor, devuelve el producto que ya existía sin sustituirlo, vale el primer registro y rechaza datos falsificados, fotos ajenas y llamadas sin sesión. Ningún caso llama a Open Food Facts                                                                                                                       |
| `tests/alerts/foodAlerts.int.test.ts`               | Alertas de AESAN (D-33) con las páginas guardadas: la sincronización las copia una sola vez con el Admin SDK y la app las lee de la más nueva a la más antigua; un usuario con diabetes recibe solo las de toda la población. Ningún caso llama a la web de AESAN                                                                                                                                                               |
| `src/data/firebase/repos.int.test.ts` (completions) | Guardar, listar, sustituir y borrar los datos completados, y reevaluar una entrada del historial sin contar un escaneo. Las reglas los hacen privados y validan cada campo                                                                                                                                                                                                                                                      |

## Pruebas E2E (Maestro)

Los flujos están en `e2e/`. Los seis primeros corresponden a las tareas del test con usuarios del prototipo; el séptimo recorre las alertas alimentarias (D-33).

| Flujo                   | Tarea                                                | Comprobaciones                                                                                           | Duración   |
| ----------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------- |
| `01-registro`           | (1) Registro completo aceptando la política          | Formulario con fecha y género, política, patologías (diabetes) e Inicio saludando por el nombre          | 1 min 25 s |
| `02-declinar-politica`  | (2) Registro declinando la política                  | Diálogo de confirmación; vuelta a Bienvenida con el aviso de que no se ha creado la cuenta               | 1 min 16 s |
| `03-login-recuperacion` | (3) Login con email y recuperación de la contraseña  | Aviso de enlace enviado al email escrito; login y saludo                                                 | 45 s       |
| `04-patologias`         | (4) Marcar y desmarcar patologías                    | Marcar hipertensión, guardar, comprobar al volver a abrir; desmarcar, guardar y comprobar                | 1 min 8 s  |
| `05-escaneo`            | (5) Escaneo con entrada manual de un código conocido | Nutella (3017620422003): nombre, veredicto "No recomendado" y, en el detalle, la diabetes con su motivo  | 1 min 1 s  |
| `06-perfil`             | (6) Edición del perfil                               | Cambiar el nombre, mensaje "Datos actualizados." y saludo nuevo en Inicio                                | 1 min 3 s  |
| `07-alertas`            | Alertas alimentarias (D-33)                          | Aviso de 2 alertas nuevas en Inicio, la alerta de Listeria en la pantalla y, al volver, Inicio sin aviso | 53 s       |

**Datos de partida.** Antes de los flujos, `scripts/e2e-setup.ts` deja los emuladores en un estado conocido:

- vacía Auth y Firestore y carga el catálogo;
- crea la cuenta `e2e@nutricion.test` con la política aceptada, los datos personales y diabetes;
- guarda en la caché el producto 3017620422003, así que ningún flujo depende de Open Food Facts;
- copia las seis alertas de AESAN guardadas en `src/data/aesan/__fixtures__`, así que ningún flujo depende de la web de AESAN.

**Arranque de cada flujo.** Cada flujo empieza con la app sin datos (`clearState`). Abre el _bundle_ de Metro con el enlace del _dev client_ y cierra su menú de desarrollo si aparece.

**Requisitos para ejecutarlos:**

- emulador Android con la _development build_ instalada;
- Metro en marcha (`npm start`);
- Maestro en el `PATH` con el JDK 25, el mismo Java que los emuladores de Firebase (decisión D-34; ver `docs/INSTALACION.md`).

`npm run e2e` arranca los emuladores de Firebase, prepara los datos y ejecuta los siete flujos. Si los emuladores ya están en marcha, usa `npm run e2e:flows`.

**En GitHub Actions** (`.github/workflows/e2e.yml`, decisión D-24): a mano y cada lunes, en un emulador Pixel 7 con API 36 (imagen ATD para CI) y la _development build_ guardada en la caché. La primera ejecución completa, el 17-12-2026, pasó los 7 flujos en 7 min 40 s, en un trabajo de 14 minutos. Allí cada flujo se ejecuta en su propio proceso de Maestro (`npm run e2e:ci`).

**Problemas encontrados por los flujos y corregidos:**

- En la CI, Android mostraba «Process system isn't responding» sobre la app, y Maestro perdía el emulador tras unos 165 s de sesión. Los dos se resolvieron en la configuración de la CI, sin tocar la app (decisión D-24).
- Con el teclado abierto, los campos que quedaban debajo no se podían desplazar a la vista. Android dibuja de borde a borde y la ventana ya no se encoge con el teclado. `Screen` añade ahora el alto del teclado como espacio al final del contenido (`useKeyboardHeight`). Desde D-32, además, el campo que recibe el foco se lleva solo por encima del teclado (`useFocusedFieldScroll`).
- En `07-alertas`, el desplazamiento se paraba en cuanto asomaba el borde de la tarjeta buscada. El flujo busca ahora el texto de la alerta y lo centra: se corrigió el flujo, no la app.
- El flujo esperaba la pantalla "Datos de perfil" después de la política. La app la salta, como debe, cuando el formulario de registro ya trae todos los datos personales: se corrigió el flujo, no la app.

## Pruebas E2E web (Cypress)

Las pruebas están en `cypress/e2e/` y repiten las siete tareas de los flujos de Maestro en la versión web, con los mismos `testID` (en la web, `data-testid`) y los mismos datos de partida. `npm run e2e:web` exporta la web, arranca los emuladores, carga los datos y la sirve en el puerto 8090 para Cypress (decisión D-24). Tarda unos 3 minutos, de los que las pruebas son unos 30 s. En GitHub Actions es el trabajo `web` del flujo E2E.

Cada prueba audita además con axe-core las pantallas que recorre: 16 pantallas y estados, con las reglas de WCAG 2.2 A y AA (decisión D-35). La primera auditoría encontró 6 tipos de problemas en 10 pantallas, todos corregidos: indicadores de carga sin nombre, páginas sin título, texto visible que no estaba en el nombre accesible, un atributo ARIA no válido en la linterna y fotos sin texto alternativo. La sexta, un diálogo sin rol, era solo su animación de entrada.

**Problemas encontrados por las pruebas web y corregidos** (los dos en la app):

- La versión web no arrancaba desde las alertas alimentarias (D-33): un hook de expo-notifications que no existe en el navegador tiraba la app. Ahora la web tiene su propia versión del hook, que no hace nada.
- En la web, los lectores de pantalla no sabían si una casilla, una opción o un chip estaba marcado, ni si un botón estaba desactivado: react-native-web 0.21 ignora `accessibilityState`. Los componentes usan ahora las propiedades `aria-*`, que React Native también entiende.

## Accesibilidad

Lista de comprobación de accesibilidad (decisión D-23):

| Criterio                                         | Cómo se comprueba                                                                                                                                   | Resultado                                                                                                                       |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Rol y etiqueta en cada control                   | Auditoría automática de todas las pantallas; en el dispositivo, volcado de `uiautomator` (Inicio, Escanear, Perfil, Patologías, Registrar producto) | Ningún control sin nombre                                                                                                       |
| Contraste AA (4,5:1)                             | Test de los tokens de color                                                                                                                         | Todos cumplen                                                                                                                   |
| Texto ≥ 16, títulos ≥ 22, áreas táctiles ≥ 48 dp | Tokens del tema + revisión                                                                                                                          | Cumple                                                                                                                          |
| Letra al 200 %                                   | Emulador con `font_scale 2.0` en todas las pantallas                                                                                                | Tres defectos corregidos: barra de pestañas, campos de solo lectura y nombres del gráfico de Inicio (ahora barras horizontales) |
| Veredicto con icono + texto + color              | Componentes `VerdictBadge` y tarjeta de resultado                                                                                                   | Cumple                                                                                                                          |
| Estados de carga, error y vacío                  | Tests de cada pantalla                                                                                                                              | Cubiertos                                                                                                                       |
| Aviso médico                                     | Detalle de producto                                                                                                                                 | Presente                                                                                                                        |
| WCAG 2.2 A y AA en la web                        | Auditoría con axe-core en las pruebas de Cypress: 16 pantallas y estados (D-35)                                                                     | Sin incidencias, tras corregir 6 tipos de problemas                                                                             |

## Rendimiento

Criterio de la fase 4: un producto real escaneado muestra su veredicto en menos de 4 s. Medido en el emulador Android contra los emuladores de Firebase (D-20), cuando la app aún llamaba directamente a Open Food Facts:

| Caso                                                | Tiempo |
| --------------------------------------------------- | ------ |
| Producto consultado en Open Food Facts              | 628 ms |
| Producto en la caché de Firestore                   | 129 ms |
| Código inexistente (hasta abrir Registrar producto) | 679 ms |
| Producto registrado por el usuario, desde la caché  | 615 ms |

**Con la Cloud Function (D-25).** Medido en el emulador Android contra el emulador de Functions:

| Caso                                                                      | Tiempo                                      |
| ------------------------------------------------------------------------- | ------------------------------------------- |
| Producto nuevo a través de la función (función ya en marcha)              | 684 ms, de los que 188 ms son de la función |
| Producto ya en la caché compartida (sin llamar a la función)              | 34 ms                                       |
| Primera llamada tras arrancar el emulador de Functions (arranque en frío) | 13,5 s                                      |

El arranque en frío del emulador, con el equipo cargado, no es representativo de producción, donde una función de 2.ª generación suele arrancar en uno o dos segundos. Si hiciera falta, `minInstances: 1` lo elimina, con coste.

## Verificación manual en el emulador Android

Además de las pruebas automáticas, se recorrieron con la _development build_ y los emuladores de Firebase:

- **Onboarding completo** con email y con Google emulado, y persistencia de la sesión al reiniciar la app.
- **Escaneo** con la cámara y con la entrada manual, en las tres variantes: OFF, caché y no encontrado.
- **Registro de un producto** con foto de la cámara y nuevo escaneo desde la caché.
- **Inicio, historial y perfil:** cambio de avatar, cambio de contraseña y eliminación de la cuenta con reautenticación de Google. Storage y Firestore quedan vacíos.
- **Sin conexión:**
  - Modo avión con la app abierta: aviso, producto guardado evaluado y error claro para un producto nuevo.
  - Arranque en frío con Firebase inaccesible: Inicio con el perfil, el historial y el aviso de datos guardados.
- **Consola de Metro sin avisos** en el uso normal (D-23).
- **Datos deducidos (D-26).** El agua mineral (5449000120731), consultada a través de la función, sale «Apto» para diabetes. Antes salía «Sin datos». El detalle explica «Es agua: no tiene azúcares, grasas ni alcohol».
- **Completar el dato que falta (D-27).** La cerveza 03465653, sin datos, sale «Faltan datos» para diabetes. Tras copiar 0,3 g de azúcares sale «Apto»; el detalle muestra «Datos añadidos por ti», la entrada del historial se actualiza sin contar un escaneo y el siguiente escaneo también sale «Apto».
- **Alertas alimentarias (D-33).**
  - Al activar la casilla se pide el permiso de notificaciones.
  - Con una alerta nueva en el emulador y la tarea en segundo plano forzada, llega «Nueva alerta alimentaria» con su título. En la comprobación siguiente solo se avisa de otra alerta nueva, sin repetir la ya avisada.
  - Al tocar la notificación se abre «Alertas alimentarias» con esa alerta arriba, marcada como «Nueva».
  - Android no aplica la visibilidad en la pantalla de bloqueo que fija la app (`dumpsys notification`). Por eso la notificación nunca nombra un alérgeno.
  - Pantalla de alertas y tarjeta de Inicio revisadas con letra al 200 %.
  - **Defecto encontrado y corregido:** al tocar la notificación, la pantalla mostraba la lista que había en memoria, anterior a la alerta avisada. Ahora se vuelve a pedir al abrirla desde la notificación, y también al volver la app a primer plano si la lista tiene más de 30 minutos.
- **Recorrido completo (21-12-2026)**, de la bienvenida al inicio pasando por el escaneo y el registro de un producto, con capturas de cada paso:
  - **Alta con email:** Bienvenida → Registro (con el selector de fecha del sistema y la fortaleza de la contraseña) → Política → Patologías → Inicio, con saludo, aviso de email sin verificar, alertas, estado vacío y hábitos. La pantalla «Datos de perfil» se salta, como debe, porque el formulario ya traía todos los datos.
  - **Alta con Google (emulado):** Política → Datos de perfil precargados, con el email de solo lectura → Patologías → Inicio.
  - **Escaneo de un producto que no estaba en la caché:** la función `lookupProduct` lo trae de Open Food Facts; resultado, detalle completo y «Escuchar».
  - **Código desconocido:** aviso, «Registrar producto» con el Nutri-Score en directo («Calculado por la app») y decimales con coma, y detalle «Registrado por un usuario de la app».
  - **Completar el dato que falta (D-27):** la alergia a la leche pasa de «Sin datos suficientes» a «Apto».
  - **Inicio e historial:** últimos productos, gráfico por veredicto, filtros y búsqueda.
  - **Perfil:** política de privacidad, cambio de contraseña, cierre de sesión, entrada con la contraseña nueva y eliminación de la cuenta. Después se comprobó en los emuladores que se habían borrado la cuenta, el perfil, el historial y los datos completados, y que el producto registrado quedaba sin autor.
  - **Defecto encontrado y corregido:** con el teclado abierto, el diálogo «Eliminar cuenta» quedaba debajo del teclado y no se veía el botón de confirmar. Ahora `AppDialog` se coloca por encima del teclado (D-32).
- **Lectura en voz alta (D-26).** «Escuchar» lee el resultado con la voz de España (`spa-ESP`, `es-es-x-eef-local`); el botón pasa a «Detener» mientras habla.
- **Verificación del email (D-36, 21-12-2026).** Con una cuenta sin verificar, Inicio muestra el aviso. Se abrió en el Chrome del emulador Android el enlace de verificación que genera el emulador de Auth y, al volver a la app, el aviso desapareció sin cerrarla.
  - **Defecto corregido:** antes, el aviso seguía en Inicio hasta cerrar la app y volver a abrirla, porque el SDK de Firebase solo vuelve a leer la cuenta al arrancar. Ahora la app la vuelve a leer cada vez que vuelve a primer plano mientras el email está sin verificar.

## Pendiente y fuera de alcance

- **App Check y despliegue de las funciones.** El módulo nativo compila y la lógica tiene tests, pero un token real de Play Integrity y la aplicación de App Check solo se pueden comprobar con el proyecto Firebase real (decisión D-25), igual que las funciones desplegadas, los emails de Firebase y la regla de Storage entre servicios. La lista completa está en `docs/INSTALACION.md`, apartado 4.2.
- **Google Sign-In real y APK de EAS.** Necesitan el proyecto Firebase real y una cuenta de Expo (ver `docs/INSTALACION.md`, apartados 4 y 5). Los flujos E2E se ejecutan con la _development build_.
- **Pruebas de carga:** fuera de alcance.
