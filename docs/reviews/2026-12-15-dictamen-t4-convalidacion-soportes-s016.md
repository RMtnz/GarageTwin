# Dictamen QA T4 · Convalidación por el usuario de los puntos de apoyo con soportes de gato (S-016 / XF8S) para el pack BRZ 2020

- **Fecha:** 2026-12-15
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente. No ha editado el entregable; este informe es el único artefacto escrito en el workspace. Las pruebas de compilación se hicieron en una copia temporal fuera del workspace (`%TEMP%\gt_t4_verify_brz_v1`), no entregable.
- **Alcance:** dictamen T4 solicitado en la ADR-0010 (y en la ADR-0009 §5/§6, enmendadas solo para `lift.support_points.*`): (1) verificación independiente de XF8S y de sus ilustraciones locales; (2) admisibilidad de la convalidación del usuario; (3) representación correcta en el pack v0.1; (4) efecto en G0-BRZ-05 y en G0-BRZ; (5) residuales R-1/R-2/R-3 de la auditoría anterior; (6) estado, hashes e higiene.
- **Workspace:** `C:/Users/usuario/.minimax/sessions/mvs_cbf270f6666246579be86eabc3e614a5/workspace`
- **Entradas principales:** [ADR-0010](../adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md) (SHA-256 `0240bb16b351622e643a5c394c31fa54d1db4fd9f1c3f1ee8710ac2f3dd5dc11`), [ADR-0009](../adr/ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md) con nota de actualización (SHA-256 `c7c8cd53a2e58fdc532ca1b0239e348bdac9f6040c38ae0459d9336344f728de`), [AGENTS.md](../../AGENTS.md) (SHA-256 `ff2dceb67badb37990717262eb39dbd107ee0e54449f5bbeeef8dbafb425c743`), [ADR-0008](../adr/ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) §3, [informe QA de evidencia nueva](2026-12-15-auditoria-brz-evidencia-tapon-935-1188.md) (`a8b09cd6dc22…`), pack `vehicle-packs/subaru-brz-zc6-2020/`.
- **Estado del pack en esta pasada:** `draft`, procedimiento `executable: false`; 6 fuentes; 23 specs (11 `verified`, 7 `unverified`, 5 `quarantine`); 0 estados; no existe `states.yaml`; `pack_hash 4582b79fbc08dd9e0aac0a9acef9b9bf21ab093804db4b9e4eb3829653505a68`.
- **Método:** lectura directa del HTML `RM100000000XF8S.html` y de las cuatro ilustraciones locales (solo lectura, sin copiarlas); SHA-256 propio; lectura de ADR, esquema, `semantics.ts`, `util.ts`, `engine.ts` y pruebas; `npm run validate:packs`, `npm test` y CLI del compilador; prueba de la representación propuesta en copia temporal con casos positivo y negativos; comprobación de BOM/EOL y de enlaces de fuentes.
- **Límites:** no se ha reextraído S-011 ni S-012 en esta pasada (el entorno no tiene librería PDF instalada y no se instala nada); la ausencia de puntos de apoyo en S-011 y el conflicto de S-012 pp. 453/462 se toman de la auditoría QA previa, ya verificada directamente contra esos PDF, y del texto registrado en el pack. No se ha abierto `readme.html` ni XFN4 en esta pasada; la clasificación no oficial de la app se toma de ADR-0009 y de la auditoría previa. No se ha probado una sesión real de `sim-core` sobre el pack BRZ porque no hay procedimiento estructurado; el comportamiento del motor se ha comprobado por código y por las pruebas existentes. No se ha verificado la aplicabilidad física real de los puntos de un 86 MY 2017 a un BRZ 2020: es una decisión de riesgo del propietario, no una equivalencia técnica acreditada. No es asesoría legal.

## Veredicto ejecutivo

| Cuestión | Veredicto | Resumen |
|---|---|---|
| 1. Evidencia local de XF8S e ilustraciones | **PASS** | HTML y cuatro PNG locales verificados; hashes coinciden con los declarados; texto §3(a)–(h), §4(a)–(f), §5(a)–(e) y leyendas de `D105260E01` confirmados. La descripción de Mavis es sustancialmente exacta. |
| 1 bis. Suficiencia de la localización | **PASS con condiciones** | La localización «RM100000000XF8S §3 y §4, ilustración D105260E01 (complementarias)» más descripción propia verificable basta para la regla 1 **si** la spec incluye doc ID, secciones, figuras y hashes, describe las cuatro posiciones y excluye §3(e), los círculos «JACK POSITION» y las posiciones A de §5/`D105261E01`. «XF8S, ilustración» a secas no basta. |
| 2. Admisibilidad de la convalidación | **PASS con condiciones** | Admisible como decisión acotada del propietario para uso interno/local, con fuente no oficial y aplicabilidad limitada a esta única spec; no es equivalencia técnica ni autorización para el resto de S-016, D-17…D-23, GT86 o uso externo. |
| 3. Representación en el pack v0.1 | **PASS con condiciones** | Recomendación: alta de fuente de alcance acotado **S-017** (extracto XF8S convalidado, `applies_to_unit: true`), S-016 sigue `applies_to_unit: false`; D-16 pasa a spec `lift.support_points.jack_stand_locations_s016` `verified`; `states.yaml` con `vehicle.supported_on_jack_stands`; D-17…D-23 no cambian. Verificado en copia temporal: 0 errores, 0 avisos. |
| 4. Efecto en G0-BRZ | **PARTIAL** | G0-BRZ-05 **aún no se cumple** (pack sin implementar). Tras T3 y re-auditoría de QA, G0-BRZ-05 podrá darse por cumplido; G0-BRZ sigue **PARTIAL** por 06, 07, 09, 03 y 10. Un futuro PASS de G0-BRZ no equivale a `validated` ni a `executable: true`. |
| 5. Residuales R-1/R-2/R-3 | **PASS** | R-1, R-2 y R-3 de la auditoría anterior verificados como corregidos y **cerrados**. Queda un P3 nuevo de sincronización documental de ADR-0010/T4 (tarea T5 de Mavis). |
| 6. Estado, hashes e higiene | **PASS** | `validate:packs`: BRZ 0/0 (`4582b79fbc08…`), GT86 0/1 aviso `E-UNIT` (`5908cc343d68…`); `npm test` 103/103. Hashes de ADR-0010/ADR-0009/AGENTS verificados; BOM/EOL correctos. |
| **Dictamen global T4** | **PASS condicionado (favorable)** | Favorable a la convalidación acotada y a la representación propuesta, con las condiciones C1–C14 de §2.2 y los cambios exactos de §3.2. **No es un PASS de G0-BRZ.** |
| **G0-BRZ** | **PARTIAL · puerta abierta** | 05 pendiente de implementación y re-auditoría; 06, 07 y 09 abiertos; 03 parcial; 10 no puede cumplirse sin PASS de G0-BRZ. |

**Naturaleza de las conclusiones.** Son **hechos verificados** en esta pasada: el contenido de XF8S y de sus figuras, los hashes, el comportamiento del compilador y los resultados de `validate:packs`/`npm test`. Son **valoraciones/decisiones de QA**: que la localización descrita basta para una spec interna y que la convalidación del propietario es admisible con las condiciones fijadas. Quedan **pendientes**: la implementación de T3, la sincronización documental de T5, la re-auditoría de G0-BRZ, la obtención de una fuente oficial Subaru aplicable y cualquier uso externo o comercial (que exige aclarar licencias y derechos de autor).

**Hallazgos:** no hay P0 ni P1 abiertos. Hay dos P2 **preventivos** (condiciones de implementación, no defectos actuales del pack) y dos P3. Detalle en §7.

## 1. Verificación independiente de XF8S y de las ilustraciones (cuestión 1)

### 1.1 Archivos locales y hashes (solo lectura)

Ruta base de la app aportada por el usuario: `C:/Users/usuario/Documents/DATASET GT86/t3Portal-GT86.app/t3Portal-GT86.app/Contents/Resources/app.nw/t3Portal/document/rm/RM2760U/`. Los archivos existen, se abrieron en solo lectura y no se copiaron al workspace, al pack ni a este informe (comprobado con búsqueda de nombres en el workspace: 0 resultados).

