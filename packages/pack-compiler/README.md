# @garage-twin/pack-compiler

Compilador y validador determinista de Vehicle Packs v0.1 y v0.2 de GarageTwin. Es lógica pura en TypeScript sin dependencias externas: no usa red, reloj ni aleatoriedad, y solo los módulos frontera `src/node-input.ts` (lectura de disco) y `src/cli.ts` (CLI y escritura de artefactos) importan módulos `node:*`. Todas las pruebas y el fixture usan datos sintéticos del namespace `example.*`; ningún dato de vehículos reales vive en este paquete.

## Responsabilidades

- Parsear el subconjunto YAML v0.1/v0.2 con parser propio (`src/yaml.ts`), con errores de línea y archivo.
- Validar la estructura contra el JSON Schema v0.1 o v0.2 (`src/schema-v01.ts`, `src/schema-v02.ts`, `src/json-schema.ts`) y después la semántica (`src/semantics.ts`). La versión del contrato se deduce de la etiqueta `schema` de `pack.yaml`: `garage-twin/vehicle-pack@0.2` selecciona v0.2; cualquier otra etiqueta mantiene v0.1.
- Construir un bundle canónico (`pack.bundle.json`) con entidades ordenadas por `id` y `pack_hash` SHA-256 calculado sobre la serialización canónica sin el propio `pack_hash`.
- Producir artefactos deterministas: `pack.bundle.json`, `pack.hash`, `assets.manifest.json`, `search.index.json` y `compile.report.json`.
- Extraer de `README.md` el aviso persistente (primer bloque de cita `>` antes del primer encabezado `##`). Si no existe, el bundle lo declara `declared: false` y el informe del motor no inventa ninguno.

## Módulos

| Módulo | Función |
|---|---|
| `src/yaml.ts` | Parser YAML del subconjunto v0.1 y `YamlDocument.lineOf(path)`. |
| `src/schema-v01.ts` | JSON Schema v0.1 embebido como dato (sin anotaciones de documentación ajenas al contrato). |
| `src/schema-v02.ts` | JSON Schema v0.2 embebido como dato: etiquetas `@0.2`, efecto `{ state, value }` y acción `lower_vehicle` (ADR-0012). |
| `src/json-schema.ts` | Validador genérico del subconjunto de JSON Schema usado (`$ref`, `oneOf`, `pattern`, `if/then`, etc.). |
| `src/validate.ts` | `loadPack(adapter)`, detección del contrato v0.1/v0.2, mapeo estructural a códigos `E-*`, `findVinLikeTokens`, `scanBundlePrivacy`. |
| `src/semantics.ts` | Reglas semánticas: fuentes, specs, estados, catálogo, procedimientos, bindings visuales, licencias. |
| `src/notice.ts` | `extractPersistentNotice(markdown)` y `emptyNotice()`. |
| `src/units.ts` | Registro de unidades v0.1 y conversión exacta con racionales BigInt. |
| `src/canonical.ts` | `canonicalize`, `canonicalJson`, `canonicalPrettyJson` (claves ordenadas; forma bonita a 2 espacios con salto final). |
| `src/sha256.ts` | SHA-256 puro sobre bytes y texto. |
| `src/build.ts` | `buildBundle`, `buildReport`, `buildAssetsManifest`, `buildArtifacts`. |
| `src/compiler.ts` | `compilePack(adapter, options?)` y `compilePackFromFiles(files, options?)`. |
| `src/memory-input.ts` | `createMemoryAdapter(files)` (adaptador en memoria, puro). |
| `src/node-input.ts` | `createNodeAdapter(rootDir)` (única frontera de lectura de disco). |
| `src/cli.ts` | CLI `node packages/pack-compiler/src/cli.ts <pack-dir> [--out <dir>] [--json] [--3d]`. |
| `src/index.ts` | API pública (reexporta la lógica pura; no exporta `node-input` ni `cli`). |

## API

- `compilePack(adapter: PackInputAdapter, options?: { visual3dActive?: boolean }): CompileResult`.
- `compilePackFromFiles(files: Record<string, string | Uint8Array>, options?): CompileResult`.
- `createMemoryAdapter(files)` y `createNodeAdapter(rootDir)` (este último se importa de `src/node-input.ts`).
- `parseYaml(source, file?): YamlDocument`; `YamlError` expone `line` y `file`.
- `extractPersistentNotice(markdown)`; utilidades: `parseSpecRef`, `containsToken`, `evaluateConditions`, `missingCriticalProfileFields`, `SUPPORT_POINTS_NAMESPACE`, `canonicalJson`, `canonicalPrettyJson`, `sha256Hex`, `sha256HexFromBytes`, `utf8Encode` y el registro de unidades.
- `CompileResult`: `{ ok, bundle, issues, files, report }`. `issues` es la lista de `ValidationIssue` (`severity: error | warning`, `code`, `file`, `path`, `message`, `hint?`, `line?`). Si hay cualquier error, `ok` es `false`, `bundle` es `null` y `files` queda vacío (no se escriben artefactos).

