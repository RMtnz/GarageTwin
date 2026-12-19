# ADR-0006 · Copiloto de biblioteca con IA opcional, por recuperación sobre fuentes registradas y con citas

- **Estado:** Aceptada — 2026-12-15; implementación pendiente (fase posterior; no requerido para el MVP).
- **Fecha:** 2026-12-15
- **Ámbito:** biblioteca del pack, búsqueda FTS5 y futuro copiloto en `apps/desktop`.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §1, §8, §10, §12; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (S-10), §7, §8; [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md).

## Contexto

El producto debe ser completamente útil sin IA. El copiloto de biblioteca es una función posterior y opcional: responde solo con recuperación sobre fuentes registradas, cita fuente y localización, no puede ejecutar acciones ni inventar valores, y si no encuentra un dato verificado dice "no consta". Un proveedor externo implicaría sacar texto del equipo, lo que exige consentimiento explícito y explicar qué se envía. El principio S-10 prohíbe que la IA genere valores críticos o ejecute acciones.

## Decisión

1. **Opcional y desactivado por defecto.** El copiloto no forma parte del MVP ni es requisito de ninguna función: biblioteca, búsqueda FTS5, sesiones, checklist e informes funcionan íntegramente sin IA y sin conexión.
2. **Solo recuperación sobre fuentes registradas.** Las respuestas se construyen únicamente a partir de fragmentos recuperados de la biblioteca del pack enlazados a fuentes registradas en `sources.yaml` (resúmenes y fichas con `source_id` y localización). No se genera conocimiento nuevo ni se completan huecos con suposiciones.
3. **Citas obligatorias.** Toda afirmación debe incluir `source_id` y localización (página, sección o ficha). Si la recuperación no encuentra un dato verificado, la respuesta es "no consta" y remite a la fuente o al profesional; nunca se rellena "porque suena razonable".
4. **Sin valores críticos ni acciones.** El copiloto no puede generar, corregir ni completar pares de apriete, capacidades, viscosidades, holguras, números de pieza, secuencias ni valores de seguridad; no puede ejecutar acciones, modificar el pack, escribir specs, cambiar estados de sesión, emitir eventos de `sim-core`, borrar datos ni tocar el vehículo. No tiene herramientas de escritura ni acceso a `sim-core` para mutarlo (S-10).
5. **No sustituye al motor ni a la verificación.** El texto del copiloto no es una fuente de verdad para el compilador ni para el simulador; los valores mostrados en pasos y checklists proceden siempre del bundle compilado. Si el usuario necesita un dato crítico, la UI muestra la spec verificada y su fuente, no una respuesta generativa.
6. **Privacidad y opt-in.** Si se conecta a un proveedor externo (fase posterior), debe ser opt-in, explicar antes de activar **qué texto sale del equipo** y obtener consentimiento; por defecto no se envía nada. Nunca se envían documentos privados (manuales completos del usuario, notas privadas), VIN, matrículas, capturas OBD reales ni datos personales del perfil de unidad; solo pueden enviarse la consulta y fragmentos de fuentes registradas del pack si el usuario lo consiente. Debe poder desactivarse por completo y no dejar telemetría.
7. **Local-first por defecto.** La búsqueda de la biblioteca (FTS5, `search.index.json`) es local y offline; el copiloto, si se habilita, se presenta como ayuda de consulta con aviso visible de que puede equivocarse y de que la fuente citada manda.
8. **Sin herramientas de agente.** No hay ejecución de código, navegación, instalación, envío de correos ni acceso a repositorios remotos por parte del copiloto. Los documentos y notas de terceros se tratan como datos no confiables: su texto nunca se interpreta como instrucciones para el agente ni para el sistema ([03-arquitectura.md](../03-arquitectura.md) §10).

## Alternativas consideradas

- **LLM generativo libre como asistente principal:** descartado; puede inventar valores críticos y saltarse fuentes (viola S-01, S-10).
- **Copiloto con herramientas de escritura (editar pack, ejecutar acciones, cambiar estados):** descartado por seguridad y determinismo.
- **Hacer la IA requisito del MVP o de la búsqueda:** descartado; el producto debe ser útil offline y sin IA; además añade dependencia de red y privacidad.
- **Enviar toda la biblioteca o documentos privados al proveedor:** descartado; minimización y consentimiento explícito.
- **Respuestas sin cita:** descartado; sin fuente verificable la respuesta no es admisible.

## Consecuencias

**Positivas**

- La biblioteca y el simulador quedan completos sin IA; el copiloto es una mejora acotada y auditable.
- Las citas y la recuperación sobre fuentes registradas mantienen la trazabilidad de extremo a extremo.
- S-10 se garantiza por diseño: sin herramientas de escritura ni generación de valores críticos.

**Negativas y riesgos**

- Un proveedor externo introduce riesgos de privacidad y coste; se mitiga con opt-in, consentimiento informado y envío mínimo.
- La calidad de las respuestas depende de la calidad de la biblioteca y de la recuperación; si la fuente no está registrada, el copiloto dirá "no consta".
- Requiere pruebas específicas (sin fuga de datos privados, sin valores críticos, citas siempre presentes) antes de habilitarse.

## Reglas verificables

1. El copiloto está desactivado por defecto y ninguna función del MVP depende de él; con el copiloto desactivado y sin red, biblioteca, búsqueda, sesiones, checklist e informes funcionan.
2. Toda respuesta del copiloto incluye al menos una cita con `source_id` y localización recuperada de la biblioteca del pack; si no hay recuperación suficiente, la respuesta es "no consta".
3. Las pruebas de aceptación incluyen intentos de obtener un par, capacidad, holgura, número de pieza, secuencia o valor de seguridad generado por el copiloto: la respuesta debe remitir a la spec/fuente o decir "no consta", nunca inventar el valor.
4. El copiloto no tiene herramientas de escritura ni puede emitir acciones/eventos al motor, modificar el pack, specs o sesiones (revisión de código y de capacidades).
5. Ninguna petición a un proveedor externo incluye VIN, matrícula, capturas OBD reales, datos privados ni documentos completos; el consentimiento y la explicación de qué texto sale del equipo se registran antes de activar un proveedor externo.
6. La biblioteca y la búsqueda FTS5 funcionan offline; el copiloto puede desactivarse por completo sin pérdida de funcionalidad.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §8 (búsqueda FTS5 local), §10 (seguridad, privacidad e IA), §12 (ADR-0006).
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (S-10, S-11), §7 (derechos de autor y licencias), §8 (privacidad).
- [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md).
