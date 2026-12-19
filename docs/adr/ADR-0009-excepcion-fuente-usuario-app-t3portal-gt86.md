# ADR-0009 · Excepción de fuente aportada por el usuario: app `t3Portal-GT86.app` (copia local de RM2760U)

- **Estado:** Aceptada — 2026-12-15 (decisión del usuario: «Como fuente oficial» y «Autorizo excepción ADR», tras la explicación previa de Mavis). Excepción acotada; pendiente de implementación del pack (Archivista) y de dictamen del Verificador. Enmienda la regla 6 de [AGENTS.md](../../AGENTS.md) y la política de fuentes del pack `subaru-brz-zc6-2020` solo en lo aquí previsto.
- **Fecha:** 2026-12-15
- **Nota de actualización (2026-12-15):** la convalidación por el usuario de los puntos de apoyo con soportes de gato de XF8S (S-016) para el pack BRZ 2020 se registra en [ADR-0010](ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md); modifica el §5 y el §6 solo para la spec `lift.support_points.*` procedente de XF8S y queda pendiente de dictamen QA (T4). El resto de esta ADR sigue vigente.
- **Ámbito:** registro de fuentes del pack `subaru-brz-zc6-2020` (candidatos `unverified` y pendientes); [docs/fuentes.md](../fuentes.md), [docs/07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md), [docs/03-arquitectura.md](../03-arquitectura.md), [docs/04-hoja-de-ruta.md](../04-hoja-de-ruta.md). **Sin cambio de esquema v0.1.** Sin cambios en el pack `toyota-gt86-zn6` (congelado).
- **Documentos de referencia:** [AGENTS.md](../../AGENTS.md) reglas 1, 6 y 9; [ADR-0008](ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) §3, §5; [sources.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/sources.yaml); [pack.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/pack.yaml); [docs/schemas/README.md](../schemas/README.md); [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) (`Source`, `sourceType`, `applies_to_unit`); [docs/fuentes.md](../fuentes.md) § «Enlaces aportados por el usuario» y § «Pista RM2760U».

## Contexto

### Hechos verificados

- **Bloqueos de G0-BRZ:** el gate S-02 (puntos de apoyo con soportes de gato) y la secuencia de vaciado/instalación del tapón siguen abiertos. S-011 (2020 Subaru BRZ Service Manual, G4470BE) declara en p. 4 que omite elevación/soportes; su texto de pp. 1178–1180 no contiene paso de vaciado ni de retirada/instalación del tapón; S-012 (Manual del propietario 2020) p. 462 exige soporte si hay que ponerse bajo el coche pero no define puntos de apoyo con soportes de gato.
- **Aportación del usuario (2026-12-15):** el usuario señaló que los puntos de apoyo para soporte de gato y la secuencia de vaciado e instalación del tapón están en «la app de Toyota GT86 2017», y afirmó: «son fuentes oficiales ya que es una app adaptada desde documentación oficial, es fuente fiable».
- **Evidencia comprobada de la app (solo lectura, 2026-12-15):**
  - Ruta local: `C:/Users/usuario/Documents/DATASET GT86/t3Portal-GT86.app` (carpeta NW.js con `win32/nw.exe` y `Contents/Resources/app.nw/t3Portal/`).
  - `Contents/Resources/app.nw/t3Portal/readme.html` se titula «TechInfo Rip - ReadMe» y declara: «This is a rip of Toyota's TIS / TechInfo (t3Portal), the online/interactive repair manual for their vehicles»; «Who can use this? Technically no one, since it was done without permission»; solo incluye contenido en inglés y fue repaquetada para uso offline.
  - Contiene RM2760U en `document/rm/RM2760U/xhtml/` (inglés; EE. UU.; ficheros con «Last Modified: 10-05-2016», «Model Year Start: 2017», «Model: 86», «Prod Date Range: [06/2016 - ]»).
  - **`XF8S`** (`RM100000000XF8S.html`), «INTRODUCTION: REPAIR INSTRUCTION: VEHICLE LIFT AND SUPPORT LOCATIONS; 2017 MY 86»: reglas para elevador de 4 columnas, gato con soportes de seguridad, brazos oscilantes y plataforma. Exige «Use safety stands with rubber attachments as shown in the illustration» y «Set the jack and safety stands exactly under the specified locations on the vehicle»; **las posiciones concretas de los soportes solo figuran en ilustraciones**, no en el texto extraíble. Incluye «When jacking up the vehicle, first release the parking brake and move the shift lever to N», que contradice OM18092S p. 394 (freno de estacionamiento firmemente accionado y palanca en P/R).
  - **`XFN4`** (`RM100000000XFN4.html`), «FA20 LUBRICATION: OIL AND OIL FILTER: REPLACEMENT; 2017 MY 86»: 1) vaciado (abrir tapa de llenado, retirar tapón de vaciado, vaciar; limpiar e instalar con junta nueva a 42 N·m); 2) retirar filtro con SST 09228-22020; 3) retirar unión con vaso profundo de 24 mm; 4) instalar unión a 45 N·m; 5) instalar filtro (junta lubricada, a mano y con SST a 14 N·m); 6) añadir aceite (0W-20; API SL/SM «energy-conserving», SN «resource-conserving» o ILSAC; 5,4 L con filtro / 5,2 L sin filtro / 6,3 L en seco); 7) arrancar y comprobar fugas; 8) comprobar nivel.
  - **Divergencias con las fuentes oficiales del BRZ 2020:** S-011 p. 1178 da 41,7 N·m para el tapón (no 42), SST 18332AA020 (no 09228-22020) y S-011/S-012 exigen API SN/SN PLUS «Resource Conserving» o ILSAC GF-5 (no SL/SM); S-012 p. 462 prohíbe arrancar con el vehículo sostenido por el gato.