## Subconjunto YAML soportado

- Mapas y secuencias en bloque, incluida secuencia en la raíz y elementos compactos `- clave: valor`.
- Escalares simples (texto, entero, decimal, booleano, `null`, `~`), comillas dobles con escapes (`\n`, `\t`, `\"`, `\\`, `\uXXXX`) y comillas simples con `''`.
- Listas en línea `[a, b]` y mapas en línea `{}` / `{a: b}`.
- Escalares plegados (`>`, `>-`, `>+`) y literales (`|`, `|-`, `|+`); el plegado sigue YAML 1.2 §8.1.3 (las líneas en blanco y las transiciones a un bloque más indentado conservan sus saltos).
- Comentarios de línea completa y en línea (` # ...`), BOM inicial, CRLF y marcadores `---` / `...`.
- Claves duplicadas en el mismo mapa (bloque o flujo) son error.
- Limitaciones deliberadas: sin anclas, alias, etiquetas, claves de fusión, documentos múltiples ni escalares simples multilínea; el tabulador solo se admite en líneas en blanco. Ante la duda, `YamlError` accionable con línea y archivo; nunca se adivina.

## Validación y códigos

Códigos de issue: `E-REF`, `E-DUP`, `E-SPEC-UNVERIFIED`, `E-SPEC-COND`, `E-UNIT`, `E-SAFETY-GATE`, `E-SOURCE`, `E-VISUAL-2D`, `E-VISUAL-3D`, `E-LICENSE`, `E-STATE-UNDECLARED`, `E-STATE-TYPE`, `E-MANIFEST`, `E-PRIVACY` y `E-SCHEMA`.

- Los fallos estructurales del JSON Schema se mapean a códigos de dominio cuando la ruta lo permite: `/unit` a `E-UNIT`, cualquier ruta bajo `states` o `/effects` de un procedimiento a `E-STATE-TYPE`, `parameters/support_points` y `rule` de checks a `E-SAFETY-GATE`, `schematic_2d` o `visual_bindings` a `E-VISUAL-2D`, `model_3d` a `E-VISUAL-3D`, `private_vin_ref` a `E-PRIVACY` y el resto a `E-SCHEMA`. Un YAML inválido se reporta como `E-SCHEMA` con línea. Un documento raíz (`vehicle.yaml`, `sources.yaml`, `states.yaml`) cuya etiqueta `schema` no coincide con la del manifiesto emite `E-SCHEMA` en `#/schema`.
- Los documentos esperados del pack son `pack.yaml`, `vehicle.yaml`, `sources.yaml`, `states.yaml` (opcional), `assets/licenses.yaml` (opcional, obligatorio si hay assets existentes referenciados) y entidades en `specs/`, `parts/`, `tools/`, `consumables/`, `procedures/` y `diagnostics/` (con envoltorio `{specs: [...]}` o entidad única).
- Privacidad: cualquier token alfanumérico de 17 caracteres con forma de VIN (`[A-HJ-NPR-Z0-9]`) en un archivo de texto del pack o en el bundle es `E-PRIVACY`; `private_vin_ref` solo admite `null` o `local:<id>`.

Reglas semánticas destacadas (errores; se indican los casos que degradan a aviso):

