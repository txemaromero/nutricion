# Motor de reglas de aptitud

> La app es **informativa** y no sustituye el consejo de un profesional sanitario. Los umbrales son orientativos.

## 1. Cómo funciona

1. El producto (`Product`, modelo interno independiente de Open Food Facts) se convierte en un objeto de **hechos** (`buildFacts`, `src/domain/product/facts.ts`).
2. Cada **regla** de la colección `rules` evalúa una expresión (`when`) sobre esos hechos. Opcionalmente tiene una excepción (`unless`).
3. Las reglas de cada **condición** del usuario se agregan en un veredicto por condición. El **veredicto global** es el peor de todos.

El motor es TypeScript puro (`src/domain/suitability/`): no depende de React ni de Firebase.

### Formato de una regla

```json
{
  "id": "gluten-alergeno",
  "conditionId": "gluten",
  "verdict": "NO_RECOMENDADO",
  "when": { "field": "allergens", "op": "includesAny", "value": ["en:gluten"] },
  "unless": { "field": "labels", "op": "includesAny", "value": ["en:no-gluten"] },
  "reason": "Contiene gluten",
  "recommendationId": "gluten-sello",
  "active": true,
  "version": 1
}
```

- **Operadores:** `>`, `>=`, `<`, `<=`, `==`, `in`, `includesAny`, `notIncludesAny`, `exists`, `notExists`.
- **Combinadores:** `{ "all": [...] }` y `{ "any": [...] }`, anidables.
- **Esquema:** `ruleSchema` en `src/types/catalog.ts`. Las reglas se validan al leerlas de Firestore.

### Lógica de tres valores (dato desconocido ≠ apto)

Cada expresión devuelve `verdadero`, `falso` o `faltan datos`.

| Situación                                       | Resultado                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Un campo numérico, escalar o de lista no existe | `faltan datos`                                                                            |
| `exists` / `notExists`                          | nunca `faltan datos`                                                                      |
| `all`                                           | `falso` si alguno es falso; si no, `faltan datos` si alguno falta; si no, `verdadero`     |
| `any`                                           | `verdadero` si alguno es verdadero; si no, `faltan datos` si alguno falta; si no, `falso` |

Por regla:

- `when` verdadero y sin excepción → la regla **se dispara**.
- `when` falso → **pasa**.
- `when` con datos que faltan → **SIN_DATOS**, nunca APTO.
- Si la excepción (`unless`) no se puede comprobar, la regla se mantiene. Es la opción conservadora.

Por condición:

1. Si alguna regla se dispara, el veredicto es el peor de las disparadas. Se muestran todos los motivos, del más grave al menos.
2. Si ninguna se dispara pero alguna no tenía datos → **SIN_DATOS**, y se informa de qué datos faltan (`missingFields`).
3. Si no hay reglas para la condición → **SIN_DATOS**.
4. En cualquier otro caso → **APTO**.

**Gravedad:** NO_RECOMENDADO > PRECAUCIÓN > SIN_DATOS > APTO. El global es el peor de todas las condiciones.

### Hechos disponibles