- **Marco normativo previo:** AGENTS.md regla 6 limita la captación a fuentes oficiales o abiertas (o aportadas por el usuario con declaración de procedencia legítima y uso autorizado) y prohíbe copias no autorizadas; la política de `sources.yaml` del pack BRZ excluía expresamente RM2760U y los espejos no autorizados; ADR-0008 §5 y docs/07 §7 fijan la misma política. El esquema v0.1 permite representar la fuente sin cambios (`type: service_manual`, `applies_to_unit` admite `pending`).
- **Decisión del usuario:** ante la consulta «¿Cómo seguimos con la app t3Portal-GT86.app?» respondió «Como fuente oficial»; tras explicar Mavis la evidencia y los límites, respondió «Autorizo excepción ADR».

## Decisión

1. **Clasificación honesta (no oficial).** La app y su copia de RM2760U se registran como **fuente aportada por el usuario derivada de documentación oficial de Toyota, no oficial** (etiqueta descriptiva en notas: `user_provided_adaptation`; no se añade campo al esquema). No se etiqueta «oficial» en ningún archivo del pack ni de `docs/`; el `publisher` de la fuente distingue la obra original (Toyota, RM2760U) de la copia local (rip de TIS no autorizado, aportado por el usuario).
2. **Registro en el pack BRZ (Archivista).** Se crea la fuente local `S-016` en `vehicle-packs/subaru-brz-zc6-2020/sources.yaml` con `type: service_manual`, título/edición/mercado honestos (86 MY 2017, 06/2016–, EE. UU., inglés; documentos XF8S y XFN4), `url` o `locator` local (la app en `DATASET GT86`; no se copia), `accessed: 2026-12-15`, `review_level: metadata_and_snippets`, `full_text_reviewed: false`, `status: located`, `applies_to_unit: pending` y `notes` con la declaración del usuario, la discrepancia del readme, los límites y los documentos. La política de `sources.yaml` incorpora la cláusula de excepción de esta ADR.
3. **Declaración del usuario (registrada, no verificada).** El usuario declara que la app está adaptada desde documentación oficial y es fiable, y autoriza bajo esta ADR su uso interno en el proyecto. Se registra la declaración; no es licencia ni autorización de Toyota; el readme de la app afirma que el rip se hizo sin permiso, discrepancia que se conserva en el expediente y que el Verificador debe valorar.
4. **Límites de uso (obligatorios).** Solo uso interno/local; prohibida la redistribución, publicación o comercialización; no se copia texto ni ilustraciones de la app al workspace, al pack ni a `docs/` (solo resúmenes originales, valores y citas breves con localización: doc ID, sección/título y página si existe); la app permanece en `DATASET GT86`; la biblioteca privada sigue fuera del repositorio. Nada de esto convierte la app en fuente abierta ni en fuente oficial.
5. **Alcance y aplicabilidad (por defecto NO aplica al BRZ 2020).** El contenido es 86 MY 2017 EE. UU. Se admite únicamente: (a) extraer **candidatos `unverified`** y notas de pendiente en el pack `subaru-brz-zc6-2020` (puntos de apoyo con soportes de gato desde XF8S —incluida su ilustración, con localización «XF8S, ilustración»— y secuencia candidata del tapón desde XFN4); (b) documentar bloqueos. Prohibido: promover a `verified`, usar en pasos ejecutables, simulación, checklist o examen; usarla en el pack `toyota-gt86-zn6` (congelado; además es 86 2017 EE. UU. frente a la unidad 2019 europea, con el conflicto freno/P–R frente a OM18092S p. 394); citarla como «Toyota oficial» sin la matización «copia no oficial aportada por el usuario».
6. **Ningún estado cambia por esta ADR.** `pack.status: draft`, `maint.oil_and_filter` en `draft`/`executable: false`, 11 specs `verified` condicionadas y D-12…D-15 `unverified` permanecen; los bloqueos S-02 y secuencia siguen abiertos. La promoción de cualquier candidato (incluidos los de S-016) a `verified` exige dictamen favorable del Verificador que valore expresamente la admisibilidad de la fuente y la aplicabilidad al BRZ 2020; por defecto no aplica y los valores discrepan (42 frente a 41,7 N·m; SST 09228-22020 frente a 18332AA020; SL/SM/SN frente a SN/SN PLUS/GF-5).
7. **Sin cambio de esquema.** Se usan campos existentes del esquema v0.1. Si el Verificador considerara necesario un campo o tipo nuevos, se tramitará por ADR de esquema v0.2 con migración.
8. **Vigencia y revocación.** La excepción está ligada a esta app y a este alcance. Si el usuario obtiene RM2760U oficialmente (Toyota TIS u otra vía legítima) o documentación oficial aplicable al BRZ 2020, se sustituye la fuente y S-016 pasa a `deprecated` conservando el rastro. Si el Verificador no admite la fuente, S-016 queda solo como pista documental.