| Archivo | Bytes | SHA-256 completo | Prefijo declarado en ADR-0010 | Coincide |
|---|---:|---|---|---|
| `xhtml/RM100000000XF8S.html` | 10.781 | `59b18ba3a0a00b00992cf16bf1aa4ac4ef9b846a12e0662f1adb9a5445f04a43` | no declarado en ADR-0010 | — |
| `images/D103831E01.png` | 20.367 | `711f5b7501de6315dfcc155b795b5ab61e9ddcf2651524cd2bea9912ef67ed51` | `711f5b7501de` | sí |
| `images/D105260E01.png` | 41.829 | `092691304170146eb9a48824fa9897d4f25c996c22dd5513aadbe01257c00009` | `092691304170` | sí |
| `images/D105083E02.png` | 60.462 | `6d8219863d9e804a0d0a383d1f9a18ad40c501747fb63b7a8494b4f2ec8b8ece` | `6d8219863d9e` | sí |
| `images/D105261E01.png` | 31.691 | `45eeed77d4f031511afc5039229c17bf6fab99e2bdc3959a7d74b8272af90814` | `45eeed77d4f0` | sí |

### 1.2 Texto de XF8S — CONFIRMADO

El HTML `RM100000000XF8S.html` declara: «INTRODUCTION: REPAIR INSTRUCTION: VEHICLE LIFT AND SUPPORT LOCATIONS; 2017 MY 86 [06/2016 - ]», `Doc ID: RM100000000XF8S`, `Last Modified: 10-05-2016`, `Model Year Start: 2017`, `Model: 86`, `Prod Date Range: [06/2016 - ]`. Referencia exactamente cuatro figuras propias (más dos imágenes de pie de página): `D103831E01.png` tras §3(b), `D105260E01.png` al final de §3, `D105083E02.png` al final de §4 y `D105261E01.png` al final de §5.

- **§3 «NOTICE FOR USING JACK AND SAFETY STANDS»:** (a) trabajar sobre superficie nivelada y usar calzos en todo momento; (b) «Use safety stands with rubber attachments as shown in the illustration» (`Text in Illustration *1 Rubber Attachment`, fig. `D103831E01`); (c) colocar el gato y los soportes exactamente bajo las localizaciones especificadas del vehículo; (d) no trabajar ni dejar el vehículo sostenido solo por el gato; (e) «When jacking up the vehicle, first release the parking brake and move the shift lever to N»; (f)–(h) reglas de calzado según se eleve todo el vehículo, solo el eje delantero o solo el trasero, y al bajarlo.
- **§4 «NOTICE FOR USING A SWING ARM TYPE LIFT»:** (a) seguir el manual del elevador; (b) brazos con accesorios de goma; (c) centrar el centro de gravedad en el elevador; (d) evitar que los brazos o almohadillas toquen molduras inferiores; (e) bloquear los brazos si hay bloqueo; (f) elevar hasta separar los neumáticos del suelo, parar y sacudir el vehículo para comprobar la estabilidad. La figura `D105083E02` muestra cuatro brazos en las mismas cuatro posiciones de apoyo.
- **§5 «NOTICE FOR USING PLATE TYPE LIFT»:** bloques de goma sobre las placas, centrar el vehículo y ajustar los accesorios a las posiciones «A» de la ilustración `D105261E01` (con dimensiones del accesorio en la propia figura), comprobar estabilidad y no dañar molduras. **Estas posiciones A no forman parte de las cuatro posiciones convalidadas por ADR-0010.**

### 1.3 Ilustraciones — CONFIRMADO con una precisión menor

| Figura | Contenido observado | Descripción de Mavis en ADR-0010 | Valoración |
|---|---|---|---|
| `D105260E01.png` | Vista inferior/esquemática del vehículo. Leyenda: círculo rayado = `JACK POSITION` (dos, sobre la línea central, uno delantero y otro trasero); cuadrado blanco = `SUPPORT POSITION` (cuatro: dos delanteros y dos traseros, uno a cada lado en los laterales de los bajos), con subleyenda `- Safety stand` y `- Swing arm type lift`; círculo mitad negro = `VEHICLE CENTER OF GRAVITY (Unloaded Condition)`. Dos recuadros ampliados muestran el apoyo del soporte. | Coincide: vista inferior, 2 círculos rayados delantero/trasero centrales, 4 cuadrados delanteros/traseros en laterales de los bajos, leyendas y centro de gravedad. | **Exacta** en lo relevante. Es la figura principal de la spec. |
| `D103831E01.png` | Vista lateral del vehículo con dos soportes de gato bajo los bajos (delantero y trasero) y recuadro ampliado del soporte con el accesorio de goma señalado como `*1` (`Rubber Attachment`). | «vista lateral con soportes de gato (con accesorios de goma) y gato». | **Sustancialmente exacta**; no se aprecia con claridad un gato independiente en la figura. No incluir «gato» como dato de esta figura en la spec (P3 F-T4-03). |
| `D105083E02.png` | Vista inferior con elevador de brazos oscilantes: cuatro brazos en las cuatro posiciones de apoyo, detalle ampliado de `Rubber Attachment`, `Center of lift`, distancia `L` al centro de gravedad y símbolo de centro de gravedad. | Coincide: cuatro brazos en las mismas cuatro posiciones, `Rubber Attachment`, `Center of lift` y centro de gravedad. | **Exacta**. |
| `D105261E01.png` | Vista lateral con elevador de plataforma y bloques en posiciones «A»; recuadros con «A» y «Attachment»; dimensiones del accesorio (100 mm × 200 mm; 65 mm / 70 mm; 3,94 in × 7,87 in; 3,35 in / 2,76 in). | «elevador de plataforma con bloques de goma y posiciones A (dimensiones del accesorio en la propia ilustración)». | **Exacta**; pertenece a §5 y no está incluida en la convalidación. |

### 1.4 ¿Basta la localización propuesta para una spec? — PASS con condiciones

La regla 1 de AGENTS exige `source_id`, edición/mercado/año y localización para todo dato crítico. La localización «S-016 · RM100000000XF8S §3 (y §4), ilustración D105260E01 (complementarias D103831E01, D105083E02, D105261E01)» **más la descripción en palabras propias** satisface la regla 1 para una spec interna del pack, sin copiar la imagen, **si y solo si** la spec:

1. identifica el documento (`RM100000000XF8S`, `Doc ID RM100000000XF8S`, `Last Modified 10-05-2016`) y las secciones §3 y §4;
2. identifica `D105260E01` como figura principal y cita las complementarias con sus hashes (prefijo de 12 hex o completo), indicando que `D105261E01` es solo contexto de §5 no convalidado;
3. describe en palabras propias las **cuatro posiciones**: dos delanteras y dos traseras, una a cada lado en los laterales de los bajos, representadas por cuadrados «SUPPORT POSITION» asociados a «Safety stand» y «Swing arm type lift»;
4. advierte que los dos círculos rayados «JACK POSITION» son puntos de gato, no de soporte, y que está prohibido trabajar o dejar el vehículo sostenido solo por el gato;
5. exige soportes con accesorios de goma (`*1 Rubber Attachment` en `D103831E01`; `Rubber Attachment` en `D105083E02`) y no cita nombres de piezas ni coordenadas que no consten en la fuente;
6. excluye expresamente §3(e) y no incluye las posiciones «A» de §5/`D105261E01`.

**Por qué no es suficiente «XF8S, ilustración» a secas:** es solo un puntero a una figura no leída ni descrita; no localiza posiciones concretas. **Por qué la descripción propia no sustituye a la figura para trabajo real:** el texto de XF8S no da coordenadas ni nombres de pieza; la geometría exacta solo está en la figura local (o en una futura fuente oficial). Por eso la spec es válida para el pack interno no ejecutable, pero no debe usarse como guía de taller real sin confirmar en fuente oficial Subaru aplicable; el aviso persistente y la reserva deben reflejarlo.

**Veredicto cuestión 1: PASS** para la evidencia local y **PASS con condiciones** para la suficiencia de la localización descrita.

