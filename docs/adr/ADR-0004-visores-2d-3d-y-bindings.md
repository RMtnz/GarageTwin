# ADR-0004 · Visor 2D obligatorio y visor 3D progresivo enlazado por `visual_bindings`

- **Estado:** Aceptada — 2026-12-15; implementación pendiente.
- **Enmienda 2026-12-15 (revisión QA Q-08):** los patrones de `asset` de `schematic_2d` y `model_3d` solo admiten rutas relativas bajo `assets/` sin segmentos `..` ni `//`. Informe: [revisión del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md).
- **Fecha:** 2026-12-15
- **Ámbito:** `packages/viewer-2d`, `packages/viewer-3d`, `apps/desktop` (presentación) y contrato de bindings del pack.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §1, §6, §9, §11; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md); [docs/schemas/README.md](../schemas/README.md); [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md); [ADR-0003](ADR-0003-motor-determinista-fail-closed.md); [revisión QA del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) (Q-08).

## Contexto

El activo diferencial de GarageTwin es el Vehicle Pack fiable y el motor determinista, no el modelo 3D. El visor 2D esquemático debe funcionar siempre y el 3D es una proyección enlazada por identificadores estables que puede desactivarse sin perder funcionalidad. El MVP no usa física de cuerpo rígido y los objetivos de rendimiento aún no se han medido. Además, los assets 3D requieren licencia y origen registrados, y el presupuesto/licencia de assets está abierto ([03-arquitectura.md](../03-arquitectura.md) §13).

## Decisión

1. **2D obligatorio y base funcional.** Todo paso ejecutable debe declarar `visual_bindings.schematic_2d` con `asset` (SVG bajo `assets/`) y `node_id`. El visor 2D renderiza el SVG esquemático con resaltado, contorno, etiquetas y estados del objetivo (`locked`, `available`, `active`, `done`, `failed`, `blocked`, `skipped`) y es el fallback permanente. Un paso sin binding 2D para su objetivo es `E-VISUAL-2D` (error de compilación).
2. **3D progresivo y opcional por `visual_bindings`.** `visual_bindings.model_3d` es opcional: `asset` (GLB bajo `assets/`), `node_id`, `clip?` e `illustrative?` (booleano). Las escenas GLB se organizan por subconjunto (p. ej. lubricación, freno delantero), no como un coche completo con detalle innecesario, y se cargan bajo demanda. El mapeo de nodos y clips vive en el pack, no en el código del visor.
3. **Los IDs de simulación no dependen de mallas ni nodos 3D.** Los identificadores de dominio (pasos, piezas, estados, specs) son estables y viven en el pack; el visor se enlaza mediante `visual_bindings`. Renombrar un nodo de malla o retirar un GLB no cambia IDs de dominio ni reglas; solo afecta al binding 3D.
4. **Los visores no contienen reglas de dominio.** No validan acciones, no calculan specs, no aplican efectos ni deciden seguridad. Reciben el estado y los bindings y presentan; la validez la decide `sim-core` ([ADR-0003](ADR-0003-motor-determinista-fail-closed.md)).
5. **Animaciones ilustrativas etiquetadas.** Los clips cortos de extracción/instalación o resaltado que no deriven de documentación se marcan con `illustrative: true` y se muestran como ilustrativos. No simulan física de fluidos ni deformaciones con precisión ingenieril.
6. **Sin física de cuerpo rígido en el MVP.** Las acciones son discretas y autoradas. Si en el futuro se añade física (p. ej. piezas sueltas), será un módulo visual opcional que no cambia reglas de seguridad ni requisitos del pack.
7. **Degradación automática a 2D.** Si el módulo 3D está desactivado, el binding 3D falta o es inválido (`E-VISUAL-3D`, aviso en modo 2D), el asset no carga o el rendimiento cae por debajo del umbral configurado, la UI usa el visor 2D sin bloquear la sesión ni la validación de acciones. Un error 3D nunca es un bloqueo de dominio.
8. **Contrato de bindings v0.1** (esquema [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json), `$defs/VisualBinding`):
   ```yaml
   visual_bindings:
     schematic_2d:
       asset: "assets/example-part.svg"
       node_id: "example_part"
     model_3d:                      # opcional
       asset: "assets/example-part.glb"
       node_id: "EXAMPLE_Part"
       clip: "install"
       illustrative: true
   ```
   El 2D es obligatorio; `model_3d` es opcional. Los nodos SVG y GLB se resuelven contra el asset; si no existen, `E-VISUAL-2D` (error) o `E-VISUAL-3D` (aviso en modo 2D; error si el módulo 3D se declara activo). Los patrones de `asset` del esquema son `^assets/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*\.svg$` (2D) y `…\.glb$` (3D): rutas relativas a `assets/`, con segmentos de directorio `[A-Za-z0-9_-]+` y nombre de archivo `[A-Za-z0-9][A-Za-z0-9._-]*`; quedan prohibidos los segmentos `..` y `//` (p. ej. `assets/a/../../x.svg` o `assets/sub/../evil.glb` se rechazan en el esquema).