## Enmiendas acordadas

- **AGENTS.md regla 6:** añadir la excepción acotada (app aportada por el usuario, no oficial, solo candidatos `unverified`, uso interno, sin redistribución).
- **AGENTS.md regla 9:** pasar de «ADR-0001…ADR-0008» a «ADR-0001…ADR-0009».
- **[docs/07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §7:** nuevo bullet con la excepción y sus límites.
- **[docs/03-arquitectura.md](../03-arquitectura.md) §10 y §12:** mención de la excepción en el bullet de ingesta y fila ADR-0009 en la tabla de ADR.
- **[docs/fuentes.md](../fuentes.md):** nota de la app actualizada a la excepción; sin incluir la app en la biblioteca privada (no se copia).
- **`vehicle-packs/subaru-brz-zc6-2020/sources.yaml`:** cláusula de excepción y fuente S-016 (Archivista); README/procedimiento/pending con la misma matización.
- **[docs/04-hoja-de-ruta.md](../04-hoja-de-ruta.md):** bloqueos S-02 y secuencia matizados con la excepción.

## Implementación (tareas)

| Id | Responsable | Tarea | Estado |
|---|---|---|---|
| T1 | Archivista de Vehicle Packs | `sources.yaml` (política y S-016), candidatos `unverified` XF8S/XFN4, notas en procedimiento/README/pending; sin elevar estados; validar esquema; no tocar GT86 | Hecho (2026-12-15) |
| T2 | Mavis | Enmiendas documentales de esta ADR (AGENTS, docs/03, 04, 07, fuentes) | Hecho (2026-12-15) |
| T3 | Verificador de Seguridad y Calidad | Auditar la excepción: admisibilidad de la fuente, discrepancia del readme, aplicabilidad al BRZ 2020 y valoración de cada candidato; PASS/FAIL/PARTIAL con evidencia | Hecho (2026-12-15): PARTIAL; S-016 admitida condicionalmente; D-17, D-18, D-19, D-20 y D-23 a `quarantine`; D-21/D-22 admisibles `unverified`; re-auditoría tras correcciones pendiente |

## Alternativas consideradas

1. **Mantener la app solo como pista** (recomendación previa de Mavis): no cambiaba nada; el usuario la descartó al autorizar la excepción.
2. **Obtener RM2760U por vía oficial (Toyota TIS):** sigue siendo la vía preferente a largo plazo; no disponible de inmediato y, aun así, es 86 MY 2017 EE. UU.
3. **Etiquetarla como «fuente oficial»:** rechazada. La app no es publicación de Toyota (su readme declara un rip sin permiso) y el contenido es de otro modelo y año; etiquetarla oficial falsearía la trazabilidad y contravendría las reglas 1 y 6 sin excepción.

## Riesgos y consecuencias

- **Autorización y derechos de autor:** la app declara haberse hecho sin permiso; la excepción es una decisión del responsable del proyecto limitada a uso interno y no elimina el riesgo de derechos de autor ni autoriza redistribución. Antes de cualquier uso externo o comercial, asesoría legal.
- **Seguridad:** los puntos de apoyo con soportes de gato son críticos para la integridad física (gate S-02); cualquier dato extraído de S-016 es candidato bloqueado y no debe usarse para trabajar bajo un vehículo real hasta dictamen favorable de QA y fuente aplicable.
- **Aplicabilidad:** 86 MY 2017 EE. UU. frente a BRZ 2020 y GT86 2019 UE; por defecto no aplica y QA puede rechazarla (en especial el conflicto sobre freno de estacionamiento y P–N).
- **Trazabilidad:** quedan registrados el origen, la declaración del usuario, la discrepancia del readme y los límites; ninguna spec se eleva automáticamente.

## Cuestiones para el Verificador

1. ¿Admite S-016 como fuente aportada por el usuario (no oficial) en el pack BRZ al amparo de esta ADR, o la rechaza por la declaración del readme («done without permission») y por la regla 6?
2. ¿Puede alguno de sus datos (reglas de XF8S, pasos de XFN4) considerarse aplicable al BRZ 2020 sin fuente oficial aplicable, o permanece todo en `unverified`/pendiente?
3. ¿La lectura de las ilustraciones de XF8S (posiciones de apoyo) basta como localización para candidatos, o exige además una fuente oficial que las confirme?
4. ¿Procede marcar 42 N·m / SST 09228-22020 / SL-SM-SN como `quarantine` (en conflicto con S-011/S-012) en lugar de candidatos `unverified`?

## Trazabilidad

- Petición del usuario (2026-12-15): «Los puntos de apoyo para soporte de gato y secuencia de vaciado e instalación del tapón están en la app de Toyota GT86 2017, son fuentes oficiales ya que es una app adaptada desde documentación oficial, es fuente fiable.»
- Respuesta del usuario a «¿Cómo seguimos con la app t3Portal-GT86.app?»: «Como fuente oficial». Respuesta a «¿Autorizas una excepción ADR para la app?»: «Autorizo excepción ADR».
- Evidencia: `t3Portal-GT86.app/Contents/Resources/app.nw/t3Portal/readme.html`, `.../document/rm/RM2760U/xhtml/RM100000000XF8S.html`, `.../RM100000000XFN4.html`; `docs/fuentes.md` § «Enlaces aportados por el usuario» y § «Pista RM2760U»; `docs/04-hoja-de-ruta.md` §3.