- **Fuentes y specs**: referencias existentes (`E-REF`); `status: verified` exige `source_refs` no vacío, fuente `located`, `applies_to_unit: true`, campos editoriales y `accessed` (`E-SOURCE`); IDs duplicados (`E-DUP`).
- **Specs**: unidad del registro v0.1, valor numérico con unidad numérica, tolerancia explícita coherente (misma dimensión, `min <= max`) (`E-UNIT`); aplicabilidad a la unidad de referencia del pack: aviso `E-SPEC-COND` a nivel de pack, y error si la usa un procedimiento ejecutable; perfil de referencia incompleto: un aviso `E-UNIT` por campo y error `E-UNIT` en usos ejecutables.
- **Estados**: declarados y booleanos en v0.1; `vehicle.supported_on_jack_stands` debe ser `boolean`, `initial: false`, `protected: true` (`E-STATE-TYPE`); estados referenciados por pasos deben existir (`E-STATE-UNDECLARED`).
- **Catálogo**: IDs únicos, piezas padre existentes y sin ciclos, `spec_refs` existentes, bindings visuales 2D obligatorios (SVG existente y `node_id` presente en el SVG; `E-VISUAL-2D`).
- **Procedimientos**: coherencia con `pack.yaml` en título, `status`, `risk` y `synthetic` (`E-MANIFEST`); ejecutable exige `status: validated`; pasos con ID único; referencias existentes a herramientas, piezas, consumibles, `target` y `tool` (`E-REF`); checks coherentes con estados booleanos y herramientas declaradas.
- **Puertas de seguridad (`E-SAFETY-GATE`)**: `parameters.support_points` solo admite `@spec(lift.support_points.<...>)` (namespace reservado); los pasos `torque`, `fill` y `drain` no admiten valores literales críticos (deben usar `@spec(id)` verificada); un paso `measure` exige check `measurement`; `safety_gate: true` exige al menos un check `safety_gate` o `tool_required`; un efecto sobre estado protegido exige `support_points` del namespace, check `tool_required` de herramienta con `safety_equipment: true` y precondiciones no vacías (en v0.1 exige además procedimiento `validated` y `executable: true`; en v0.2 se valida con la misma completitud también en `draft`/no ejecutable, y `validated`+`executable: true` se reserva a la ejecución en `sim-core` y a la promoción); los pasos `drain` bajo el vehículo exigen la precondición `vehicle.supported_on_jack_stands`; riesgo alto exige herramientas, EPI, checks `safety_gate` y `final_checks`.
- **Contrato v0.2 (ADR-0012)**: los cuatro documentos raíz declaran `@0.2`; `steps[].effects` admite cadena (asigna `true`) u objeto `{ state, value }` booleano con exactamente esas claves (propiedades extra ⇒ `E-STATE-TYPE`; estado duplicado en el mismo paso ⇒ `E-DUP`). El compilador valida la activación y la desactivación del estado protegido con todos los requisitos de seguridad también cuando el procedimiento está en `draft` o no es ejecutable (corrección P1-01, opción A); `validated` + `executable: true` se exige en la ejecución en `sim-core` (`start_session` rechaza el bundle `draft`/no ejecutable y las guardas de activación/desactivación lo exigen) y en la promoción. La desactivación exige `action_type: lower_vehicle`, `parameters.support_points` del namespace reservado y coincidente con el de la activación vigente, check `tool_required` de herramienta con `safety_equipment: true`, precondiciones que incluyan el propio estado protegido y que el estado esté activo (y la activación que el estado esté inactivo) (`E-SAFETY-GATE`). Modelo de fases: mientras el estado protegido está activo todos los pasos exigen su precondición y prohíben gates `== false`; con el estado inactivo se prohíben su precondición y los gates `== true`; tras la primera bajada/retirada y hasta una nueva activación, todos los pasos exigen un gate negativo efectivo (`safety_gate` con `== false` o check `state` con `equals: false`); `start_engine` exige siempre ese gate negativo sobre `vehicle.supported_on_jack_stands` y prohíbe su precondición o un gate positivo. No se exige desactivar al final del procedimiento, pero `start_engine` resulta imposible mientras el estado protegido siga activo.
- **Usos de specs en pasos y checks**: si el procedimiento es ejecutable, una spec no verificada, no aplicable o usada en medición sin `tolerance` explícita es error (`E-SPEC-UNVERIFIED` / `E-SPEC-COND` / `E-UNIT`); en procedimientos no ejecutables es aviso.
- **3D opcional**: un binding `model_3d` declarado con el módulo 3D inactivo emite aviso `E-VISUAL-3D` y se ignora; con `--3d` o `visual_3d_optional: false`, el asset `.glb` debe existir y contener textualmente `node_id` y `clip` (error `E-VISUAL-3D` si falta).
- **Licencias**: todo asset existente referenciado necesita entrada en `assets/licenses.yaml` con `origin`, `author` y `license` (`E-LICENSE`); si la entrada declara `sha256`, debe coincidir con el archivo.

## Bundle y artefactos