| Campo                                                                                                                                                                                                                | Origen                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nutriments.energyKcal100g`, `energyKj100g`, `fat100g`, `saturatedFat100g`, `carbohydrates100g`, `sugars100g`, `salt100g`, `fiber100g`, `proteins100g`, `fruitsVegLegumesPct`, `alcohol100g` (% vol), `transFat100g` | Valores por 100 g/ml                                                                                                                                                                                                                                                                                      |
| `nutriScore.grade`                                                                                                                                                                                                   | `a`–`e`, de OFF o calculado por la app                                                                                                                                                                                                                                                                    |
| `novaGroup`                                                                                                                                                                                                          | 1–4                                                                                                                                                                                                                                                                                                       |
| `allergens`, `traces`                                                                                                                                                                                                | Etiquetas OFF (`en:milk`…). `undefined` si no hay datos de ingredientes                                                                                                                                                                                                                                   |
| `additives`                                                                                                                                                                                                          | Etiquetas OFF más los números E y nombres (aspartamo, glutamato…) del texto de ingredientes                                                                                                                                                                                                               |
| `labels`, `categories`, `ingredientTags`                                                                                                                                                                             | Etiquetas OFF                                                                                                                                                                                                                                                                                             |
| `containsAlcohol`                                                                                                                                                                                                    | `alcohol100g > 0`, la categoría `en:alcoholic-beverages`, ingredientes alcohólicos o el texto ("vino", "cerveza"… salvo "sin alcohol")                                                                                                                                                                    |
| `containsCaffeine`                                                                                                                                                                                                   | Ingredientes `en:caffeine`, `en:natural-caffeine`, `en:caffeine-flavour`, `en:coffee`, `en:guarana`, `en:green-tea`, `en:black-tea`, `en:mate`; categorías `en:energy-drinks`, `en:coffees`, `en:caffeinated-colas`; o el texto ("cafeína", "café", "guaraná", "té verde", "té negro", "té rojo", "mate") |
| `containsHydrogenatedFat`                                                                                                                                                                                            | Ingredientes `*hydrogenated*` (excepto `non-`/`un-hydrogenated`), el texto "hidrogenad…" (excepto "no hidrogenado") o `transFat100g > 0`                                                                                                                                                                  |

Las banderas booleanas valen `undefined` (desconocido) cuando el producto no tiene ingredientes ni el nutriente correspondiente. El alcohol también se da por descartado en la categoría `en:non-alcoholic-beverages`.

### Datos deducidos (menos «Sin datos»)

Antes de evaluar, `src/domain/product/deductions.ts` completa lo que se deduce con certeza del propio producto (decisión D-26). Nunca sustituye un valor que el producto declara. Nada se supone por parecido entre productos.

| Caso                                             | Qué se deduce                                                                                                  |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Agua (categorías de agua de OFF, sin aromatizar) | Grasas, saturadas, trans, hidratos, azúcares y alcohol = 0. La sal **no**: hay aguas minerales con mucho sodio |
| Grasas = 0                                       | Saturadas = 0 y trans = 0                                                                                      |
| Hidratos de carbono = 0                          | Azúcares = 0                                                                                                   |
| Falta una parte pero se conoce el total          | Máximo: saturadas ≤ grasas, trans ≤ grasas, azúcares ≤ hidratos                                                |

**Cómo se usa el máximo.** Una comparación con un dato desconocido pero acotado se decide si todo el intervalo [0, máximo] queda a un lado del umbral. Si no, sigue siendo desconocida.

- Con 3 g de hidratos, «azúcares > 5» es falsa.
- Con 30 g, «azúcares > 22,5» sigue sin decidirse.

La evaluación devuelve:

- `boundedFields`: qué reglas se decidieron así;
- `deductions`: todos los valores deducidos y los máximos que decidieron algo.

El detalle del producto lo explica en «Datos deducidos».

Con las respuestas reales guardadas en `__fixtures__`, los resultados «Sin datos» pasan de 13 a 10 de 169 (13 productos × 13 condiciones). Los 10 que quedan son de una cerveza sin tabla nutricional ni ingredientes.

### Datos completados por el usuario

Cuando un producto sale «Sin datos», el usuario puede copiar del envase lo que falta (decisión D-27): azúcares, grasas saturadas y sal por 100 g o 100 ml, la lista de ingredientes, y los alérgenos y las trazas. El formulario solo pregunta lo que causa algún «Sin datos», más lo que el usuario ya hubiera guardado, para poder editarlo.

`applyCompletion` (`src/domain/product/completion.ts`) aplica esos datos al producto antes de construir los hechos. Por eso también cuentan para los datos deducidos y para las banderas que salen de la lista de ingredientes (alcohol, cafeína, grasas hidrogenadas y aditivos).

- **Solo rellenan lo que falta:** nunca sustituyen lo que declara el producto.
- **Son privados** (`users/{uid}/completions`): cambian las evaluaciones de ese usuario, nunca la caché compartida de productos.
- **Alérgenos y trazas exigen una respuesta explícita.** Una pregunta sin contestar sigue siendo desconocida y la regla da SIN_DATOS: si se tomara como «ninguno», un dato que falta se convertiría en un APTO falso para una alergia.

## 2. Origen de los umbrales

### Semáforo nutricional (FSA, Reino Unido)

_Guide to creating a front of pack (FoP) nutrition label for pre-packed products sold through retail outlets_ (Department of Health y Food Standards Agency, 2013, revisada en 2016).

Alimentos, por 100 g:

| Nutriente        | Bajo (verde) | Medio (ámbar)     | Alto (rojo) |
| ---------------- | ------------ | ----------------- | ----------- |
| Azúcares totales | ≤ 5 g        | > 5 g y ≤ 22,5 g  | > 22,5 g    |
| Grasas saturadas | ≤ 1,5 g      | > 1,5 g y ≤ 5 g   | > 5 g       |
| Sal              | ≤ 0,3 g      | > 0,3 g y ≤ 1,5 g | > 1,5 g     |
| Grasas           | ≤ 3 g        | > 3 g y ≤ 17,5 g  | > 17,5 g    |

En diabetes, colesterol e hipertensión, el nivel **alto** equivale a NO_RECOMENDADO y el **medio** a PRECAUCIÓN. En ansiedad crónica, los azúcares altos solo dan PRECAUCIÓN. Ninguna regla usa las grasas totales: están en la tabla porque las muestra el detalle de producto.

Bebidas, por 100 ml:

| Nutriente        | Bajo (verde) | Medio (ámbar)       | Alto (rojo) |
| ---------------- | ------------ | ------------------- | ----------- |
| Azúcares totales | ≤ 2,5 g      | > 2,5 g y ≤ 11,25 g | > 11,25 g   |
| Grasas saturadas | ≤ 0,75 g     | > 0,75 g y ≤ 2,5 g  | > 2,5 g     |
| Sal              | ≤ 0,3 g      | > 0,3 g y ≤ 0,75 g  | > 0,75 g    |
| Grasas           | ≤ 1,5 g      | > 1,5 g y ≤ 8,75 g  | > 8,75 g    |

**Las reglas usan siempre los umbrales de alimentos.** La tabla nutricional del detalle, en cambio, usa los de bebidas cuando el producto es una bebida (`src/domain/product/trafficLight.ts`). Por eso un refresco con 12 g de azúcares por 100 ml sale «Alto» en la tabla, pero PRECAUCIÓN, no NO_RECOMENDADO, para diabetes. Si las reglas deben usar los umbrales de bebidas queda para la revisión con un dietista-nutricionista (apartado 3).

### Otras fuentes

- **Alérgenos:** los 14 alérgenos de declaración obligatoria del Reglamento (UE) 1169/2011, anexo II. Se usan los identificadores canónicos de la taxonomía de OFF, verificados el 15-12-2026: `en:milk`, `en:eggs`, `en:fish`, `en:crustaceans`, `en:molluscs`, `en:nuts`, `en:peanuts`, `en:soybeans`, `en:lupin`, `en:sesame-seeds`, `en:celery`, `en:mustard` y `en:gluten`.
  - Los sulfitos (`en:sulphur-dioxide-and-sulphites`) no tienen condición asociada; quedan como ampliación posible.
- **Etiquetas de excepción:** `en:no-gluten` (sinónimos "sin gluten", "gluten-free", espiga barrada) y `en:no-lactose` ("sin lactosa"). Son los identificadores canónicos de OFF; `en:gluten-free` y `en:lactose-free` son solo sinónimos.
- **Aditivos:** `en:e621` (glutamato monosódico) y `en:e951` (aspartamo).
- **NOVA:** clasificación por grado de procesamiento de la Universidad de São Paulo, calculada por OFF. El grupo 4 corresponde a los ultraprocesados.
- **Nutri-Score:** algoritmo de 2023/2024 (ver `src/domain/nutriscore/` y DECISIONES D-04). Un grado D o E añade PRECAUCIÓN en diabetes, colesterol e hipertensión. La regla solo actúa si el grado existe: que falte el Nutri-Score no convierte la condición en SIN_DATOS.

## 3. Reglas semilla

Fichero: `src/domain/suitability/seed/rules.json`. Se cargan con `scripts/seed.ts`.

| Condición                                    | NO_RECOMENDADO                                                        | PRECAUCIÓN                                            |
| -------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------- |
| Diabetes                                     | azúcares > 22,5 g                                                     | azúcares > 5 g; Nutri-Score D/E                       |
| Colesterol                                   | saturadas > 5 g; grasas trans o aceites hidrogenados                  | saturadas > 1,5 g; Nutri-Score D/E                    |
| Hipertensión                                 | sal > 1,5 g                                                           | sal > 0,3 g; Nutri-Score D/E                          |
| Cefalea                                      | contiene alcohol                                                      | glutamato (`en:e621`), aspartamo (`en:e951`), cafeína |
| Ansiedad crónica                             | contiene alcohol                                                      | cafeína; azúcares > 22,5 g                            |
| Alergia a la leche                           | `allergens` incluye `en:milk`                                         | trazas de `en:milk`                                   |
| Alergia al huevo                             | `en:eggs`                                                             | trazas de `en:eggs`                                   |
| Alergia al marisco y al pescado              | `en:fish`, `en:crustaceans`, `en:molluscs`                            | trazas de alguno de ellos                             |
| Alergia a frutos secos, legumbres y cereales | `en:nuts`, `en:peanuts`, `en:soybeans`, `en:lupin`, `en:sesame-seeds` | trazas de alguno de ellos                             |
| Alergia a verduras y frutas                  | `en:celery`, `en:mustard`                                             | trazas de alguno de ellos                             |
| Gluten                                       | `en:gluten`, salvo la etiqueta `en:no-gluten`                         | trazas de `en:gluten`                                 |
| Lactosa                                      | `en:milk`, salvo la etiqueta `en:no-lactose`                          | trazas de `en:milk`                                   |
| General (todas)                              | —                                                                     | NOVA 4, solo si se conoce el grupo NOVA               |

Cada regla enlaza con una recomendación de su condición (`recommendations.json`, de 2 a 4 por condición).

**Pendiente de revisar con un dietista-nutricionista:**

- Ninguna regla de diabetes tiene en cuenta el alcohol, así que una cerveza baja en azúcares sale APTO para diabetes (decisión D-27).
- Las reglas usan los umbrales de alimentos también en las bebidas (apartado 2).

Los tests (`seed.test.ts`) comprueban:

- el esquema de los tres ficheros;
- la integridad referencial (cada regla con su condición y su recomendación);
- que los campos usados por las reglas existen;
- que **cada regla se dispara** con su caso de prueba;
- que un producto completo y limpio es APTO para todo;
- que un producto sin datos da SIN_DATOS para todas las condiciones;
- las excepciones sin gluten y sin lactosa.

## 4. Añadir una enfermedad sin publicar versión

1. Crear el documento `conditions/{id}` con `name`, `type` (`disease`, `allergy` o `intolerance`), `description`, `order` y `active: true`. Aparecerá en la pantalla Patologías.
2. Crear sus documentos en `rules`, con el formato de arriba, y en `recommendations`.
3. La app recarga el catálogo (caché de 24 horas). Las reglas nuevas solo pueden usar los **hechos** de la tabla del apartado 1; un hecho nuevo sí requiere una versión de la app.

**Alertas alimentarias.** Las reglas de una alergia o intolerancia sobre `allergens` o `traces` también deciden qué alertas de AESAN recibe quien la marque (`allergensOfConditions`, decisión D-33). Una alergia nueva en el catálogo recibe sus alertas sin publicar una versión de la app.

La forma recomendada es añadirlas a los JSON semilla y ejecutar `npm run seed`: así quedan versionadas y probadas.