## 2. Admisibilidad de la convalidación del usuario (cuestión 2)

### 2.1 Marco normativo aplicable

- **Regla 1 (ningún dato crítico sin fuente):** se cumple con fuente S-016/S-017, edición 86 MY 2017 EE. UU., localización por doc ID/sección/figura/hash y descripción propia. La aplicabilidad al BRZ 2020 no se deduce de una equivalencia técnica: se sustenta en la decisión expresa del propietario registrada en ADR-0010 (`ADR-0010:3,26-33`), que debe quedar visible en `conditions.reservation` y en la fuente.
- **Regla 2 (fail-closed):** no se asume ni interpola nada: el motor sigue exigiendo spec `verified` y aplicable, procedimiento `validated`/`executable: true`, herramienta con `safety_equipment`, `support_points` del namespace y precondiciones satisfechas (`engine.ts:991-1003,1249-1285`). El pack sigue `draft` y el procedimiento `executable: false`.
- **Regla 6 (derechos de autor y licencias):** la excepción de la app aportada por el usuario sigue siendo no oficial; AGENTS la remite expresamente a ADR-0009 y ADR-0010 (`AGENTS.md:26`). La convalidación no es licencia de Toyota, no autoriza redistribución ni publicación y no elimina el riesgo de derechos de autor derivado de un rip de TIS que su propio readme declara «without permission».
- **Regla 8 (verificación independiente):** este dictamen T4 es la valoración independiente exigida por ADR-0009 §6 y ADR-0010 §4. La promoción a `verified` solo procede después de este dictamen favorable y con las condiciones fijadas; el pack no se autopromociona.
- **Regla 9 (ADR para cambios de contrato):** ADR-0010 modifica ADR-0009 §5/§6 solo para `lift.support_points.*` y no cambia el esquema v0.1 (`AGENTS.md:29`; `ADR-0009:5`; `ADR-0010:3,36`). La prohibición de ADR-0009 §5/§6 sigue vigente para todo lo demás.
- **ADR-0009 §5/§6 vs ADR-0010:** ADR-0009 prohibía promover S-016 a `verified` y usarla en pasos ejecutables; ADR-0010 lo enmienda únicamente para la spec de las cuatro posiciones de soporte de XF8S y las reglas compatibles de §3/§4. Fuera de ese perímetro, la prohibición de ADR-0009 continúa: D-17, D-18, D-19, D-20, D-23, D-21, D-22, XFN4, pack GT86, etiqueta «oficial», uso externo y redistribución.

### 2.2 Condiciones obligatorias de la convalidación (C1–C14)

| Id | Condición |
|---|---|
| C1 | **Solo posiciones y reglas compatibles:** se convalidan las cuatro posiciones de soporte de `D105260E01` y las reglas de §3(a)–(d), (f)–(h) y §4(a)–(f) compatibles con ellas. Nada más. |
| C2 | **§3(e) excluida:** no se convalida soltar el freno de estacionamiento ni mover la palanca a N; contradice S-012 p. 453 (freno de estacionamiento y P/R antes de elevar) y p. 462 (no arrancar con el vehículo sostenido por el gato). Las precondiciones de elevación son las de S-012. |
| C3 | **Posiciones A de §5/`D105261E01` fuera:** el elevador de plataforma no forma parte de la convalidación; si se cita `D105261E01`, debe marcarse como contexto no convalidado. |
| C4 | **Fuente no oficial:** S-016/S-017 siguen clasificadas como fuente aportada por el usuario derivada de documentación de servicio de Toyota, **no oficial** (`user_provided_adaptation`), nunca «Toyota oficial». |
| C5 | **Uso interno/local y sin redistribución:** prohibida publicación, redistribución o comercialización; la declaración del usuario es una declaración registrada, no verificada de forma independiente, y no es licencia ni autorización de Toyota. |
| C6 | **Sin copiar texto ni ilustraciones:** la localización se hace por doc ID, sección, figura, hash y descripción en palabras propias; no se copian las PNG ni texto extenso de la app al workspace, al pack, a `docs/` ni a artefactos. |
| C7 | **Aplicabilidad limitada a una única spec y a la unidad de referencia:** solo `lift.support_points.jack_stand_locations_s016` para BRZ 2020 EE. UU. 6AT/FA20; `conditions.year: "2020"`, `market: "Estados Unidos"`, `transmission: "6AT"`, `engine: "FA20"`, `applies_to_unit: true`, con nota y reserva que expliquen que los tokens de unidad son los de la unidad de referencia y no los de la edición de la fuente (86 MY 2017 EE. UU., transmisión no especificada). |
| C8 | **Reserva explícita:** la spec debe citar la convalidación del usuario (frase «se convalidan», 2026-12-15 ~17:50), ADR-0010 y el dictamen T4, y declarar que no hay equivalencia técnica verificada ni fuente oficial aplicable. |
| C9 | **Sin equivalencia general BRZ↔GT86:** el pack `toyota-gt86-zn6` no se toca; su G0 sigue PARTIAL. |
| C10 | **Nada más se eleva:** D-17 sigue en `quarantine`; D-18, D-19, D-20 y D-23 siguen en `quarantine`; D-21 y D-22 siguen `unverified`; D-01…D-15 y las 11 specs de aceite no cambian. |
| C11 | **Pack y procedimiento no ejecutables:** `pack.status: draft`, `maint.oil_and_filter` en `draft` y `executable: false`; no se inicia sesión de simulación/examen ni se usa como guía de taller real. |
| C12 | **Estado protegido declarado:** `states.yaml` declara `vehicle.supported_on_jack_stands` como `boolean`, `initial: false`, `protected: true`, con `source_refs` a la fuente acotada; ningún otro estado se añade sin necesidad. |
| C13 | **Sustitución por fuente oficial:** si el usuario obtiene documentación oficial Subaru aplicable con puntos de apoyo, S-017 y la convalidación se sustituyen o revisan y S-016/S-017 pasan a `deprecated` conservando el rastro; si hay conflicto con la fuente oficial, la spec pasa a `quarantine`. |
| C14 | **Sin uso externo:** cualquier distribución, publicación, comercialización o uso fuera del pack interno exige aclarar licencias y derechos de autor y un dictamen aparte. |

**Veredicto cuestión 2: PASS con condiciones.** La convalidación del propietario es admisible como base de aplicabilidad interna de esta única spec, con las condiciones C1–C14. No es admisible extenderla a todo S-016 ni presentarla como verificación técnica independiente u oficial.

## 3. Representación correcta en el pack v0.1 (cuestión 3)

### 3.1 Restricciones reales del compilador y del esquema

| Comprobación | Código | Efecto real |
|---|---|---|
| Spec `verified` con fuente `status != located` o `applies_to_unit !== true` | `semantics.ts:224-255` | **Error `E-SOURCE`** en `sources.yaml` (`applies_to_unit` debe ser exactamente `true`; `false`, `"partial"`, `"pending"` o `null` no respaldan una spec `verified`, aunque el esquema admita `"partial"` para fuentes). |
| Spec `verified` cuyas `conditions` no coinciden con el perfil de unidad | `util.ts:74-110`; `semantics.ts:258-267,551-574` | **Aviso `E-SPEC-COND`** a nivel de pack; **error** si un procedimiento ejecutable usa la spec. Exige `conditions.applies_to_unit === true` y tokens `2020`, `Estados Unidos`, `6AT`, `FA20` (el perfil está en `vehicle.yaml:79-86`). |
| Spec referenciada no `verified` | `semantics.ts:550-561` | Aviso en procedimiento no ejecutable; **error `E-SPEC-UNVERIFIED`** en ejecutable; bloqueo en sesión. |
| `parameters.support_points` fuera del namespace o ausente con efecto protegido | `semantics.ts:721-730,777-799`; `engine.ts:991-1003,1249-1275` | **Error `E-SAFETY-GATE`**; bloqueo en sesión. |
| Estado usado sin declarar / declaración inválida | `semantics.ts:271-312`; esquema `domainState` | **`E-STATE-UNDECLARED` / `E-STATE-TYPE`**. `states.yaml` se carga por nombre (`validate.ts:346-352`) y se incluye en el bundle y en `pack_hash` (`build.ts:50-78`). |
| Declaración de `vehicle.supported_on_jack_stands` | esquema `1756-1823`; `semantics.ts:288-295` | Debe ser exactamente `type: boolean`, `initial: false`, `protected: true`; el esquema exige `pack_ref` y al menos un estado. |

