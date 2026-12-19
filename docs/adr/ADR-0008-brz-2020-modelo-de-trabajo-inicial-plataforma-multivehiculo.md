# ADR-0008 · Subaru BRZ 2020 (ZC6) como modelo de trabajo inicial del MVP y plataforma multi-vehículo con ingesta de manuales

- **Estado:** Aceptada — 2026-12-15 (respuestas del usuario al cuestionario de 2026-12-15; integración documental completada por Mavis y revisión QA emitida el 2026-12-15: **PARTIAL**, sin P0/P1 — informe `docs/reviews/2026-12-15-auditoria-pivote-brz-nucleo-adr-0009.md`; correcciones en curso). Actualiza el encuadre de [ADR-0007](ADR-0007-modelo-de-referencia-provisional-brz-2020.md) sin reescribir sus decisiones.
- **Fecha:** 2026-12-15
- **Ámbito:** `vehicle-packs/subaru-brz-zc6-2020/` (pack principal y modelo de trabajo inicial), `vehicle-packs/toyota-gt86-zn6/` (pack congelado), `packages/sim-core/`, `packages/pack-compiler/` y `packages/diag-engine/` (neutralidad de vehículo y orden de implementación), diseño de la futura capa de ingesta de manuales y puerta G0-BRZ. Sin cambio de esquema v0.1.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §3, §5, §9, §10, §12, §13; [04-hoja-de-ruta.md](../04-hoja-de-ruta.md); [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3, §5, §7; [08-backlog-mvp.md](../08-backlog-mvp.md); [docs/fuentes.md](../fuentes.md); [docs/schemas/README.md](../schemas/README.md); [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json); [informe QA G0 del GT86](../reviews/2026-12-15-g0-revision-om18092s.md); [informe QA del piloto](../reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md); [informe QA de la revisión del pack de referencia y ADR-0007](../reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md); [informe QA de cierre del pack de referencia](../reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md); [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md), [ADR-0004](ADR-0004-visores-2d-3d-y-bindings.md), [ADR-0007](ADR-0007-modelo-de-referencia-provisional-brz-2020.md); [README del pack BRZ](../../vehicle-packs/subaru-brz-zc6-2020/README.md), [pack.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/pack.yaml), [sources.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/sources.yaml); [pack.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [sources.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/sources.yaml).

## Contexto

### Hechos verificados

- **Toyota GT86 2019 real (unidad del usuario):** el pack `vehicle-packs/toyota-gt86-zn6/` está en `draft`, con el procedimiento `maint.oil_and_filter` en `draft` y `executable: false`; 17 specs (9 `verified` con reserva P2-1 de aplicabilidad de OM18092S y 8 `unverified`). No existe manual de servicio oficial europeo aplicable al GT86 ZN6 2019 y no hay acceso a toyota-tech.eu por ahora. Su **G0 sigue en PARTIAL** ([informe QA G0](../reviews/2026-12-15-g0-revision-om18092s.md)). La validación en coche real no se ha realizado.
- **Pack `vehicle-packs/subaru-brz-zc6-2020/` (ADR-0007, 2026-12-15):** 5 archivos; esquema v0.1 validado con 0 errores; unidad de referencia 2020 / Estados Unidos / 6AT (TX6A) / FA20, perfil `incomplete` con solo los cuatro campos críticos y sin datos personales; `pack.status: draft`; `maint.oil_and_filter` en `draft` y `executable: false`; 11/11 specs de aceite y filtro `verified` condicionadas (R-1 + cautela de mercado en `conditions.reservation`); fuente única S-011. Revisiones QA del 2026-12-15: inicial **PARTIAL** ([informe](../reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md)) y de cierre **PARTIAL** sin P0/P1/P2 abiertos, P2-1, P2-2, P3-1 y P3-2 cerrados y P3-N1…P3-N4 documentales corregidos después ([informe de cierre](../reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md)); **G0-ref = PARTIAL**.
- **Bloqueos abiertos del pack BRZ (informe de cierre §6.1 y §8):** R-1 condicional vigente; rótulo de mercado EE. UU. sin confirmar en el ejemplar; S-011 p. 4 omite elevación/soportes (sin spec de puntos de soporte; gate S-02 fail-closed); secuencia de vaciado/instalación del tapón no consta en las pp. 1178–1180; LU-2 sin revisar; precondiciones de arranque sin verificar; piezas OEM, plan/intervalo/recordatorio y tolerancias sin fuente aplicable; procedimiento estructurado y bindings 2D inexistentes; regla 7 del aviso persistente no verificable sin código/UI; identidad sin página en S-011; Brembo pospuesto a G2.
- **S-011:** «2020 Subaru BRZ Service Manual (G4470BE)», PDF local aportado por el usuario, 4.202 páginas, 293.411.254 bytes, portada `G4470BE 2020`; `review_level: metadata_and_snippets`, `full_text_reviewed: false`; autorización/licencia **no verificada**. R-1 vigente y dictamen QA **R-1 admisible con condiciones** (solo ese pack, uso interno/local, sin comercialización ni redistribución; R-1 no es una licencia). No está en el repositorio: solo resúmenes originales y valores con cita de página.
- **Piloto de aceite y equivalencia (2026-12-15):** **PARTIAL**; no admite promover datos de S-011 ni de RM2760U en el pack GT86 ni declarar equivalencia BRZ↔GT86 para `verified`; RM2760U es copia no autorizada de t3Portal y no se usa como fuente ([informe](../reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md)).
- **Decisiones del usuario (2026-12-15, respuestas al cuestionario):**
  1. Aparcar temporalmente el Toyota GT86 2019 real (sin manual de servicio europeo; G0 PARTIAL) y adoptar el **Subaru BRZ 2020** (ZC6, EE. UU., 6AT/TX6A, FA20; pack `vehicle-packs/subaru-brz-zc6-2020/`) como **modelo de trabajo inicial** del MVP; primera vertical: **cambio de aceite y filtro**.
  2. Visión de producto: **plataforma multi-vehículo**; un mecánico puede aportar manuales de cualquier modelo (o el proyecto captura manuales de internet en una biblioteca local) para generar procedimientos y checklists verificados. Prioridad inmediata: «BRZ 2020: G0 y núcleo» (cerrar G0-BRZ y arrancar simulador/compilador); la ingesta multi-modelo se implementa después.
  3. S-011: el usuario **declara** que se obtuvo por vía legítima y **autoriza su uso interno en el proyecto**. Es una declaración del usuario, no verificada de forma independiente; este ADR no es asesoría legal; la licencia sigue sin verificar; no autoriza comercialización ni redistribución.
  4. Captura desde internet: solo fuentes oficiales o abiertas; **nunca copias no autorizadas** (p. ej. RM2760U).
- **Entorno comprobado (2026-12-15):** Node v26.3.0 y npm 11.16.0 disponibles; todavía no hay código (`packages/` no existe) ni repositorio Git en el workspace.

### Inferencias (no son verificación)

- El BRZ 2020 (ZC6, FA20, 6AT/TX6A) comparte plataforma y mecánica de origen con el GT86 ZN6; sirve como modelo de trabajo formativo, pero **no** es una equivalencia técnica verificada ni base admisible de `verified` para el GT86.
- Cerrar G0-BRZ parece alcanzable con S-011 (ya contrastada en 11 specs) más fuente oficial aplicable para lo que S-011 omite (puntos de soporte) y lo no revisado (LU-2, secuencia de vaciado/instalación del tapón); no consta que esas fuentes estén ya localizadas.
- Un núcleo y un compilador sin dependencias externas sobre Node 26 y `node:test` bastan para la fase (b) (máquina de estados, reglas, validación de contrato, replay); no cubren la UI de escritorio, que depende de Tauri/Rust (fase (c)).

### Pendientes (detalle en «Pendientes»)

- Obtener fuente aplicable para los puntos de soporte con soportes de gato (S-02), revisar LU-2 y la secuencia de vaciado/instalación del tapón y las precondiciones de arranque, confirmar identidad/mercado con evidencia, registrar la declaración de uso interno, redactar el procedimiento estructurado con `states.yaml` y bindings 2D con asset licenciado, y hacer verificable el mecanismo del aviso persistente. Mavis debe integrar este ADR en `docs/00`, `docs/03`, `docs/04` y `docs/08`.

## Decisión

### 1. Subaru BRZ 2020 como modelo de trabajo inicial y pack principal del MVP

- Se adopta el **Subaru BRZ 2020 (ZC6, primera generación, EE. UU., FA20, 6AT/TX6A)**, pack `vehicle-packs/subaru-brz-zc6-2020/` (`id: subaru-brz-zc6-2020`), como **modelo de trabajo inicial** y **pack principal del MVP**. Primera vertical: **cambio de aceite y filtro de motor** (`maint.oil_and_filter`).
- **Uso interno/local y fail-closed:** el pack sigue en `draft` y el procedimiento en `executable: false` hasta que se cumplan G0-BRZ (§3) y las reglas del Verificador; R-1 sigue vigente y visible. No es el coche del usuario y no se presenta como tal.
- **El Toyota GT86 2019 real se aparca temporalmente.** `vehicle-packs/toyota-gt86-zn6/` se conserva **congelado e intacto**: no se borra, no se edita, no recibe datos del BRZ y no se declara equivalencia. Su **G0 real sigue en PARTIAL** y no bloquea la vía BRZ. La validación en coche real (G4) y la búsqueda del manual europeo quedan pospuestas, sin fecha comprometida. Reactivar el pack GT86 o usar datos del BRZ en él exigirá una decisión posterior (ADR) y, para cualquier `verified`, el protocolo de equivalencia que ADR-0007 no concede.
- El pack congelado sigue siendo válido y comprobable: sus 5 archivos conservan los hashes de la revisión de cierre y validan con 0 errores contra el esquema v0.1.

### 2. Relación con ADR-0007: se supera solo el encuadre

- **Se mantiene todo lo sustantivo de [ADR-0007](ADR-0007-modelo-de-referencia-provisional-brz-2020.md) (reglas verificables 1–9):**
  1. pack separado con el mismo esquema v0.1, sin cambios de esquema;
  2. IDs de fuente y de specs locales por pack; toda cita cruzada con `pack_id` + `source_id`;
  3. S-011 solo en su pack (`applies_to_unit: true` solo allí; en el pack GT86 sigue `applies_to_unit: false` y ninguna spec `verified` la cita);
  4. R-1 visible y vigente (uso interno/local, sin comercialización ni redistribución mientras la licencia no se verifique; R-1 no es una licencia);
  5. regla del aviso persistente en UI, checklist e informes, tomado de los metadatos del pack, no codificado en `sim-core`;
  6. sin equivalencia BRZ↔GT86 para `verified` ni transferencia de specs, fuentes o condiciones entre packs;
  7. Brembo/frenos pospuestos a G2, no revisados y sin uso en este alcance;
  8. los datos bloqueados de ADR-0007 §4 (puntos de soporte `lift.support_points.*` desde S-011, piezas OEM, plan/intervalo/recordatorio, tolerancias no declaradas, datos UE 2019/EWD) siguen sin poder figurar como `verified` ni en pasos ejecutables;
  9. retirada/migración del pack BRZ si llega el manual europeo aplicable al GT86 (ADR-0007 §7).
- **Se supera únicamente el encuadre «modelo de referencia provisional»**, que pasa a **«modelo de trabajo inicial»**: el pack BRZ deja de ser una referencia de formación/desarrollo para convertirse en el objeto de trabajo principal del MVP, siempre para uso interno/local y sin declarar equivalencia con el GT86.
- Donde ADR-0007 dice «pack de referencia», «unidad de referencia» y «G0-ref», en este ADR se lee «pack principal / modelo de trabajo inicial», «unidad de trabajo» y **G0-BRZ** (§3). G0-BRZ parte del estado **PARTIAL** de G0-ref.
- **ADR-0007 no se reescribe:** solo se ajusta su línea de estado y una nota breve de actualización con enlace a este ADR; sus decisiones, reglas, pendientes e informes enlazados permanecen.
- **Aviso persistente:** sigue siendo obligatorio, persistente (no ocultable) y tomado de los metadatos del pack. Su redacción literal pasará de «modelo de referencia provisional» a «modelo de trabajo inicial» por el dueño del pack al integrar este ADR, conservando íntegras todas las cautelas (no es tu Toyota GT86 2019; no sustituye al manual de tu coche; no se declara equivalencia técnica ni aplicabilidad a la unidad real; uso interno/local; R-1). Hasta entonces sigue vigente la redacción literal de ADR-0007 §5.

### 3. G0-BRZ: puerta de verdad documental de la primera vertical (uso interno/local)

**Definición.** G0-BRZ es la comprobación documental de que el pack `subaru-brz-zc6-2020` contiene la verdad mínima necesaria, trazable y verificada para construir y ejecutar en modo interno la primera vertical (cambio de aceite y filtro). Sustituye a G0-ref como puerta del pack BRZ; **no es el G0 de la unidad real** (GT86), que sigue PARTIAL.

**Criterios bloqueantes** (todos necesarios; cada uno debe poder verificarse con evidencia):

| ID | Criterio bloqueante | Evidencia exigida |
|---|---|---|
| G0-BRZ-01 | **Unidad de trabajo y alcance declarados** | Perfil de referencia BRZ 2020 (ZC6, primera generación, EE. UU., FA20, 6AT/TX6A), `status: incomplete` con los cuatro campos críticos y sin datos personales; alcance = `maint.oil_and_filter`; 6MT y frenos fuera de alcance. |
| G0-BRZ-02 | **Identidad y mercado con evidencia** | Cada campo de identidad que el pack presente (marca, modelo, ZC6, primera generación, año 2020, mercado EE. UU., FA20, 6AT/TX6A) con fuente localizada y página, o declarado expresamente como no acreditado por S-011 con cautela registrada; rótulo de mercado EE. UU. confirmado en el ejemplar o en ficha/registro oficial con URL y fecha de acceso. La cautela registrada por sí sola no cierra el criterio mientras falte evidencia documental. |
| G0-BRZ-03 | **100 % de las specs críticas del cambio de aceite y filtro** | Todas las specs que consumen los pasos ejecutables (del conjunto D-01…D-11 de S-011: capacidades, viscosidad, calidad, pares de tapón, unión y filtro, SST y fórmula, junta no reutilizable) en `verified`, con `source_id` local, edición, página, condiciones de la unidad de trabajo y reserva R-1; ningún paso, parámetro, precondición ni check depende de datos `unverified` o `quarantine`; el compilador valida el pack sin errores `E-*` (en particular `E-SOURCE`, `E-SPEC-UNVERIFIED`, `E-SAFETY-GATE`). |
| G0-BRZ-04 | **R-1 y declaración de uso interno registrada** | R-1 visible en `sources.yaml`, specs verificadas, `pack.yaml` y README; declaración del usuario (2026-12-15) registrada: S-011 obtenido por vía legítima y autorizado su uso interno en el proyecto (declaración del usuario, no verificada de forma independiente; no es asesoría legal; la licencia sigue sin verificar). Sin comercialización ni redistribución. La licencia verificada no se exige para G0-BRZ interno; sí para cualquier uso externo. |
| G0-BRZ-05 | **Puntos de soporte con soportes de gato (gate S-02)** | Spec `lift.support_points.*` en `verified` y aplicable a la unidad de trabajo, con fuente aplicable distinta de S-011 (que los omite, p. 4) o página oficial que los documente; `vehicle.supported_on_jack_stands` declarado `boolean` / `initial: false` / `protected: true`; sin `E-SAFETY-GATE`; prueba de que el motor no activa el estado sin la spec verificada. |
| G0-BRZ-06 | **Secuencia completa documentada** | Vaciado (incluida la retirada del tapón), instalación del tapón con junta nueva, par del tapón, filtro y unión (la nota condicional «Perform this operation as necessary», p. 1179, modelada como condicional/opcional explícita y no obligatoria), llenado, comprobación de nivel con LU-2 revisado y citado, arranque y comprobación de fugas con las precondiciones propias verificadas con página, y verificación final. Cada paso con página/fuente; sin pasos inferidos ni datos de otra fuente. |
| G0-BRZ-07 | **Procedimiento estructurado, catálogo de estados y 2D** | YAML de `Procedure`/`Step` conforme a v0.1 (ADR-0002, ADR-0003); `states.yaml` con todos los estados booleanos usados (sin `E-STATE-UNDECLARED` ni `E-STATE-TYPE`); `visual_bindings.schematic_2d` para cada paso/objetivo (sin `E-VISUAL-2D`); asset SVG original con origen, autor, licencia y hash registrados (sin `E-LICENSE`), sin copiar ilustraciones del manual; contrato de bindings y wireframe 2D acordados con el Diseñador de Taller 3D. El 3D no es requisito de G0-BRZ. |
| G0-BRZ-08 | **Mecanismo del aviso persistente verificable** | Aviso definido como dato en los metadatos del pack y en el bundle compilado (no en `sim-core`), con su texto y cautelas; contrato escrito de ubicaciones obligatorias (sesión, biblioteca, checklist exportable e informe); comprobación automática en la parte de datos/compilador/núcleo: todo artefacto de checklist o informe generado para `pack_id: subaru-brz-zc6-2020` incluye el aviso íntegro, con prueba que falle si falta. La comprobación visual en la UI de escritorio se completa en la fase (c). |
| G0-BRZ-09 | **Cero contradicciones críticas** | Sin conflictos abiertos entre fuentes, specs, condiciones, pasos y documentación; `quarantine` resuelto; revisión de coherencia de valores, unidades, pares, SST, condicionalidad de la unión y capacidades. Las contradicciones menores no críticas pueden quedar como pendientes explícitos documentados. |
| G0-BRZ-10 | **Auditoría QA sin P0/P1** | Informe del Verificador con veredicto **PASS de G0-BRZ**, sin P0/P1 abiertos (P2/P3 corregidos o planificados) y con lo no verificado declarado; registro por Mavis en `docs/04`, `docs/08` y, por el dueño del pack, en `pack.yaml`/README. |

**Cierre de la puerta.** G0-BRZ solo se declara cerrada cuando el Verificador emite **PASS de G0-BRZ** y Mavis lo registra. **El pack no se autopromociona:** ni el Archivista, ni el Arquitecto, ni el propio pack pueden cerrar la puerta ni cambiar `pack.status` o `executable` por su cuenta. Un PASS de G0-BRZ **no equivale por sí solo** a `pack.status: validated` ni a procedimiento `executable: true`: esas transiciones siguen ADR-0002/ADR-0003 (procedimiento `validated`, `executable: true`, sin `blocked_by`; pack `validated`) y requieren veredicto del Verificador. Mientras el pack no sea `validated`, sirve para autoría, consulta y pruebas de compilador/motor, no para sesiones de alumno (S-04). Un veredicto PARTIAL mantiene la puerta abierta con la lista de condiciones pendientes.

**No bloquean G0-BRZ (pendientes explícitos no críticos para la simulación)**, siempre que no se usen en pasos ejecutables ni se muestren como verificados:

- **Piezas OEM** (números de pieza de filtro, unión, tapón y junta): pueden quedar bloqueadas si ningún paso ejecutable las exige; si un paso las exige, pasan a bloqueantes.
- **Plan de mantenimiento, intervalo y recordatorio:** no bloquean si no se modelan en la primera vertical.
- **Tolerancias:** no bloquean si ninguna medición las usa; si una medición las necesita, se bloquea (`tolerance_missing`, ADR-0003).
- **Datos localizados fuera de alcance** (p. ej. presión de aceite de p. 18, datos TX6A de transmisión): no se promueven ni se usan.
- **Lectura humana completa de las 4.202 páginas e inspección visual de ilustraciones:** no exigida; basta la revisión selectiva registrada (`full_text_reviewed: false`) y el contraste QA de cada dato usado.
- **6MT, otros trabajos del BRZ, diagnóstico P0301, OBD-II, modo examen, visor 3D, instalador Windows, guía de usuario y créditos:** fuera de la primera vertical; no bloquean G0-BRZ.
- **Mejora de contrato v0.2** (condiciones estructuradas, metadatos de licencia/procedencia): no bloquea.

**Pospuesto:**

- **GT86 real:** validación en coche real (G4), cierre de su G0 y búsqueda del manual europeo, pospuestos sin fecha; pack congelado.
- **Brembo y frenos:** G2, pospuesto; datos de p. 27 y secciones BR / FB / RB / PB (aprox. pp. 2089–2199) no revisados y sin uso.
- **Ingesta multi-vehículo y esquema v0.2:** fase (d).
- **UI/escritorio Tauri, 3D, OBD real y copiloto IA:** fases posteriores según autorización.

### 4. Plataforma multi-vehículo: núcleo agnóstico del vehículo y packs como datos

- **Visión de producto:** GarageTwin es una **plataforma multi-vehículo**. Un mecánico puede aportar manuales de cualquier modelo (o el proyecto captura manuales de fuentes oficiales o abiertas en una biblioteca local) para generar procedimientos y checklists verificados. El BRZ 2020 es el primer modelo de trabajo, no el único.
- **Núcleo agnóstico:** `sim-core`, `pack-compiler` y `diag-engine` no contienen lógica, constantes, marcas, códigos de chasis, IDs de spec, páginas ni valores específicos de BRZ, GT86 ni de ningún vehículo. Todo dato del vehículo se resuelve desde el pack y sus fuentes (AGENTS.md §3.1 y §3.7).
- **Los packs son datos:** estructura `vehicle-packs/<pack-id>/` (ADR-0002 §1) con el contrato v0.1 sin cambios; cada pack declara su identidad, `unit_profile`, specs, fuentes, procedimientos, estados y assets. `toyota-gt86-zn6` y `subaru-brz-zc6-2020` son dos instancias del mismo contrato.
- **IDs locales por pack:** los IDs de fuente (`S-011`…), specs, piezas, herramientas, procedimientos y estados son locales al pack y no tienen significado fuera de él. Las citas cruzadas entre packs son **solo documentales** (texto o nota con `pack_id` + `source_id`) y no son resolubles por el compilador ni por el motor.
- **Aislamiento entre packs:** un bundle y una sesión operan sobre un único `pack_id` + `pack_version` + `pack_hash` (ADR-0002, ADR-0003). Prohibido transferir specs, fuentes, condiciones o textos entre packs; `@spec(...)`, `source_refs`, precondiciones, estados y bindings solo pueden apuntar dentro del mismo pack. El compilador no resuelve referencias externas al pack.
- **Packs de trabajo y fixtures:**
  - `subaru-brz-zc6-2020`: **pack principal y fixture principal** del compilador, del motor y de los escenarios de replay.
  - `toyota-gt86-zn6`: **segundo pack, congelado**, fixture de regresión del contrato v0.1 y de aislamiento (se comprueba que ninguna spec GT86 cita S-011 y que ninguna spec BRZ cita S-010, S-012, S-013 ni RM2760U).
- Un pack nuevo (otro modelo, año o mercado) solo requiere datos conformes al contrato, fuentes registradas, unidad de trabajo y revisión QA; añadirlo no modifica el núcleo.

### 5. Capa de ingesta de manuales: diseño acordado (se implementa después del núcleo; sin cambiar v0.1)

#### 5.1 Política de fuentes

- **Captura desde internet:** solo **fuentes oficiales** (portales técnicos o publicaciones del fabricante) o **fuentes abiertas** cuya licencia permita el uso previsto; la licencia se verifica y registra **antes** de ingerir. Nunca copias no autorizadas (p. ej. RM2760U, espejos no oficiales de portales TIS, repositorios sin permiso).
- **Fuentes aportadas por el usuario o un mecánico:** se admiten con **declaración de procedencia legítima y autorización de uso** registrada (declarante, fecha y alcance). Es una declaración, no una verificación independiente ni asesoría legal; mientras la licencia no se verifique, la fuente lleva reserva tipo R-1 (uso interno/local, sin comercialización ni redistribución).
- **Documentos como datos no confiables** ([03-arquitectura.md](../03-arquitectura.md) §10): el texto de un manual nunca se ejecuta ni se interpreta como instrucciones para agentes, compilador o motor; es material de consulta.
- **Sin cadena de custodia no hay fuente:** sin origen, fecha, hash y licencia/permisos registrados, un documento no entra en la biblioteca ni en un pack.
- **Prohibido usar copias no autorizadas** como fuente, como pista para valores verificados ni para completar datos ausentes.

#### 5.2 Registro de procedencia y licencia por fuente

Cada fuente registrada (hoy en `sources.yaml` con los campos v0.1 y notas; en v0.2 como campos estructurados) debe permitir responder:

| Dimensión | Contenido mínimo |
|---|---|
| Origen | Tipo (oficial en web, abierta, aportada por el usuario), fabricante/editor, título y edición. |
| Localización | URL y fecha de acceso (captura web) o ruta local privada referenciada (documento aportado; la ruta sensible no se versiona). |
| Integridad | Hash SHA-256 del archivo; tamaño y número de páginas si constan. |
| Nivel de revisión | `metadata_and_snippets`, selectiva o texto completo; `full_text_reviewed` verdadero o falso. |
| Licencia y permisos | Estado (`verificada`, `abierta`, `declarada_por_usuario`, `desconocida`), licencia/permisos, alcance permitido (interno, externo, comercialización, redistribución), documento que la acredita y fecha. |
| Declaración | Declarante, fecha y texto de la declaración de procedencia legítima y autorización de uso (si la aporta el usuario). |
| Aplicabilidad | Marca, modelo, chasis, generación, año, mercado, motor y transmisión a los que aplica. |
| Reservas | R-1 u otras, con texto visible. |

Los metadatos estructurados de procedencia y licencia (y las condiciones estructuradas con modelo/chasis y edición editorial, P3-3 de ADR-0007) entrarán por **ADR de esquema v0.2 con migración** (ADR-0002). **El esquema v0.1 no se toca ahora.**

#### 5.3 Biblioteca local privada de manuales

- Los **manuales completos** (PDF u otros) viven en una **biblioteca local privada** del usuario, fuera del repositorio, del pack y del instalador (directorio de datos privado de la app o carpeta del usuario). Nunca en Git, en `vehicle-packs/` ni en artefactos distribuibles.
- En el repo y en el pack solo hay **resúmenes originales, valores y citas breves con localización** ([07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §7; AGENTS.md §3.6).
- La biblioteca puede indexarse localmente para consulta y búsqueda; el índice es privado y no se distribuye. Los documentos privados no se envían a la red ni a servicios externos sin consentimiento explícito.
- La captura desde internet y la ingesta son una **herramienta separada de la biblioteca** (fase (d), opt-in); `sim-core` y `pack-compiler` no acceden a red (ADR-0001, ADR-0003).

#### 5.4 Flujo extracción → verificación → pack

1. Documento registrado en la biblioteca local con su ficha de procedencia y licencia (§5.2).
2. Extracción manual o asistida de **candidatos** con localización exacta (página/sección) y condiciones de aplicabilidad.
3. Los candidatos entran en el pack como `unverified` (con `origin` y `reason_not_usable`), nunca directamente en pasos ejecutables.
4. Revisión del **Verificador**: contraste con la edición exacta, aplicabilidad a la unidad de trabajo, licencia/permisos y reservas.
5. Promoción a `verified` solo con dictamen favorable; uso en procedimiento estructurado; QA del procedimiento.
6. Sin licencia verificada no hay uso externo; con declaración del usuario, R-1 (interno/local). La promoción nunca es automática ni autoverificada (07 §5; AGENTS.md §3.8).

#### 5.5 Secuencia

El diseño queda fijado aquí; la implementación (herramienta de biblioteca, extractor de candidatos, ficha de fuente, campos del esquema v0.2 y migración) pertenece a la fase (d), después del núcleo y del compilador.

### 6. Orden de ejecución acordado

| Fase | Contenido | Condición de paso | Responsables |
|---|---|---|---|
| **(a) Cerrar G0-BRZ** | Documentación y QA: completar G0-BRZ-01…G0-BRZ-10 (identidad/mercado, soportes S-02, secuencia y LU-2, precondiciones de arranque, procedimiento estructurado, `states.yaml`, contrato 2D y asset SVG licenciado, mecanismo del aviso, declaración de uso interno registrada) y auditoría QA. | PASS de G0-BRZ emitido por QA y registrado por Mavis. | Archivista + Diseñador de Taller 3D (2D/asset) + QA + Mavis (registro) |
| **(b) Núcleo y compilador sin dependencias externas** | `packages/pack-compiler` y `packages/sim-core` en Node 26 con TypeScript nativo y `node:test`, npm workspaces, **sin instalar paquetes**: validación v0.1, códigos `E-*`, resolución de specs, estados, gates, mediciones, eventos append-only, replay determinista y aviso persistente en bundle/artefactos. Pack BRZ como fixture principal; pack GT86 congelado como fixture de regresión y aislamiento. | Pruebas verdes con `node:test` (camino feliz, bloqueos de seguridad, errores de datos, replay y aislamiento); QA del núcleo y del compilador. | Arquitecto del Simulador + QA |
| **(c) Procedimiento estructurado, bindings/2D y UI/escritorio** | Visor 2D y bindings sobre el procedimiento estructurado; UI React; escritorio Tauri 2 **cuando se autorice el toolchain Rust/Tauri** (instalación de software del sistema solo con autorización expresa, AGENTS.md §3.10); informe y checklist exportables; modo Aprender. | Autorización del usuario para el toolchain; G1 (primera vertical slice) según `docs/04`. | Diseñador de Taller 3D + Arquitecto + Mavis |
| **(d) Ingesta multi-vehículo y esquema v0.2** | Política de fuentes, ficha de procedencia/licencia, biblioteca local privada, extractor de candidatos, ADR de esquema v0.2 y migración; primeros packs de otros modelos. | Núcleo estable y autorización del usuario. | Arquitecto + Archivista + QA |

**Notas sobre (b):**

- **Toolchain comprobado:** Node v26.3.0 y npm 11.16.0 presentes en el entorno (2026-12-15). Se usan scripts de `npm`/`node`, sin descargar dependencias. Si alguna construcción de TypeScript no es compatible con la ejecución nativa de Node 26 (p. ej. sintaxis que requiere transformación como `enum` o `namespace`), se resuelve con sintaxis compatible o se propone alternativa con ADR, sin instalar paquetes.
- **Relación con ADR-0001:** para la fase (b), esta decisión sustituye la elección de pnpm workspaces, Zod y Vitest de [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md) §4–§6 por npm workspaces, validación de contrato sin dependencias externas y `node:test`. El destino de escritorio (Tauri 2 + React + TypeScript + Vite; Three.js/R3F para 3D) y el núcleo puro (sin React, DOM, Three.js, Tauri ni red) no cambian. La enmienda formal de ADR-0001 se registra al integrar este ADR.
- El pack BRZ puede usarse como fixture en (b) aunque esté en `draft` (autoría, consulta y pruebas de compilador/motor, ADR-0007 §2); las sesiones de alumno requieren pack `validated` y procedimiento `validated`/`executable: true` (S-04, ADR-0002).
- Los eventos y el feedback del núcleo se escriben en español; los errores del compilador son accionables (qué falta, dónde y por qué).

### 7. Consecuencias, riesgos y seguimiento

**Positivas**

- Desbloquea el MVP con datos reales citados por página (aceite y filtro del BRZ 2020) sin contaminar la unidad real ni falsear `applies_to_unit`.
- El GT86 real y su pack quedan honestos y congelados; su G0 sigue PARTIAL sin bloquear la vía BRZ.
- El núcleo y el compilador nacen agnósticos del vehículo y se prueban con dos packs (BRZ y GT86), lo que prepara la plataforma multi-vehículo.
- La ingesta de manuales queda diseñada con política de fuentes, procedencia y licencia antes de escribir una línea, evitando copias no autorizadas.
- Sin dependencias externas en la fase (b): arranque inmediato con Node 26, sin esperar autorización del toolchain Rust/Tauri ni instalar paquetes.

**Negativas y riesgos**

- **Licencia externa de S-011:** la declaración del usuario cubre solo el uso interno; cualquier distribución, publicación, comercialización o instalador público requiere licencia verificada o autorización que la acredite. R-1 no es una licencia y este ADR no es asesoría legal. Mitigación: uso interno/local, R-1 visible, sin PDF en repo/pack/instalador y resolver la licencia antes de cualquier salida externa.
- **Rótulo de mercado:** el mercado EE. UU. no está confirmado en el ejemplar; la cautela sigue en `conditions.reservation`. Sin evidencia (G0-BRZ-02), G0-BRZ no se cierra.
- **Datos aún bloqueados:** sin fuente aplicable para puntos de soporte con soportes de gato (S-011 los omite, p. 4) y sin revisar LU-2, la secuencia de vaciado/instalación del tapón y las precondiciones de arranque, G0-BRZ no se cierra y `maint.oil_and_filter` sigue en `draft`/`executable: false` (gate S-02 fail-closed). Si esas fuentes no se consiguen, se mantiene el bloqueo y se reduce el alcance (biblioteca/consulta); nunca se asumen valores.
- **Brecha de toolchain Rust/Tauri:** la fase (c) depende de instalar Rust, Visual Studio Build Tools y WebView2, no autorizado todavía. Mitigación: (a), (b) y (d) no lo necesitan; el núcleo y el compilador se prueban con `node:test`; la UI/escritorio espera autorización.
- **Confusión BRZ↔GT86:** el BRZ pasa a ser «modelo de trabajo inicial» y podría leerse como «el coche del usuario». Mitigación: el aviso persistente sigue (no es tu GT86, sin equivalencia técnica), packs separados, R-1 y revisión QA.
- **Ingesta desde internet:** riesgo de colar copias no autorizadas, ediciones equivocadas o documentos no confiables. Mitigación: política de fuentes §5.1, ficha §5.2, candidatos `unverified` con localización, verificación QA y prohibición expresa de copias no autorizadas.
- **Congelación del GT86:** riesgo de reactivaciones informales. Mitigación: cualquier cambio en `toyota-gt86-zn6` o uso de datos del BRZ en él exige ADR y, para `verified`, el protocolo de equivalencia de ADR-0007 (no concedido).
- **Desviación de la planificación:** la hoja de ruta vigente está escrita para el GT86; mientras Mavis no integre este ADR en `docs/00`, `docs/03`, `docs/04` y `docs/08`, hay riesgo de instrucciones contradictorias.

**Seguimiento:** ver «Pendientes» (numerados y con responsable).

## Alternativas consideradas

- **Seguir esperando al manual europeo del GT86 para todo el MVP:** rechazado. Mantiene bloqueado el desarrollo y no hay acceso a toyota-tech.eu por ahora; el GT86 real se aparca y su G0 sigue PARTIAL sin bloquear la vía BRZ.
- **Usar el pack BRZ como si fuera el pack GT86 o fusionar perfiles/unidades:** rechazado. Falsearía la aplicabilidad y el `verified` (S-01, S-05) y contradice ADR-0007.
- **Completar los datos del BRZ con RM2760U u otras copias no autorizadas:** rechazado. Copia no autorizada, de otro mercado y sin Brembo; prohibido por AGENTS.md §3.6 y la política de fuentes.
- **Declarar equivalencia BRZ↔GT86:** rechazado (ADR-0007; piloto PARTIAL); exigiría su propio protocolo con fuente aplicable y no se concede.
- **Cambiar el esquema v0.1 ahora** (multi-vehículo, procedencia/licencia): rechazado. v0.1 ya admite varios packs con IDs locales; los cambios van por ADR de esquema v0.2 con migración.
- **Escribir el núcleo con lógica específica del BRZ para acelerar:** rechazado. Rompería la neutralidad de vehículo y la plataforma multi-vehículo; corregirlo después cuesta más.
- **Empezar por la ingesta multi-modelo o la captura de internet:** rechazado para ahora. La prioridad del usuario es «BRZ 2020: G0 y núcleo»; la ingesta se implementa en la fase (d).
- **Instalar dependencias (pnpm, Zod, Vitest) o el toolchain Rust/Tauri para arrancar:** rechazado en esta fase. Sin autorización de instalación de software y con Node 26, `node:test` y npm workspaces basta para (b).
- **Permitir la captura de cualquier PDF de internet sin comprobar licencia:** rechazado. Solo fuentes oficiales o abiertas; las aportadas por el usuario, con declaración y R-1.
- **Guardar los manuales completos en el repositorio o en el pack:** rechazado. Biblioteca local privada; en repo/pack solo resúmenes con cita (07 §7).

## Reglas verificables

1. `vehicle-packs/toyota-gt86-zn6/` no se modifica ni se borra: sus 5 archivos conservan su contenido (hashes de la revisión de cierre), valida con 0 errores contra el esquema v0.1, `S-011` sigue con `applies_to_unit: false` y 0 specs del pack la citan; su G0 real sigue PARTIAL y no se declara equivalencia BRZ↔GT86.
2. `vehicle-packs/subaru-brz-zc6-2020/` es el pack principal y modelo de trabajo inicial; G0-BRZ solo se declara cerrada cuando el Verificador emite PASS de G0-BRZ y Mavis lo registra. Ningún cambio de `pack.status`, `procedure.status` o `executable` a `validated`/`true` se hace sin informe del Verificador (el pack no se autopromociona).
3. Los criterios G0-BRZ-01…G0-BRZ-10 se comprueban uno a uno con evidencia. Mientras no exista una spec `lift.support_points.*` en `verified` y aplicable, `vehicle.supported_on_jack_stands` no se activa y `maint.oil_and_filter` no es ejecutable (S-02, `E-SAFETY-GATE`).
4. `sim-core`, `pack-compiler` y `diag-engine` no contienen identificadores, valores, páginas, marcas ni lógica específicos de BRZ, GT86 ni de ningún vehículo; se prueba con fixtures de los dos packs y con una comprobación de términos prohibidos en `packages/`.
5. Todo bundle y toda sesión operan sobre un único `pack_id` + `pack_version` + `pack_hash`; ninguna `@spec`, `source_refs`, precondición o binding cruza de pack; las citas cruzadas son solo documentales con `pack_id` + `source_id`.
6. El esquema v0.1 ([vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json), [docs/schemas/README.md](../schemas/README.md)) y los códigos `E-*` no cambian por este ADR; la ingesta y la procedencia/licencia estructuradas entran por ADR de esquema v0.2 con migración.
7. La regla del aviso persistente de ADR-0007 §5 sigue vigente: el aviso es dato del pack, no se codifica en `sim-core` y, para G0-BRZ, su mecanismo es verificable en metadatos, bundle y artefactos de checklist/informe.
8. Ningún manual completo ni PDF de fuente se copia al repositorio, al pack o al instalador: biblioteca local privada; solo resúmenes originales, valores y citas breves con localización; el compilador mantiene `E-PRIVACY`.
9. Ninguna fuente entra sin ficha de procedencia (origen, fecha, hash, nivel de revisión, licencia/permisos, aplicabilidad y reservas); solo se capturan de internet fuentes oficiales o abiertas; las aportadas por el usuario exigen declaración de procedencia legítima y autorización de uso registradas; están prohibidas las copias no autorizadas (p. ej. RM2760U).
10. En la fase (b), `packages/pack-compiler` y `packages/sim-core` se ejecutan y prueban con Node 26, TypeScript nativo, `node:test` y npm workspaces, sin dependencias externas ni instalación de paquetes; el núcleo no accede a red.
11. Brembo y frenos siguen pospuestos a G2, no revisados y sin uso; 6MT y otros trabajos del BRZ quedan fuera de la primera vertical; la validación en coche real del GT86 queda pospuesta.
12. La captura/ingesta de manuales es una herramienta separada de la biblioteca (fase (d)); no forma parte de `sim-core` ni de `pack-compiler` y no se implementa en esta fase.

## Pendientes

1. **Soportes de gato (G0-BRZ-05):** localizar fuente oficial aplicable al BRZ 2020 EE. UU. que documente puntos de soporte con soportes de gato (S-011 los omite, p. 4), registrarla, crear la spec `lift.support_points.*` y someterla a QA. (Archivista + QA)
2. **Secuencia y LU-2 (G0-BRZ-06):** revisar en S-011 (pp. 1178–1180 y sección LU-2) o en fuente aplicable la secuencia de vaciado/instalación del tapón, la comprobación de nivel LU-2 y las precondiciones de arranque/comprobación de fugas; registrar páginas y pasos. (Archivista + QA)
3. **Identidad y mercado con evidencia (G0-BRZ-02):** confirmar el rótulo de mercado EE. UU. en el ejemplar o en ficha/registro oficial con URL y fecha; obtener página para ZC6, primera generación, 1998 cc, tipo constructivo y tracción, o declararlos como no acreditados por S-011 con cautela. (Archivista + QA)
4. **Registrar la declaración de uso interno de S-011 (G0-BRZ-04):** hacer constar en `sources.yaml`/README del pack, sin alterar R-1, que el usuario declaró el 2026-12-15 la procedencia legítima y autorizó el uso interno en el proyecto (declaración del usuario, no verificada; la licencia sigue pendiente para uso externo). (Archivista, con visto bueno de QA)
5. **Procedimiento estructurado, estados y 2D (G0-BRZ-07):** redactar `procedures/` en YAML (`Procedure`/`Step`), `states.yaml`, bindings `schematic_2d`, wireframe/contrato 2D y asset SVG original con licencia registrada. (Archivista + Diseñador de Taller 3D + Arquitecto para el contrato)
6. **Mecanismo del aviso persistente verificable (G0-BRZ-08):** contrato de ubicaciones, aviso como dato en el bundle, generador de checklist/informe que lo incluya y prueba automática que falle si falta. (Arquitecto + Diseñador de Taller 3D)
7. **Piezas OEM, plan/intervalo/recordatorio y tolerancias:** obtener catálogo/plan oficiales aplicables o mantenerlos bloqueados y fuera de pasos ejecutables; si un paso los exige, pasan a bloqueantes. (Archivista)
8. **Integración documental por Mavis:** actualizar [00-resumen-ejecutivo.md](../00-resumen-ejecutivo.md), [03-arquitectura.md](../03-arquitectura.md) (§3, §5.1, §9, §12, §13), [04-hoja-de-ruta.md](../04-hoja-de-ruta.md), [08-backlog-mvp.md](../08-backlog-mvp.md), [docs/fuentes.md](../fuentes.md) (S-011 y nota de encuadre), [06-documentacion-gt86.md](../06-documentacion-gt86.md) y `AGENTS.md`/`README.md` si procede, con ADR-0008 en la tabla de ADR y la distinción pack principal / GT86 congelado. (Mavis)
9. **Redacción literal del aviso y metadatos del pack:** actualizar de «modelo de referencia provisional» a «modelo de trabajo inicial» manteniendo íntegras todas las cautelas (no es tu GT86, sin equivalencia técnica, uso interno/local, R-1), cuando QA lo valide. (Archivista + Mavis)
10. **Enmienda de ADR-0001 (toolchain de la fase (b)):** reflejar npm workspaces, validación sin dependencias externas y `node:test` en lugar de pnpm, Zod y Vitest para el núcleo y el compilador durante la fase (b); el resto del stack no cambia. (Arquitecto + Mavis)
11. **Implementar (b):** `packages/pack-compiler` y `packages/sim-core` sin dependencias externas, con el BRZ como fixture principal y el GT86 congelado como fixture de regresión y aislamiento; pruebas, replay y QA. (Arquitecto)
12. **Fase (c):** visor 2D, UI y escritorio Tauri cuando el usuario autorice Rust/Tauri; informe y checklist exportables. (Diseñador de Taller 3D + Mavis)
13. **Fase (d) e ingesta:** herramienta de biblioteca local privada, ficha de procedencia/licencia, extractor de candidatos, ADR de esquema v0.2 con migración y primeros packs adicionales. (Arquitecto + Archivista + QA)
14. **Posposiciones registradas:** G2 Brembo/frenos; G4 validación en el GT86 real; manual europeo del GT86; OBD real; copiloto IA; 3D. Sin fecha comprometida.

## Cuestiones para la revisión QA

1. **G0-BRZ-02 (identidad y mercado):** ¿se exige evidencia documental (rótulo en el ejemplar o ficha/registro oficial con URL y fecha) como criterio bloqueante, o basta la cautela registrada en `conditions.reservation` para uso interno? Este ADR fija lo primero.
2. **G0-BRZ-04 (declaración de uso interno):** ¿es suficiente registrar la declaración del usuario de 2026-12-15 (procedencia legítima y autorización de uso interno) con declarante, fecha y texto, sin verificación independiente, para G0-BRZ interno? ¿Se requiere algún documento adicional?
3. **G0-BRZ-08 (aviso persistente):** ¿es admisible verificar el mecanismo en las fases (a)/(b) a nivel de metadatos, bundle y artefactos de checklist/informe con prueba automática, dejando la comprobación visual en UI para la fase (c)?
4. **Vigencia de las 11 specs condicionadas:** al pasar de G0-ref a G0-BRZ, ¿se mantienen las 11 specs `verified` condicionadas (R-1 + cautela de mercado) tal cual, o la nueva declaración del usuario exige re-revisión del dictamen R-1?
5. **Redacción del aviso:** ¿qué texto exacto debe sustituir a «Modelo de referencia provisional…» en el aviso persistente y en los metadatos del pack para reflejar «modelo de trabajo inicial» sin perder ninguna cautela? ¿Debe hacerse antes o después del PASS de G0-BRZ?
6. **Transición de estado del pack:** ¿se confirma que un PASS de G0-BRZ no promueve por sí solo el pack a `review`/`validated` ni el procedimiento a `executable: true`, y que esa promoción requiere veredicto separado del Verificador según ADR-0002/ADR-0003?
7. **Enmienda de ADR-0001:** ¿basta la regla 10 y la nota de §6 de este ADR, o QA exige enmienda formal de ADR-0001 antes de implementar (b)?

## Trazabilidad

- [Informe QA de cierre de la revisión del pack de referencia BRZ 2020, correcciones, ADR-0007 e integración documental (2026-12-15)](../reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md): PARTIAL sin P0/P1/P2 abiertos; G0-ref PARTIAL (§6.1: R-1 condicional, mercado sin confirmar, datos críticos bloqueados, procedimiento y bindings inexistentes, regla 7 no verificable); G0 real PARTIAL sin cambio (§6.2); P3-N1…P3-N4 corregidos después.
- [Informe QA de la revisión del pack de referencia BRZ 2020 y ADR-0007 (2026-12-15)](../reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md): dictamen R-1 admisible con condiciones; promoción condicionada 11/11; P2-1, P2-2, P3-1 y P3-2.
- [Informe QA G0 del pack GT86 (2026-12-15)](../reviews/2026-12-15-g0-revision-om18092s.md): G0 = PARTIAL; 9 specs `verified` con reserva P2-1; 8 `unverified`.
- [Informe QA del piloto de aceite y equivalencia de plataforma (2026-12-15)](../reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md): no admisibilidad de S-011/RM2760U en el pack GT86; requisitos de una futura equivalencia; procedencia de S-011; gates de elevación y arranque.
- [ADR-0007](ADR-0007-modelo-de-referencia-provisional-brz-2020.md) (modelo de referencia provisional BRZ 2020, reglas verificables 1–9, R-1, G0-ref, retirada), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md) (contrato v0.1, versionado, migraciones, `pack_id`/`pack_hash`), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md) (motor fail-closed, gate S-02, `lift.support_points.*`, replay), [ADR-0004](ADR-0004-visores-2d-3d-y-bindings.md) (bindings 2D obligatorios, assets con licencia), [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md) (núcleo puro, stack), [ADR-0006](ADR-0006-copiloto-ia-de-biblioteca.md) (citas y resúmenes).
- [docs/schemas/README.md](../schemas/README.md) y [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json): contrato v0.1, códigos `E-*`, estados.
- [03-arquitectura.md](../03-arquitectura.md) §3, §4, §5, §8, §9, §10, §12, §13; [04-hoja-de-ruta.md](../04-hoja-de-ruta.md); [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (S-01, S-02, S-04, S-05, S-11), §5, §7, §8; [08-backlog-mvp.md](../08-backlog-mvp.md); [docs/fuentes.md](../fuentes.md).
- Packs: [README del pack BRZ](../../vehicle-packs/subaru-brz-zc6-2020/README.md), [pack.yaml](../../vehicle-packs/subaru-brz-zc6-2020/pack.yaml), [sources.yaml](../../vehicle-packs/subaru-brz-zc6-2020/sources.yaml), [procedimiento BRZ](../../vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md); [pack.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml), [sources.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/sources.yaml), [README del GT86](../../vehicle-packs/toyota-gt86-zn6/README.md).

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §3, §4, §5, §9, §10, §12, §13.
- [04-hoja-de-ruta.md](../04-hoja-de-ruta.md) §2, §3, §4, §8, §9.
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3, §5, §7, §8.
- [08-backlog-mvp.md](../08-backlog-mvp.md).
- [docs/schemas/README.md](../schemas/README.md) y [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json).
- [docs/fuentes.md](../fuentes.md).
- [2026-12-15-g0-revision-om18092s.md](../reviews/2026-12-15-g0-revision-om18092s.md), [2026-12-15-piloto-aceite-equivalencia-plataforma.md](../reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md), [2026-12-15-pack-referencia-brz-2020-adr-0007.md](../reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md) y [2026-12-15-pack-referencia-brz-2020-revision-cierre.md](../reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md).
- [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md), [ADR-0004](ADR-0004-visores-2d-3d-y-bindings.md), [ADR-0005](ADR-0005-obd-ii-real-solo-lectura.md), [ADR-0006](ADR-0006-copiloto-ia-de-biblioteca.md) y [ADR-0007](ADR-0007-modelo-de-referencia-provisional-brz-2020.md).
- [pack.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/pack.yaml), [vehicle.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml), [sources.yaml del BRZ](../../vehicle-packs/subaru-brz-zc6-2020/sources.yaml), [README del pack BRZ](../../vehicle-packs/subaru-brz-zc6-2020/README.md) y [procedimiento BRZ](../../vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md).
- [pack.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml), [sources.yaml del GT86](../../vehicle-packs/toyota-gt86-zn6/sources.yaml) y [README del GT86](../../vehicle-packs/toyota-gt86-zn6/README.md).