9. **Licencias y derechos de autor.** Todo asset (SVG, GLB, miniaturas) necesita origen, autor, licencia y permisos de uso/derivados registrados; un asset sin registro es `E-LICENSE` (error). Prohibido extraer modelos de videojuegos, renders de terceros o catálogos sin permiso. Los assets se cargan del pack local, sin CDN ni red.
10. **Cámara, accesibilidad y controles.** Órbita, zoom, foco en el objetivo, vista explosiva si el asset la soporta y botón "centrar en el paso"; todos los controles accesibles por teclado. El 2D cumple contraste, foco visible y zoom 200 % (axe + revisión manual).
11. **Objetivos de rendimiento (no medidos aún).** Ventana usable en menos de 3 s en un portátil de referencia; subconjunto 3D listo en menos de 2 s; 60 fps a 1080p con GPU integrada; degradación automática a 2D si se cae por debajo del umbral configurado. Se medirán con benchmark antes de G2; este ADR no afirma que se cumplan.

## Alternativas consideradas

- **Solo 3D:** descartado; ata la funcionalidad al presupuesto/licencia de assets y a un WebView con buen rendimiento; el 2D es obligatorio y siempre disponible.
- **Coche completo modelado en detalle:** descartado para el MVP; escenas GLB por subconjunto cargadas bajo demanda.
- **Usar nombres de mallas/nodos como IDs de dominio:** descartado; acopla reglas y datos al asset 3D y rompe la regla 6 de [AGENTS.md](../../AGENTS.md).
- **Motor de física de cuerpo rígido en el MVP:** descartado; acciones discretas autoradas; física futura solo como módulo visual opcional.
- **Lógica de habilitación/bloqueo en el visor:** descartado; los visores solo pintan el estado que devuelve `sim-core`.
- **Cargar modelos o texturas desde red:** descartado por local-first, CSP estricta y derechos de autor.

## Consecuencias

**Positivas**

- La vertical slice 2D puede construirse y probarse sin esperar assets 3D ni decidir su licencia.
- Los bindings 3D son incrementales, sustituibles y no afectan al dominio ni al replay.
- Seguridad y derechos de autor quedan ligados al compilador (`E-VISUAL-2D`, `E-VISUAL-3D`, `E-LICENSE`).

**Negativas y riesgos**

- Mantener dos vistas (SVG y GLB) y sus bindings sincronizados con el pack exige disciplina de assets y licencias.
- Los objetivos de rendimiento pueden no cumplirse en equipos con GPU integrada; el umbral de degradación debe configurarse al medir.
- Sin física, algunas acciones pueden verse menos realistas; se comunica que las animaciones son ilustrativas.

## Reglas verificables

1. Todo `Step` compilado tiene `visual_bindings.schematic_2d` con `asset` y `node_id` existentes; si falta → `E-VISUAL-2D` y el pack no es ejecutable.
2. Un binding `model_3d` a nodo, asset o clip inexistente produce `E-VISUAL-3D` (aviso en modo 2D; error si el 3D está activo) y la sesión sigue funcionando en 2D.
3. Todo asset referenciado tiene entrada de licencia y origen registrados; si no → `E-LICENSE`.
4. Los paquetes `viewer-2d` y `viewer-3d` no importan `sim-core` ni contienen reglas de seguridad, resolución de specs ni aplicación de efectos (prueba de frontera).
5. Existe una prueba de fallback: desactivar el 3D, romper un binding 3D o simular caída de rendimiento mantiene el flujo 2D completo y las mismas decisiones de sesión.
6. Los controles de cámara y foco son operables por teclado y el 2D pasa axe sin violaciones críticas.
7. Antes de G2 existe un benchmark reproducible que mide arranque de ventana, carga de subconjunto 3D y fps, y activa la degradación a 2D por debajo del umbral configurado.
8. Toda ruta `asset` de un binding es relativa a `assets/`, sin segmentos `..` ni `//`, con extensión `.svg` (2D) o `.glb` (3D); el esquema rechaza cualquier otra ruta (fixtures `assets/a/../../x.svg` y `assets/sub/../evil.glb` rechazados; `assets/lubrication.svg` y `assets/gt86-lubrication.glb` aceptados) y el compilador no resuelve rutas fuera de `assets/`.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §6 (visores 2D y 3D, contrato de bindings, física, rendimiento), §9 (dependencias permitidas), §11 (pruebas de contrato de visores), §12.
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §7 (derechos de autor, licencias y marcas).
- [docs/schemas/README.md](../schemas/README.md) — `VisualBinding`, `E-VISUAL-2D`, `E-VISUAL-3D`, `E-LICENSE`.
- [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) — `$defs/VisualBinding`, `visualBinding2d`, `visualBinding3d`.
- [ejemplo-procedimiento-ilustrativo.yaml](../schemas/ejemplo-procedimiento-ilustrativo.yaml) — ejemplo ficticio de bindings 2D/3D.
- [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md).
- [2026-12-15-esquema-v0.1-adr-revision.md](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) — hallazgo Q-08 (rutas de asset sin `..` ni `//`).