**Consecuencia:** mientras la spec sea `verified`, **alguna** fuente de `source_refs` debe tener `applies_to_unit: true`. Poner `true` en S-016 completo (que incluye XF8S y XFN4) haría pasar `E-SOURCE`, pero declararía aplicable al BRZ 2020 también XFN4, cuyos valores siguen en `quarantine`/`unverified` y contradicen S-011/S-012. Por eso se recomienda separar un registro de alcance acotado **S-017** derivado de S-016. El esquema v0.1 lo admite sin cambios: `sourceId` acepta `S-017`, `Source` exige los campos ya conocidos y `applies_to_unit: true` se refiere al alcance acotado de S-017, no a todo S-016.

### 3.2 Cambios exactos recomendados para el Archivista (T3)

#### (a) `sources.yaml` — S-016 se conserva no aplicable; alta de S-017 acotado

- **S-016:** mantener `applies_to_unit: false`, `status: located`, título/edición/mercado 86 MY 2017 EE. UU., clasificación no oficial y demás campos. Actualizar `notes` y la política (líneas 32–61) para añadir: «Excepción ADR-0010/T4: las cuatro posiciones de apoyo con soportes de gato de XF8S (`D105260E01`) y reglas compatibles §3/§4 están convalidadas por el usuario para la spec `lift.support_points.jack_stand_locations_s016` y se registran en el registro de alcance acotado S-017; el resto de S-016 (XFN4, D-17…D-23) sigue no aplicable». Mantener la advertencia de §3(e) y de las posiciones A de §5.
- **S-017 (nuevo, al final de `sources`):** registro de alcance acotado derivado de S-016, con esta forma (texto ajustable en estilo, campos y garantías obligatorias):

```yaml
  - id: S-017
    type: service_manual
    title: "Extracto XF8S de S-016 (RM100000000XF8S, Vehicle Lift and Support Locations) — 4 posiciones de apoyo con soportes de gato convalidadas por el usuario para la unidad BRZ 2020 (ADR-0010); copia local no oficial en t3Portal-GT86.app"
    publisher: "Obra original: Toyota (Repair Manual RM2760U, 86 MY 2017, EE. UU.; portal TIS/t3Portal). Copia local: app t3Portal-GT86.app (rip no autorizado de TIS, aportado por el usuario; no es publicación oficial de Toyota ni está autorizada por Toyota)"
    edition: "86 MY 2017 · Model Year Start: 2017 · Model: 86 · Prod Date Range: [06/2016 - ] · documento RM100000000XF8S (Last Modified: 10-05-2016) · inglés · EE. UU."
    market: "Estados Unidos (86 MY 2017; no es el BRZ 2020 EE. UU.; aplicabilidad a la unidad BRZ 2020 solo por convalidación del usuario, ADR-0010)"
    language: en
    url: "Local: app t3Portal-GT86.app (copia local no oficial aportada por el usuario; sin URL pública; no se copia al workspace)"
    locator: "C:/Users/usuario/Documents/DATASET GT86/t3Portal-GT86.app/t3Portal-GT86.app/Contents/Resources/app.nw/t3Portal/document/rm/RM2760U/xhtml/RM100000000XF8S.html y figuras D103831E01.png, D105260E01.png, D105083E02.png, D105261E01.png en .../RM2760U/images/ (solo lectura; no se copian)"
    accessed: "2026-12-15"
    review_level: metadata_and_snippets
    full_text_reviewed: false
    status: located
    applies_to_unit: true
    notes: >-
      Registro de alcance acotado, derivado de S-016 (misma app no oficial,
      ADR-0009), creado al amparo de ADR-0010 y del dictamen QA T4 para que
      E-SOURCE no falsee la aplicabilidad del resto de S-016 (XFN4 y demás
      candidatos D-17…D-23). applies_to_unit: true significa exclusivamente
      que las cuatro posiciones de apoyo con soportes de gato mostradas en la
      ilustración D105260E01 de RM100000000XF8S §3/§4 y las reglas
      compatibles §3(a)-(d), (f)-(h) y §4 están convalidadas por el usuario
      (2026-12-15, ADR-0010) como aplicables a la unidad de referencia BRZ
      2020 EE. UU. 6AT/FA20; no declara equivalencia técnica general ni
      aplicabilidad de XFN4 ni de D-17…D-23. Sigue siendo fuente NO oficial
      aportada por el usuario (user_provided_adaptation; rip de TIS sin
      permiso según su readme); uso interno/local, sin redistribución ni copia
      de texto o ilustraciones; sin licencia ni autorización de Toyota.
      Localización: RM100000000XF8S §3 y §4, ilustración D105260E01
      (SHA-256 092691304170146eb9a48824fa9897d4f25c996c22dd5513aadbe01257c00009;
      complementarias D103831E01 711f5b7501de…, D105083E02 6d8219863d9e…;
      D105261E01 45eeed77d4f0… es §5, posiciones A, solo contexto no
      convalidado). §3(e) excluida por contradecir S-012 p. 453/462.
      Sustituir por fuente oficial Subaru aplicable cuando exista.
```

No se recomienda la alternativa de poner `applies_to_unit: true` en S-016 completo: aunque compilaría, falsearía la aplicabilidad de XFN4 y de D-17…D-23, que siguen sin convalidar. Tampoco se recomienda `"partial"`: `semantics.ts:241-243` lo rechaza con `E-SOURCE` en una spec `verified`.

#### (b) `vehicle.yaml` — D-16 se promueve a spec `verified` (mismo id) y el resto no se toca

Sustituir el bloque actual de D-16 (`vehicle.yaml:648-678`) por esta spec; el id se mantiene porque ya pertenece al namespace reservado y ADR-0010 lo cita. Actualizar también los comentarios de cabecera (`vehicle.yaml:3-9,122-130,644-647`) y la entrada de `pending` de soportes (`vehicle.yaml:904,907-908`).

