# G1 · Registro de las sesiones internas de prueba (criterios humanos 1 y 5)

> **Cierre de G1 (2026-12-19, ~16:00 CET):** el propietario declaró el 2026-12-19 (~15:48 CET) que los criterios humanos 1 y 5 están **realizados por humanos** y que las pruebas han sido **satisfactorias**; no notificó errores críticos de seguridad no advertidos. Con ello **G1 queda cerrada**: el resto de criterios técnicos ya estaban cubiertos y verificados (`docs/04-hoja-de-ruta.md` §4 y §10; `docs/08-backlog-mvp.md` GT-066). Las filas de sesiones, las fricciones y los exports privados quedan en poder del propietario y no se reproducen en el repositorio; la evidencia de cierre registrada aquí es la declaración expresa del propietario.

Plantilla y criterios para documentar las **sesiones internas** que cierran la puerta **G1 · Primera vertical slice** del modo guiado de cambio de aceite y filtro. Es la evidencia que falta: los criterios técnicos están cubiertos y verificados por QA (informe de verificación independiente en navegador con Playwright, 2026-12-18, PASS con reserva, 0 P0/P1/P2), y de G1 solo quedan abiertos los criterios humanos.

## Qué exige G1 (criterios humanos)

- **Criterio 1:** una persona completa el cambio de aceite y filtro de principio a fin en modo guiado **sin ayuda externa** (sin manuales, vídeos, otra persona ni internet; se permite la ayuda propia de la aplicación, «?», «Ver fuente» y el aviso de par si aparece).
- **Criterio 5:** al menos **3 sesiones internas** de prueba; ningún error crítico de seguridad no advertido; fricciones principales corregidas.

Los demás criterios de G1 (gates con prueba automática, specs críticas verificadas con fuente visible, replay determinista, PASS de QA en fuentes/seguridad/consistencia, informe exportable comprensible) ya están cubiertos en lo técnico por QA.

## Cómo preparar cada sesión

1. Arrancar la app local desde la raíz del workspace: `npm run ui` (equivale a `node apps/desktop/server.ts`) y abrir `http://127.0.0.1:4173/`. El servidor escucha solo en `127.0.0.1`.
2. Elegir el pack: **GT86** (`http://127.0.0.1:4173/?pack=toyota-gt86-zn6`, 23 pasos) o **BRZ** (`?pack=subaru-brz-zc6-2020`, 24 pasos). Lo natural es usar el GT86, que es la unidad del propietario; el criterio no fija cuál.
3. Trabajar en modo juego con una sesión nueva; si se recarga la página, la sesión se restaura.
4. Al completar (o si se interrumpe), usar **«Exportar informe (Markdown)»** y **«Exportar checklist (JSON)»** y guardarlos en una carpeta local privada, por ejemplo `C:\Users\usuario\Documents\GarageTwin\privado\GT86\sesiones-g1\` (no dentro de `docs/`, `vehicle-packs/` ni `visual/`; sin VIN ni matrícula; estos datos personales no entran en el repositorio).
5. Anotar abajo, en el mismo día de la sesión, las fricciones y cualquier aviso que falte, sea confuso o engañoso.

## Hoja de registro (rellenar una fila por sesión)

| Sesión | Fecha y hora (CET) | Pack | ¿Completada? (pasos N/N) | ¿Ayuda externa? | Tiempo aprox. | Consultas de ayuda en la app | Errores críticos de seguridad no advertidos | Fricciones principales (nº) | Export guardado (sí/no) |
|---|---|---|---|---|---|---|---|---|---|
| 1 |  |  |  |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |  |  |  |
| 3 |  |  |  |  |  |  |  |  |  |

**Qué es un error crítico de seguridad no advertido:** la app permite hacer algo peligroso (o incompatible con las precondiciones del procedimiento) sin bloquear ni avisar, o da una instrucción de seguridad incorrecta o engañosa. Se registra en la sesión y se comunica ese mismo día a Mavis para que QA lo valore antes de seguir. Las dudas de manejo, textos confusos, encuadres incómodos o clics incómodos son **fricciones**, no errores críticos de seguridad.

## Fricciones por sesión (copiar el bloque para cada una)

- **ID / sesión:** S1-F1
- **Paso o momento:** (nº de paso y nombre; p. ej. paso 11, apretar unión)
- **Qué ocurrió:** (descripción breve y verificable)
- **Impacto:** (bloquea el avance / retrasa / confusión menor / cosmético)
- **Corrección propuesta:** (si la hay; si no, en blanco)
- **Estado:** abierta / corregida / aceptada como limitación
- **Evidencia:** (ruta local de captura o export; nunca en el repositorio si contiene datos personales)

## Cierre de G1

Cuando haya ≥3 sesiones registradas sin errores críticos de seguridad no advertidos y las fricciones principales estén corregidas (y re-verificadas si tocan código), Mavis y el Verificador de Seguridad y Calidad añaden la addenda de cierre de G1 en la hoja de ruta (§10) y en el backlog (GT-066), citando este registro y los exports privados. Hasta entonces, G1 sigue abierta solo por estos criterios humanos.