- El bundle contiene: `schema_version` (`0.1` o `0.2` según el contrato del pack; los packs v0.1 actuales conservan su bundle y su `pack_hash` sin cambios), `id`, `version`, `status`, `manifest`, `vehicle`, `unit_profile`, `sources_accessed`, `sources`, `specs`, `states`, `parts`, `tools`, `consumables`, `procedures`, `diagnostics`, `persistent_notice` y `pack_hash`.
- `pack_hash = sha256(canonicalJson(bundle sin pack_hash))`. Las colecciones se ordenan por `id` antes de serializar.
- `files` devuelve siempre las cinco claves: `pack.bundle.json` y `assets.manifest.json`, `search.index.json` y `compile.report.json` (JSON canónico bonito con salto final), y `pack.hash` (`<hash>\n`). Dos ejecuciones con la misma entrada producen exactamente los mismos bytes.
- `assets.manifest.json`: para cada asset referenciado, `exists`, `bytes`, `sha256` y licencia registrada (`license`, `author`, `origin` o `registered: false`).
- `search.index.json`: entradas `spec`, `procedure`, `step`, `diagnostic` y `source` en orden estable.
- `compile.report.json`: `schema_version` del contrato, `ok`, identidad y estado del pack, `pack_hash`, `visual3d_active`, listas `errors` y `warnings`, y `counts`. `assets.manifest.json` y `search.index.json` mantienen `schema_version: "0.1"`.

## CLI

```
node packages/pack-compiler/src/cli.ts <pack-dir> [--out <dir>] [--json] [--3d]
```

- `--out <dir>`: si no hay errores, escribe los cinco artefactos en `dir`. El directorio de salida no puede estar dentro del pack (código 2); la guardia resuelve rutas reales (ancestro existente más cercano) y en Windows compara sin distinguir mayúsculas/minúsculas.
- `--json`: imprime solo el informe de compilación en JSON canónico.
- `--3d`: activa la validación estricta del módulo 3D (el aviso `E-VISUAL-3D` pasa a error).
- La salida legible muestra en la cabecera el contrato detectado: `GarageTwin · pack-compiler (contrato v0.1)` o `(contrato v0.2)`; `--help` indica `(contratos v0.1/v0.2)`. La cabecera es solo texto de consola: no cambia `--json`, los artefactos ni el `pack_hash` (corrección P3-03).
- Códigos de salida: `0` sin errores; `1` errores de validación (no se escriben artefactos); `2` uso incorrecto o error de E/S.

## Pruebas

- `npm run test:compiler` o `node --test --test-reporter=spec "packages/pack-compiler/test/*.test.ts"`.
- El fixture `test/fixtures/example-pack` es un pack sintético completo (procedimiento ejecutable de 7 pasos, diagnóstico, asset SVG con licencia, aviso persistente en `README.md`).
- El fixture `test/fixtures/example-pack-v02` es la variante v0.2 del mismo pack sintético (9 pasos con `lower_vehicle` y `start_engine`, efectos con valor y gate «vehículo en el suelo»); `test/v02.test.ts` cubre el contrato v0.2, sus bloqueos de seguridad (también en `draft`), la compilación limpia de un procedimiento `draft` con efectos protegidos y fases, el rechazo de sesión del bundle `draft` en `sim-core` y un replay extremo a extremo.
- `test/repair-mutations.test.ts`: mutaciones de los fixtures sintéticos (`example-pack` y su procedimiento): spec inexistente (`E-REF`), spec degradada a `unverified` (`E-SPEC-UNVERIFIED`), efecto sobre estado inexistente (`E-STATE-UNDECLARED`), paso sin precondición de soporte o sin check `tool_required` de EPI (`E-SAFETY-GATE`), y dos limitaciones declaradas del compilador (paso sin `tool` y valor nominal fuera de su propia tolerancia) cuyo fail-closed queda cubierto por el motor (`tool_mismatch` y `out_of_tolerance`).
- Las pruebas de los packs reales del workspace y la comprobación de neutralidad viven en `tests/` en la raíz del monorepo.

## Límites conocidos

- Sin dependencias externas ni instalación de paquetes; no se ejecuta `tsc` (Node 26 usa type stripping), por lo que no hay comprobación estática de tipos en este entorno.
- El parser YAML cubre solo el subconjunto usado por los packs v0.1/v0.2; un documento fuera de ese subconjunto falla con error accionable.
- La validación 3D es textual sobre el `.glb` (`node_id` y `clip` presentes como cadenas); no renderiza ni interpreta geometría.
- El compilador no descarga fuentes ni valida el contenido de manuales: solo la coherencia del pack y sus referencias.