```yaml
  - id: lift.support_points.jack_stand_locations_s016
    label: "Puntos de apoyo con soportes de gato: 4 posiciones convalidadas por el usuario para BRZ 2020 (XF8S, fuente no oficial)"
    value: "Cuatro posiciones de apoyo con soportes de gato (dos delanteras y dos traseras), una a cada lado en los laterales de los bajos del vehículo, según la vista inferior esquemática de XF8S, ilustración D105260E01: la leyenda «SUPPORT POSITION» identifica cuatro cuadrados (dos por lateral, uno delantero y uno trasero) y los asocia a «Safety stand» y «Swing arm type lift»; los dos círculos rayados «JACK POSITION» son puntos de gato, no de soporte, y no deben usarse como único apoyo. Usar soportes con accesorios de goma (D103831E01 *1 «Rubber Attachment»; D105083E02 «Rubber Attachment»). No se copia la ilustración; la figura local D105260E01 (SHA-256 092691304170…) es la referencia geométrica. No forman parte de esta spec las posiciones «A» del elevador de plataforma de §5/D105261E01 ni la regla §3(e)."
    unit: "condición de seguridad"
    status: verified
    origin: "S-016/S-017 · RM100000000XF8S («VEHICLE LIFT AND SUPPORT LOCATIONS; 2017 MY 86 [06/2016 - ]», Doc ID RM100000000XF8S, Last Modified 10-05-2016), §3 «NOTICE FOR USING JACK AND SAFETY STANDS» (a)-(d), (f)-(h) y §4 «NOTICE FOR USING A SWING ARM TYPE LIFT» (a)-(f); ilustración D105260E01 (SHA-256 092691304170146eb9a48824fa9897d4f25c996c22dd5513aadbe01257c00009) con complementarias D103831E01 (711f5b7501de…), D105083E02 (6d8219863d9e…) y D105261E01 (45eeed77d4f0…; §5, posiciones A, solo contexto, no convalidadas); §3(e) excluida. Aplicabilidad al BRZ 2020 EE. UU. 6AT/FA20 por convalidación expresa del usuario (ADR-0010, 2026-12-15), fuente 86 MY 2017 EE. UU. no oficial; no es equivalencia técnica acreditada."
    conditions:
      year: "2020"
      market: "Estados Unidos"
      transmission: "6AT"
      engine: "FA20"
      applies_to_unit: true
      note: "Spec verified dentro de este pack de referencia por convalidación acotada del usuario (ADR-0010) y dictamen QA T4; la fuente XF8S es 86 MY 2017 EE. UU., copia local no oficial (S-016/S-017), y solo se convalidan las 4 posiciones de D105260E01 y las reglas compatibles de §3 y §4. No incluye §3(e) (soltar freno de estacionamiento y palanca en N), que contradice S-012 p. 453/462; para elevar rigen las precondiciones de S-012 (freno de estacionamiento, P/R, motor apagado, superficie dura y nivelada, calzos). No incluye las posiciones A de §5/D105261E01. No declara equivalencia técnica general BRZ↔GT86 ni aplica a otros candidatos de S-016. El procedimiento sigue draft y executable: false; no usar para trabajo real bajo el vehículo sin confirmar en fuente oficial Subaru aplicable."
      reservation: >-
        Reserva (2026-12-15, ADR-0010 + dictamen QA T4): aplicabilidad al BRZ
        2020 EE. UU. 6AT/FA20 sustentada exclusivamente en la convalidación
        expresa del propietario («En la documentación de Toyota GT86 2017 ya
        aparecen puntos de soporte de gato, se convalidan», 2026-12-15 ~17:50)
        registrada en ADR-0010; no es fuente oficial ni equivalencia técnica
        verificada. S-016/S-017 es copia local no oficial aportada por el
        usuario derivada de documentación de servicio de Toyota (rip de TIS no
        autorizado según su readme). Uso interno/local; prohibida
        redistribución, publicación o comercialización; sin copiar texto ni
        ilustraciones; sin licencia ni autorización de Toyota; declaración del
        usuario registrada, no verificada de forma independiente ni asesoría
        legal. Solo 4 posiciones de D105260E01 y reglas compatibles
        §3(a)-(d), (f)-(h) y §4; §3(e) excluida; posiciones A de §5 fuera;
        D-17…D-23 no convalidadas. Sustituir por fuente oficial Subaru
        aplicable cuando exista; la convalidación no autoriza uso externo ni
        convierte el pack en validated/executable.
    source_refs: [S-017]
```

**No cambiar** en `vehicle.yaml`: D-17 (`lift.jacking.preconditions_s016`, líneas 679–709) sigue en `quarantine`; D-18, D-19, D-20 y D-23 siguen en `quarantine` (líneas 710–740, 741–771, 772–802, 865–895); D-21 y D-22 siguen `unverified` (líneas 803–833, 834–864); D-01…D-15 no se tocan. No cambiar el estado ni los valores de las 11 specs de aceite. Las condiciones de D-17…D-23 conservan `applies_to_unit: false` y su nota de no aplicabilidad; no deben citar S-017.

#### (c) `states.yaml` (nuevo, obligatorio para el estado protegido)

```yaml
schema: garage-twin/states@0.1
pack_ref: pack.yaml
states:
  - id: vehicle.supported_on_jack_stands
    type: boolean
    initial: false
    protected: true
    description: "Estado protegido: el vehículo de referencia está apoyado sobre soportes de gato en las cuatro posiciones de lift.support_points.jack_stand_locations_s016 (convalidadas por el usuario, ADR-0010; fuente no oficial S-017). Solo puede activarse mediante un efecto declarado en un paso de un procedimiento validated y executable: true, con check tool_required de una herramienta con safety_equipment: true, parámetro support_points @spec(lift.support_points.jack_stand_locations_s016) y precondiciones satisfechas; nunca lo activa la UI, el mero uso del gato ni un dato sin verificar."
    source_refs: [S-017]
```

No se añaden otros estados mientras no exista el `Procedure` estructurado. `states.yaml` debe ser LF sin BOM y se incluirá en el bundle y en el nuevo `pack_hash`.

#### (d) Resto de archivos del pack y textos que deben cambiar (T3)

- `pack.yaml`: actualizar recuentos y textos de estado (7 fuentes; 23 specs: 12 `verified` / 6 `unverified` / 5 `quarantine`; 1 estado), `description` (líneas 24–80), `blocked_by` (101–124), `quality.source_policy` (127–129) y `open_blockers` (131–143): la spec de soportes ya está `verified` por convalidación interna, pero el procedimiento sigue bloqueado por 06/07/09 y por el resto de datos; sustituir «no existe spec verificada `lift.support_points.*`» / «D-16 unverified» / «S-016 no aplicable» por la redacción matizada (S-016 no aplicable salvo el extracto S-017 convalidado). Mantener `status: draft`, `executable: false`, `last_reviewed` y `last_review_report` sin cambios hasta la re-auditoría de QA.
- `README.md` del pack: actualizar las líneas 9–15, 21–23, 32–34, 40–44, 55–62, 106–122, 135–152 (y cualquier otra mención a D-16/S-016/XF8S) para reflejar S-017, la spec `verified` condicionada, `states.yaml` y G0-BRZ-05 pendiente de re-auditoría, sin borrar límites de §3(e), D-17…D-23, uso interno y derechos de autor.
- `procedures/cambio-aceite-y-filtro.md`: actualizar cabecera y §2–§3 (líneas 5–6, 8, 12, 16–21, 25, 29, 58–71, 75, 84, 88, 90 y siguientes): ya existe spec `verified` y estado declarado, pero el borrador Markdown no fija pasos, no es ejecutable y no debe usarse como guía de taller; la §3(e) sigue excluida y D-17…D-23 siguen sin convalidar. Mantener el bloqueo por precondiciones de arranque, unión condicional, procedimiento estructurado y 2D.
- `docs/` (Mavis, T5): actualizar `docs/fuentes.md` (fila S-016 y nueva S-017), `docs/03` (§12 y tabla ADR), `docs/00`, `docs/04`, `docs/07`, `docs/08`, `docs/schemas/README.md` (dejar de decir que `states.yaml` «aún no existe» cuando exista), README raíz y vista visual. No tocar el pack `toyota-gt86-zn6`.

### 3.3 Prueba en copia temporal y casos negativos

En `%TEMP%\gt_t4_verify_brz_v1` (copia del pack BRZ con S-017, la spec `verified` anterior y `states.yaml`; fuera del workspace) se ejecutó `node packages/pack-compiler/src/cli.ts <copia> --json`: **exit 0**, `ok: true`, `errors: []`, `warnings: []`, recuentos `sources: 7`, `specs: 23`, `states: 1`, `procedures: 0`; estados de specs en el bundle: **12 `verified` / 6 `unverified` / 5 `quarantine`**; `pack_hash` temporal `5f01c237bc1fa2ac9ad334376e8441a0bd2e5cc32da85ad4363420118c7bcf66`; fuentes del bundle: S-016 `false`, S-017 `true`; estado del bundle: `vehicle.supported_on_jack_stands: boolean/initial false/protected true`.

Casos negativos en copia temporal: (1) si la spec `verified` cita S-016 con `applies_to_unit: false`, la CLI sale con **error `E-SOURCE`** en `sources.yaml#/sources/5/applies_to_unit` («la fuente S-016 no tiene applies_to_unit: true; no puede respaldar una spec verified»); (2) si las condiciones de la spec no contienen `2020` o `6AT`, aparecen avisos **`E-SPEC-COND`** (y serían error si un procedimiento ejecutable usara la spec). La prueba temporal no ejecutó `npm test` contra la copia (la suite apunta al pack real del workspace), pero ningún test fija recuentos de fuentes/specs del pack BRZ; la validación completa corresponde tras T3.

**Veredicto cuestión 3: PASS con condiciones.** La representación S-017 + spec `verified` + `states.yaml` evita `E-SOURCE`, `E-SPEC-COND`, `E-SPEC-UNVERIFIED`, `E-SAFETY-GATE` y `E-STATE-*` en el pack actual (sin procedimientos estructurados) y no falsea S-016. Si el Archivista aplica los cambios, debe obtener 0 errores y 0 avisos en `validate:packs`.

## 4. Efecto en G0-BRZ (cuestión 4)

### 4.1 G0-BRZ-05

**Hoy (pack sin implementar): NO CUMPLE.** `D-16` es `unverified`, S-016 tiene `applies_to_unit: false`, no existe `states.yaml` y la ilustración no estaba integrada como localización de una spec verificada (`vehicle.yaml:648-678`; `sources.yaml:510-523`).

**Tras T3 y re-auditoría de QA: podrá darse por CUMPLIDO**, si se verifican los cinco extremos de ADR-0008 §3:

1. spec `lift.support_points.jack_stand_locations_s016` en `verified` y aplicable a la unidad de trabajo (condiciones 2020/Estados Unidos/6AT/FA20, `applies_to_unit: true`), con `source_refs: [S-017]` y S-017 `located` + `applies_to_unit: true`;
2. `vehicle.supported_on_jack_stands` declarado en `states.yaml` como `boolean`, `initial: false`, `protected: true`;
3. pack compilado sin `E-SOURCE`, `E-SPEC-UNVERIFIED`, `E-SPEC-COND`, `E-SAFETY-GATE` ni `E-STATE-*` (0 errores y 0 avisos en `validate:packs`);
4. prueba de que el motor no activa el estado sin la spec verificada: comportamiento fail-closed ya cubierto por `packages/sim-core/test/security.test.ts:154-241` (spec ausente/no verified/no aplicable bloquea sin efectos y estado `false`), `:496-554` (`support_points` fuera del namespace/ausente bloquea `E-SAFETY-GATE` y estado `false`), `:556-604` (sin EPI/precondiciones/`tool_required` bloquea `E-SAFETY-GATE` y estado `false`), `:606-623` (efecto sobre estado no declarado bloquea sin efectos) y por `packages/sim-core/src/engine.ts:991-1003,1249-1285` (el estado solo se asigna tras superar todas las comprobaciones). QA comprobará en la re-auditoría el bundle real y volverá a ejecutar la suite;
5. la fuente aplicable es distinta de S-011 (XF8S/S-017, por convalidación del usuario), con la reserva de que no es oficial ni equivalencia técnica acreditada. Esta es la condición que G0-BRZ-05 admite únicamente por la enmienda acotada de ADR-0010 y este dictamen T4.

### 4.2 Resto de criterios y efecto global

| Criterio | Estado tras implementar T3 (previsión) | Qué falta |
|---|---|---|
| G0-BRZ-05 | **Cumplible** en re-auditoría | Implementación T3 y verificación QA de los 5 extremos anteriores. |
| G0-BRZ-06 | **No cumple · abierto** | Precondiciones de arranque/comprobación de fugas con página; unión condicional modelada; dictamen de D-14/D-15 (LU-2); `Procedure`/`Step` estructurado. |
| G0-BRZ-07 | **No cumple · abierto** | `procedures/*.yaml`, `states.yaml` completo para el procedimiento, `visual_bindings.schematic_2d` para cada paso/objetivo, asset SVG original con licencia/origen/hash. |
| G0-BRZ-09 | **No cumple · abierto** | Resolución humana de `quarantine` (D-17, D-18, D-19, D-20, D-23) y dictamen de D-15; coherencia de textos tras T3. |
| G0-BRZ-03 | **Parcial** | Las specs críticas de aceite siguen `verified` condicionadas, pero la comprobación «ningún paso/parámetro/precondición depende de datos no verificados» solo puede cerrarse sobre el procedimiento estructurado, que no existe. |
| G0-BRZ-10 | **No cumple** | Requiere PASS de G0-BRZ; este T4 no lo es. |
| 01, 02, 04, 08 | Sin cambio respecto de la auditoría previa | 01/04 cumplen; 02 cumple con reservas; 08 fase (b) cumplida y fase (c) pendiente. |

**Veredicto cuestión 4: PARTIAL.** Tras implementar T3 y verificar, G0-BRZ-05 podrá reevaluarse a cumplido, pero **G0-BRZ sigue PARTIAL** por 06, 07, 09, 03 y 10. Un futuro PASS de G0-BRZ no equivale a `pack.status: validated` ni a procedimiento `executable: true`: esas transiciones requieren veredicto separado del Verificador conforme a ADR-0002/ADR-0003 y ADR-0008 §3. El pack debe seguir `draft` y el procedimiento `executable: false`.

## 5. Residuales R-1, R-2 y R-3 (cuestión 5)

| Residual previo | Comprobación realizada | Estado |
|---|---|---|
| R-1 (P3): notas de S-012/S-013/S-015 aún «pendientes de dictamen» para identidad | `sources.yaml:369-371` (S-012), `:412-414` (S-013), `:506-508` (S-015): dicen «Dictamen QA G0-BRZ-02 emitido con reservas registradas (2026-12-15: identidad/mercado); pendiente de dictamen solo para la promoción de sus propias specs». El pack actual conserva 6 fuentes, 23 specs (11/7/5) y `pack_hash 4582b79fbc08…`; el README y el procedimiento recogen el mismo matiz. | **CERRADO** |
| R-2 (P3): nota de S-016 «a dictamen QA» | `sources.yaml:595-597`: «resueltas en lo que respecta a su no aplicabilidad y estado por el dictamen QA T3 de 2026-12-15; conflictos conservados en quarantine para resolución humana». | **CERRADO** |
| R-3 (P3): hashes superados, afirmación «sin paso de vaciado» y avisos obsoletos | Verificado en `docs/03-arquitectura.md:201` (`pack_hash 4582b79fbc08…`, pp. 935/1188), `docs/00-resumen-ejecutivo.md:46,48`, `README.md:64` (103/103; `4582b79fbc08…`), `docs/04-hoja-de-ruta.md:53-55` (hashes de los 5 archivos del pack coincidentes con los calculados; `ebe52d954855` de `viewer-2d`), `docs/08-backlog-mvp.md:3`, `docs/fuentes.md:11,15,64`, `packages/viewer-2d/README.md:73,234` (literal nuevo «Modelo de trabajo inicial…») y `visual/garage-twin-plan.html:887,1001` (estado actualizado, `4582b79fbc08…`, sin «pendiente de QA»). | **CERRADO** |

**Nuevo P3 de sincronización (F-T4-04):** ADR-0010 y este T4 aún no se citan en `docs/03-arquitectura.md` (§12 y tabla de ADR, líneas 314–352, donde la tabla termina en ADR-0009), `README.md` raíz (línea 5: «ADR-0001…ADR-0009»; línea 74), `docs/00-resumen-ejecutivo.md:45`, `docs/04-hoja-de-ruta.md:48,56`, `docs/08-backlog-mvp.md:3`, `docs/fuentes.md:20`, `docs/07-calidad-seguridad-legal.md:89` (solo menciona ADR-0009) ni `visual/garage-twin-plan.html:510,1001,1061`. Es la tarea T5 de Mavis, pendiente de T4; no bloquea este dictamen pero debe cerrarse antes de declarar sincronizado el estado documental. R-4 (rutas locales con nombre de usuario) sigue siendo informativo y amparado por el uso interno.

**Veredicto cuestión 5: PASS** (R-1, R-2 y R-3 cerrados; queda el P3 de sincronización de ADR-0010/T4 y el seguimiento de T3/T5).

## 6. Comprobaciones de estado, hashes e higiene (cuestión 6)

### 6.1 Comandos ejecutados

- **`npm run validate:packs`:** exit 0. BRZ: «VÁLIDO · errores=0 · avisos=0 · modo 2D»; `fuentes=6 · specs=23 · estados=0 · piezas=0 · herramientas=0 · consumibles=0 · procedimientos=0 · pasos=0 · diagnósticos=0 · assets=0`; `pack_hash 4582b79fbc08dd9e0aac0a9acef9b9bf21ab093804db4b9e4eb3829653505a68`. GT86: «VÁLIDO · errores=0 · avisos=1 · modo 2D»; aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`; `fuentes=13 · specs=17`; `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`.
- **`npm test`:** exit 0; **103 tests, 103 pass, 0 fail, 0 cancelled, 0 skipped** (`~2,47 s`). Incluye los tests reales del aviso persistente BRZ y la neutralidad del núcleo.
- **CLI del compilador:** `node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --json` (implícito en `validate:packs`) y prueba en copia temporal descrita en §3.3.
- **Inspección local XF8S:** lectura de `RM100000000XF8S.html` y de las cuatro PNG; hashes propios de §1.1; búsqueda en el workspace de nombres de figuras: 0 archivos copiados.

### 6.2 Hashes SHA-256 propios

| Archivo | SHA-256 (12 hex o completo) | Observación |
|---|---|---|
| `docs/adr/ADR-0010-...md` | `0240bb16b351622e643a5c394c31fa54d1db4fd9f1c3f1ee8710ac2f3dd5dc11` | Coincide con el prefijo `0240bb16b351` declarado. |
| `docs/adr/ADR-0009-...md` | `c7c8cd53a2e58fdc532ca1b0239e348bdac9f6040c38ae0459d9336344f728de` | Cambia respecto del hash anterior por la nota de actualización ADR-0010. |
| `AGENTS.md` | `ff2dceb67badb37990717262eb39dbd107ee0e54449f5bbeeef8dbafb425c743` | Incluye ADR-0010 en reglas 6 y 9. |
| `docs/adr/ADR-0008-...md` | `dd8ce26ee501a2b90429cab9dddc8efae235dd3e385adcf2681ce32662b49088` | Sin cambios. |
| Pack BRZ `pack.yaml` | `2fed915658aca3f73dcb00dae7add5829b846fc6745e267fcd67abcb54dfdbf7` | Coincide con `docs/04:53`. |
| Pack BRZ `vehicle.yaml` | `95061e5fbb773cc4014980a96c03e1a9e5bc3da70e005abe6b6bed46b4ebc3a7` | Coincide con `docs/04:53`. |
| Pack BRZ `sources.yaml` | `1b7f3da2aa42cc458f24e8cad09589d2ee9acdc3728808ae26fe05cd203d4421` | Coincide con `docs/04:53`. |
| Pack BRZ `README.md` | `bad8abdf470aac15c67ffc09079d913c5378ec1b7f9605819d965cf85d761818` | Coincide con `docs/04:53`. |
| Pack BRZ `procedures/cambio-aceite-y-filtro.md` | `e5afbf2670579eb78f2ea73be21473c469785888ff69f72361425a6cadb5c04d` | Coincide con `docs/04:53`. |
| GT86 5 archivos | `d231afb92e9b` / `dc817ea1c755` / `4e0f504a3987` / `19f858cb3513` / `c3ef0c3d0a9e` | Intactos (mismos prefijos que la auditoría previa). |
| `docs/03-arquitectura.md` | `25489cba3753e62a0eaf82db794294dc795049ddd4fd28dc8dbbad0ce89ee006` | Sin ADR-0010 todavía (P3 T5). |
| `README.md` raíz | `4b5aba51f7c714d52a755f638acde6b4cfddda2b85b16061c216aa809fd034e6` | Sin ADR-0010 todavía (P3 T5). |
| `packages/viewer-2d/README.md` | `ebe52d954855a28d6a4eeaaeb45402deb6995eaa1c698d62e2ef1a5f2ed063d3` | Literal nuevo del aviso. |
| `visual/garage-twin-plan.html` | `c5b9b1469b2103d0129ce8e6d5618a7d5a4eade0f09bb527fac1f0de49545e10` | Estado actualizado; sin ADR-0010 (P3 T5). |

### 6.3 Higiene (BOM/EOL)

Todos los archivos nuevos o editados en esta ronda tienen UTF-8 sin BOM y EOL homogéneo; se preservaron los CRLF preexistentes de los documentos que ya los usaban:

| Archivo | BOM | EOL |
|---|---|---|
| `AGENTS.md`, `ADR-0008`, `ADR-0009`, `ADR-0010`, `docs/03`, `docs/fuentes`, `packages/viewer-2d/README.md` | no | LF |
| `docs/00`, `docs/04`, `docs/08`, `README.md` raíz, `visual/garage-twin-plan.html` | no | CRLF |
| 5 archivos del pack BRZ (`pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md`, procedimiento) | no | LF |

El informe que nos ocupa se escribe en LF, UTF-8 sin BOM; su SHA-256 se calcula al cerrar y se comunica en la entrega.

### 6.4 Avisos de seguridad y derechos de autor

- **XF8S §3(e) vs S-012:** XF8S pide soltar el freno de estacionamiento y poner la palanca en N al elevar con gato; S-012 p. 453 exige freno de estacionamiento y P/R con el motor apagado antes de elevar, y p. 462 prohíbe arrancar con el vehículo sostenido por el gato. La exclusión de §3(e) es obligatoria y debe permanecer visible en la spec, la reserva y la documentación. Para elevar rigen las precondiciones de S-012.
- **Nunca gato solo:** XF8S §3(d) prohíbe trabajar o dejar el vehículo sostenido solo por el gato; los dos puntos «JACK POSITION» de `D105260E01` no son puntos de soporte. La spec debe distinguir ambos símbolos y exigir soportes con accesorios de goma.
- **Uso interno y derechos de autor:** la app `t3Portal-GT86.app` es una copia no oficial; su readme declara un rip de TIS «without permission». La convalidación del usuario no es licencia ni autorización de Toyota; no se copian texto ni ilustraciones; no hay redistribución, publicación ni comercialización. Antes de cualquier uso externo se requiere aclarar licencias y derechos de autor y un dictamen aparte.
- **No usar como guía de taller real:** aunque la spec pase a `verified` internamente, el pack sigue `draft`, el procedimiento `executable: false` y la aplicabilidad física 2017→2020 no está acreditada por fuente oficial; la descripción textual no sustituye a la figura ni a la confirmación en documentación oficial Subaru aplicable.

## 7. Hallazgos

**P0:** ninguno. **P1:** ninguno. **P2 abiertos en el pack actual:** ninguno.

### F-T4-01 · P2 preventivo · Poner `applies_to_unit: true` en S-016 completo falsearía la aplicabilidad de XFN4

- **Condición que lo dispara:** implementar la promoción de D-16 cambiando `sources.yaml:523` de S-016 a `applies_to_unit: true` y citando S-016 desde la spec `verified`.
- **Impacto observado/esperado:** `E-SOURCE` desaparece, pero el campo declara aplicable al BRZ 2020 toda la fuente S-016, incluida XFN4 (42 N·m, SST 09228-22020, SL/SM/SN, 6,3 L en seco, secuencia) y precondiciones D-17, que siguen en `quarantine`/`unverified` y contradicen S-011/S-012. Se falsea la fuente y se rompe la coherencia con `vehicle.yaml:679-895`.
- **Evidencia reproducible:** `semantics.ts:241-243`; `sources.yaml:510-523`; `vehicle.yaml:679-895`; prueba negativa de §3.3 (`E-SOURCE` si la spec cita S-016 `false`).
- **Corrección exigida:** crear S-017 acotado (§3.2a) y citar S-017 desde la spec; S-016 permanece `false`.

### F-T4-02 · P2 preventivo · No incluir en la spec las posiciones A de §5/`D105261E01` ni §3(e)

- **Condición que lo dispara:** copiar la localización «(complementarias … `D105261E01`)» de ADR-0010:27 dentro del valor verificado sin marcar que `D105261E01` pertenece a §5 (elevador de plataforma, posiciones «A») y no está convalidado; o incluir la regla §3(e).
- **Impacto observado/esperado:** la spec `verified` podría inducir a usar posiciones o reglas no convalidadas, con riesgo de apoyo incorrecto o de freno/palanca incorrectos en un vehículo real.
- **Evidencia reproducible:** XF8S §5 y `D105261E01.png` (posiciones A); XF8S §3(e); ADR-0010:26-29; S-012 p. 453/462 (conflicto registrado).
- **Corrección exigida:** la spec solo describe las cuatro posiciones de `D105260E01` y reglas §3(a)-(d),(f)-(h)/§4; si cita `D105261E01`, la marca como «§5, posiciones A, solo contexto, no convalidadas»; excluye §3(e) en valor/nota/reserva.

### F-T4-03 · P3 · ADR-0010 describe `D103831E01` como «y gato»

- **Condición que lo dispara:** leer ADR-0010:17 («vista lateral con soportes de gato (con accesorios de goma) y gato») y comparar con la imagen local `D103831E01.png`.
- **Impacto observado:** la imagen muestra la vista lateral con dos soportes de gato y el detalle ampliado del accesorio de goma `*1`; no se distingue con claridad un gato independiente. Es una imprecisión descriptiva menor que no afecta a las cuatro posiciones ni a la convalidación.
- **Evidencia reproducible:** `D103831E01.png` (`711f5b7501de…`); ADR-0010:17.
- **Corrección sugerida:** al redactar la spec, no atribuir a `D103831E01` un gato; describirla como vista lateral de soportes con el detalle `*1` del accesorio de goma. ADR-0010 puede corregirse en la sincronización T5.

### F-T4-04 · P3 · Documentación de estado aún sin ADR-0010/T4

- **Condición que lo dispara:** buscar «ADR-0010» en el workspace antes de T5.
- **Impacto observado:** solo aparece en `AGENTS.md`, ADR-0009 y ADR-0010; `docs/03` (§12 y tabla ADR), `README.md` raíz, `docs/00`, `docs/04`, `docs/08`, `docs/fuentes.md`, `docs/07` y la vista visual no lo citan, y `docs/schemas/README.md` sigue describiendo `states.yaml` como futuro. Un lector puede creer que la convalidación no existe o que no está dictaminada. Sin impacto de seguridad ni de compilación.
- **Evidencia reproducible:** `docs/03-arquitectura.md:314-352`; `README.md:5,74`; `docs/00-resumen-ejecutivo.md:45`; `docs/04-hoja-de-ruta.md:48,56`; `docs/08-backlog-mvp.md:3`; `docs/fuentes.md:20`; `docs/07-calidad-seguridad-legal.md:89`; `docs/schemas/README.md:26,185`; `visual/garage-twin-plan.html:510,1001,1061`.
- **Corrección exigida:** tarea T5 de Mavis tras T3, incluyendo el nuevo `pack_hash`, recuento de fuentes/specs/estados y el vínculo a este informe.

### Residuales cerrados

R-1, R-2 y R-3 de la auditoría anterior: **cerrados** (§5). R-4: informativo, sin cambio.

## 8. Qué queda sin verificar y qué se necesita para verificarlo

| Extremo no verificado en esta pasada | Qué se necesita |
|---|---|
| Aplicabilidad física real de las cuatro posiciones de un 86 MY 2017 EE. UU. a un BRZ 2020 EE. UU. 6AT/FA20 | Documentación oficial Subaru aplicable (servicio/boletín) que documente los puntos de apoyo del BRZ 2020; la convalidación del usuario es una decisión de riesgo interna, no una verificación técnica. |
| Reextracción directa de S-011 y S-012 | Disponer de una librería PDF en el entorno o abrir los PDF localmente; en esta pasada se tomó la evidencia ya verificada por QA el 2026-12-15 (0 apariciones de soportes en S-011; S-012 pp. 453/462). |
| `readme.html` de la app y XFN4 | Lectura directa en solo lectura si se desea reverificar la declaración «without permission» o los valores XFN4; no se copian. |
| Prueba de sesión real de `sim-core` con el pack BRZ | No hay procedimiento estructurado `procedures/*.yaml`; se requiere T3/Arquitecto y G0-BRZ-06/07. El fail-closed del motor se verificó por código y pruebas con fixture. |
| `npm test` contra la copia temporal modificada | La suite apunta a los packs reales del workspace; se ejecutará tras implementar T3 en el pack real. |
| Licencias y derechos de autor | Aclaración del usuario y asesoría legal antes de cualquier uso externo; no es objeto de este dictamen. |
| UI/checklist exportable y visualización 2D/3D | No existen todavía (fase (c)); objeto de G0-BRZ-07/08 y fases posteriores. |

## 9. Responsables y siguientes pasos

| Responsable | Acción |
|---|---|
| **Archivista de Vehicle Packs** (`gt86-archivist`) | T3: implementar §3.2 en el pack BRZ (S-017, spec `lift.support_points.jack_stand_locations_s016` `verified`, `states.yaml`, actualización de S-016/política/pack.yaml/README/procedimiento/pending comentados); no cambiar D-17…D-23, D-12…D-15, 11 specs de aceite, GT86, `draft` ni `executable: false`; ejecutar `npm run validate:packs` y `npm test`; comunicar nuevo `pack_hash` y recuentos. |
| **Mavis** | Registrar este dictamen T4 en ADR-0010 (tabla de implementación: T2 hecho, T3 pendiente) y, tras T3, ejecutar T5: sincronizar docs/00, 03, 04, 07, 08, `docs/fuentes.md`, `docs/schemas/README.md`, README raíz y vista visual con ADR-0010, S-017, T4, T3 y el nuevo estado; no declarar G0-BRZ cerrado. |
| **Verificador de Seguridad y Calidad** (`qa-safety-verifier`) | Tras T3: re-auditar el pack implementado (T4 de seguimiento), comprobar S-017/S-016, spec, estados, ausencia de imágenes copiadas, coherencia textual y aviso persistente; ejecutar `validate:packs` y `npm test`; verificar la prueba del motor y reevaluar G0-BRZ-05 a cumplido si procede; mantener G0-BRZ en PARTIAL mientras sigan abiertos 06, 07, 09, 03 y 10; emitir veredicto separado para `validated`/`executable: true`. |
| **Usuario / propietario** | Aportar documentación oficial Subaru aplicable para sustituir la convalidación interna; no usar el pack como guía de taller real; cualquier uso externo exige aclarar licencias y derechos de autor. |

## Anexo A. Cómo reproducir las comprobaciones principales

```powershell
# Estado actual de packs y suite (desde la raíz del workspace)
npm run validate:packs
npm test

# Hashes de los archivos locales de XF8S (solo lectura)
$base = "C:/Users/usuario/Documents/DATASET GT86/t3Portal-GT86.app/t3Portal-GT86.app/Contents/Resources/app.nw/t3Portal/document/rm/RM2760U"
Get-FileHash -Algorithm SHA256 -LiteralPath "$base/xhtml/RM100000000XF8S.html"
'D103831E01.png','D105260E01.png','D105083E02.png','D105261E01.png' | ForEach-Object { Get-FileHash -Algorithm SHA256 -LiteralPath "$base/images/$_" }

# Comprobar que no se copiaron ilustraciones al workspace (debe dar 0 resultados)
Get-ChildItem -Recurse -File -Include D105260E01.png,D103831E01.png,D105083E02.png,D105261E01.png | Select-Object FullName

# Tras implementar T3: compilación con informe JSON y detalle de estados del bundle
node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out <carpeta-fuera-del-pack> --json
```

En la copia temporal de prueba se sustituyó el bloque D-16 por la spec de §3.2b, se añadió S-017 a `sources.yaml` y se creó `states.yaml`; la CLI devolvió `ok: true`, `errors: []`, `warnings: []`, 7 fuentes, 23 specs (12/6/5), 1 estado y `pack_hash 5f01c237bc1f…`. Esa copia no forma parte del entregable y no se ha copiado al workspace.

---

**Resumen del dictamen:** T4 **favorable con condiciones** (PASS condicionado) a la convalidación acotada de las cuatro posiciones de soporte de XF8S/D105260E01 para la spec `lift.support_points.jack_stand_locations_s016` del pack BRZ 2020, mediante fuente acotada S-017, spec `verified` con reserva y `states.yaml`; sin tocar D-17…D-23, D-12…D-15, las 11 specs de aceite ni el pack GT86. **G0-BRZ-05 aún no se cumple** hasta T3 y re-auditoría; **G0-BRZ sigue PARTIAL**. No hay P0/P1/P2 abiertos en el pack actual.
