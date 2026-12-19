# Dictamen de resolución · contradicción «freno de estacionamiento y palanca» al elevar el Toyota GT86 (ZN6) · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto:** la contradicción en `quarantine` `lift.parking_brake_rm2098_conflict` (`vehicle-packs/toyota-gt86-zn6/vehicle.yaml:484-497`) entre RM2098-ES (S-014) y OM18092S p. 394 (S-012), y su encaje con `lift.rm2098_lift_precautions` (`vehicle.yaml:470-483`), `lift.jack_precondition` (`vehicle.yaml:374-392`), el modelo de fases de [ADR-0012](../adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md) y la futura vertical estructurada v0.2.
- **Estado auditado del pack GT86 (reproducido en esta pasada):** `pack_hash 1bf34523372278335bc2202be329be8862d6899e56a005a0af827049369bbcb1` · 19 fuentes · 24 specs (9 `verified`, 14 `unverified`, 1 `quarantine`, 0 `deprecated`) · `status: draft` · `maint.oil_and_filter` `executable: false` · 0 estados, 0 piezas, 0 herramientas, 0 consumibles, 0 procedimientos estructurados, 0 assets · compilador `ok: true`, 0 errores, 1 aviso `E-UNIT` (`vehicle.yaml:47`).
- **Aislamiento (reproducido en esta pasada):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 7 fuentes, 24 specs, 22 estados, 24 pasos, 0 errores / 0 avisos. **Este dictamen no toca el pack BRZ.**
- **Encargo y delegación:** decisión del usuario de 2026-12-17: «Cualquier contradicción que requiera de resolución humana, que el agente más preparado tome la decisión que crea más correcta». Se delega en este Verificador la resolución de la contradicción de elevación del GT86 y de cualquier otra `quarantine` abierta en el workspace.
- **Informes previos:** [2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md](2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md) (SHA-256 `94dd7a74bd640ed3eb51b9bd9aaf9bc427f69daf7da35c27deb50f2b2c3486aa`, **verificado** en esta pasada), §6.3 y §7; [2026-12-15-g0-revision-om18092s.md](2026-12-15-g0-revision-om18092s.md) (tabla §3, fila 394; §4 y §5).
- **ADRs de referencia:** [ADR-0010](../adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md) y [ADR-0011](../adr/ADR-0011-resolucion-deprecacion-candidatos-s016-brz-2020.md) (precedente del pack BRZ), [ADR-0012](../adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md), [ADR-0013](../adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md), [ADR-0014](../adr/ADR-0014-aproximaciones-usables-simulacion-y-dato-oficial-manual.md).

## 1. Decisión (resumen)

1. **Rige OM18092S p. 394 (S-012):** para la elevación del GT86 en el simulador, el freno de estacionamiento permanece **firmemente accionado** y la palanca en **P (6AT)** o **R (6MT)** durante toda la elevación, sobre terreno nivelado y estable, con el motor apagado.
2. **No se adopta** la instrucción de RM2098-ES RM1000000011BNH («suelte el freno de estacionamiento y coloque la palanca de cambios en la posición N», `rm1000000011bnh.html:98`). Se descarta **en este escenario** (propietario, gato y soportes de seguridad), no se declara falsa ni se elimina su rastro.
3. **Se adoptan como gates obligatorios adicionales** las precauciones compatibles del mismo tema del RM: superficie llana, **calzos siempre**, soportes de seguridad con protecciones de goma, posiciones especificadas, nunca trabajar bajo el vehículo sostenido solo por el gato y reglas de calzado al elevar y al bajar.
4. `lift.jack_precondition` (S-012, `verified`) **no cambia**: valor, etiqueta, estado, condiciones y fuentes intactos.
5. `lift.parking_brake_rm2098_conflict` pasa de `quarantine` a **`deprecated`** (resuelta, no usable, rastro conservado), con el texto de la resolución y la cita de este dictamen.
6. `lift.rm2098_lift_precautions` se **reescribe sin la instrucción de freno/palanca** y se **promueve a `verified`** con condiciones (C-01…C-06 de §7.1), porque su contenido es textual, oficial, europeo y ya no está en conflicto; no contiene ni habilita posiciones de soporte.
7. **Requisito previo de compilación (hallazgo P2-01):** ninguna spec de RM2098-ES puede promoverse a `verified` mientras su fuente tenga `applies_to_unit: pending` (`sources.yaml:351`); el compilador emite `E-SOURCE` (error). Hay que crear una fuente de alcance acotado (patrón S-017 del BRZ) o documentar el cambio de S-014. Esto afecta también a las 8 promociones ya autorizadas en el informe de 2026-12-17.
8. **La elevación sigue bloqueada** por motivos ajenos a esta contradicción: no existe spec verificada de puntos de soporte (namespace reservado `lift.support_points.*`) y el perfil de unidad está incompleto. Resolver la contradicción **no habilita ningún paso bajo el vehículo**.
9. El pack permanece `draft` y `executable: false`; la aplicación de §7 requiere **re-auditoría de QA**.
10. **No hay ninguna otra `quarantine` abierta en el workspace** (verificado: único `status: quarantine` en `vehicle-packs/`; pack BRZ con 0 `quarantine`).

## 2. Objeto, ámbito y fuera de ámbito

**Objeto.** Resolver de forma vinculante qué instrucción rige para la elevación en el simulador del cambio de aceite y filtro del GT86, cómo encajan las dos fuentes oficiales, y dictar instrucciones exactas de aplicación al pack (sin editarlo).

**Ámbito.** `vehicle-packs/toyota-gt86-zn6/` (`vehicle.yaml`, `sources.yaml`, `pack.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`), lectura de contraste en `biblioteca-privada/GT86/RM2098-ES/topics/` (`rm1000000011bnh.html`, `rm1000000011bne.html`, `rm1000000011bng.html`, `rm1000000011c43.html`, `rm100000001iggk.html`, `rm1000000011cco.html`, `rm1000000011ccp.html`, `rm1000000011cip.html`, `rm1000000011ciq.html`), `docs/reviews/2026-12-15-g0-revision-om18092s.md`, `docs/06-documentacion-gt86.md`, `docs/schemas/vehicle-pack.v0.1.schema.json`, `packages/pack-compiler/src/semantics.ts`, `packages/sim-core/src/engine.ts` y el pack BRZ **solo como precedente y prueba de aislamiento**.

**Fuera de ámbito.** Editar el pack (prohibido por el rol); promover el pack a `validated`/`executable: true`; diseñar un «modo taller» con la instrucción del RM (requeriría ADR propia); revisar las ilustraciones de puntos de soporte; cualquier cambio en el pack BRZ; la promoción de las 8 specs de RM2098-ES ya autorizadas (se cita solo su requisito previo común).

## 3. Fuentes y evidencia

| # | Fuente | Localización | Contenido relevante | Estado de la evidencia |
|---|---|---|---|---|
| F-1 | RM2098-ES (S-014), tema RM1000000011BNH «INSTRUCCIONES DE REPARACIÓN > PUNTOS DE ELEVACIÓN Y DE SUJECIÓN DEL VEHÍCULO» (`term-date-from 201203`, sin `term-date-to`, `pub-id RM2090S`) | `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011bnh.html:98` | «Antes de elevar el vehículo con un gato, en primer lugar suelte el freno de estacionamiento y coloque la palanca de cambios en la posición N.» | Leído en esta pasada (texto literal) |
| F-2 | Ídem | `…bnh.html:64` | «Trabaje sobre una superficie llana. Utilice siempre calzos en las ruedas.» | Leído |
| F-3 | Ídem | `…bnh.html:70`, `:92`, `:95` | Soportes de seguridad con protecciones de goma; «Aplique el gato y los soportes de seguridad exactamente en las posiciones especificadas del vehículo»; «Nunca deje o trabaje con el vehículo únicamente sostenido por un gato. Apoye el vehículo con soportes de seguridad.» | Leído |
| F-4 | Ídem | `…bnh.html:101-121`, `:123-134` | Reglas de calzado según qué ruedas se eleven (delanteras primero → calzos detrás de las traseras; traseras primero → calzos delante de las delanteras; solo un eje → calzos delante y detrás del eje que queda en el suelo) y al bajar | Leído |
| F-5 | Ídem | `…bnh.html:36-57`, `:138-221` | Vehículo sin carga; contrapeso o gato de transmisión al extraer piezas pesadas; elevación en 4 puntos con calzos; brazo oscilante; plataforma con bloques de goma en la posición A | Leído |
| F-6 | RM2098-ES, tema RM1000000011BNE «CÓMO USAR ESTE MANUAL» | `…bne.html:56-60` | «En este manual se ha omitido el siguiente procedimiento. No obstante, dicho procedimiento ha de llevarse a cabo: … Empleo de un gato o un elevador para realizar las operaciones pertinentes.» | Leído |
| F-7 | RM2098-ES, tema RM1000000011BNG «INSTRUCCIONES DE REPARACIÓN > MEDIDAS DE PRECAUCIÓN» | `…bng.html:99`, `:102`, `:192-196` | Precauciones generales de elevación: «Al elevar vehículos con un gato, hágalo en los emplazamientos adecuados y con soportes de seguridad»; «ELEVACIÓN Y APOYO DEL VEHÍCULO: … Procure elevar y apoyar el vehículo en lugares apropiados». **No mencionan el freno de estacionamiento.** | Leído |
| F-8 | RM2098-ES, otros temas con la misma instrucción | `…cco.html:360,363` (alineación delantera), `…ccp.html:69` (alineación trasera), `…bng.html:1484-1498` (remolcado de emergencia) | «Suelte el freno de estacionamiento y mueva la palanca de cambios al punto muerto / a la posición N» en contextos **distintos** de la elevación (medición de alineación empujando el vehículo 5 m; remolcado) | Leído |
| F-9 | RM2098-ES, temas de freno | `…cip.html:39,42` (purga), `…ciq.html:43` (sustitución del líquido), `…rm1000000013yqy.html:39` | «Antes de purgar los frenos, coloque la palanca de cambios en la posición P y aplique el freno de estacionamiento (para transmisión automática)»; «Aplique el freno de estacionamiento antes de purgar los frenos (para transmisión manual)» | Leído |
| F-10 | RM2098-ES, temas del cambio de aceite | `…c43.html` (variante 201203–201903) y `…iggk.html` (variante 201903) | **0 coincidencias** de «gato», «elev», «freno de estacionamiento», «palanca» o «calzos» en ambos temas: el procedimiento del cambio **no incluye ninguna instrucción de elevación** | Verificado por búsqueda |
| F-11 | OM18092S p. 394 (S-012), «Colocación del gato hidráulico» | `docs/reviews/2026-12-15-g0-revision-om18092s.md:101` (tabla §3, fila 394) y `:152`, `:200` | «Detenga el vehículo en un terreno nivelado estable, active firmemente el freno de estacionamiento y coloque la palanca de cambios en P (vehículos con transmisión automática) o en R (vehículos con transmisión manual)»; «Utilice siempre un gato hidráulico y/o soportes de gato de automoción en una superficie sólida, plana y nivelada»; «No coloque ninguna parte del cuerpo bajo el vehículo mientras el vehículo esté levantado sólo con el gato hidráulico»; «No arranque el motor cuando el vehículo esté sujeto por el gato hidráulico»; «No utilice el gato que se suministra con el vehículo» | **Verificación de segunda mano**: el PDF de OM18092S no está en el workspace (solo hay 3 PDF del BRZ en `biblioteca-privada/`); me apoyo en la verificación literal del informe de 2026-12-15 |
| F-12 | Precedente del proyecto (pack BRZ) | `docs/adr/ADR-0010-…md:22,29,76`; `vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.yaml:141`; `states.yaml:13-32` | XF8S §3(e) (soltar freno y N) **excluida** por contradecir S-012 p. 453/p. 462; D-17 `lift.jacking.preconditions_s016` quedó `deprecated` (ADR-0011); el pack `validated` gobierna la elevación con freno aplicado y P | Leído |
| F-13 | Contrato del compilador y del motor | `packages/pack-compiler/src/semantics.ts:436-467` (`E-SOURCE`), `:497-513` (estados), `:1083` (namespace `lift.support_points.*`), `:1140-1201` (activación/desactivación del estado protegido; `:1201` precondición de soporte en pasos `drain`); `packages/sim-core/src/engine.ts:425-485` (`resolveSpecRef`), `:950-957` (`start_engine` bloqueado con el estado protegido activo), `:1346-1409` (efectos y requisitos de activación/desactivación) | Una spec `verified` exige fuentes `located` con `applies_to_unit: true`; un paso bajo el vehículo exige la precondición `vehicle.supported_on_jack_stands`; activar el estado protegido exige `parameters.support_points` verificado | Leído |
| F-14 | Esquema v0.1 | `docs/schemas/vehicle-pack.v0.1.schema.json:906-957` (`conditions`, `additionalProperties: false`), `:1030-1087` (`Spec`), `:1888-1895` (`verificationStatus`) | `conditions` solo admite `year`, `market`, `transmission`, `engine`, `applies_to_unit`, `tire`, `reservation`, `note`; estados admitidos: `verified`, `unverified`, `quarantine`, `deprecated` | Leído |

## 4. Comprobaciones realizadas y resultados observados

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 4.1 | Existencia y literalidad de la instrucción en conflicto | `rm1000000011bnh.html:98` | Confirmada, palabra por palabra |
| 4.2 | Precauciones que acompañan a la instrucción en el mismo apartado | `bnh:64,70,92,95,101-134` | Confirmadas; el RM compensa el freno suelto con **calzos obligatorios** y soportes |
| 4.3 | ¿Es la instrucción una regla general del RM? | `bng:99,102,192-196` (precauciones generales, sin mención del freno); `cip:39,42`, `ciq:43` (frenos: P + freno aplicado); `cco:360,363`, `ccp:69`, `bng:1493` (alineación y remolcado: soltar freno y N) | **No**: es una instrucción de contexto; el propio RM exige lo contrario en otros procedimientos |
| 4.4 | ¿El tema del cambio de aceite del RM dice algo sobre elevación? | Búsqueda en `c43.html` e `iggk.html` | 0 coincidencias; además `bne:56-60` declara omitido el procedimiento de gato/elevador |
| 4.5 | Estado real del pack GT86 | `node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --json` | `ok: true`, `pack_hash 1bf34523…`, 19 fuentes, 24 specs, 0 estados, 0 pasos, 1 aviso `E-UNIT` |
| 4.6 | Aislamiento del pack BRZ | `node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --json` | `ok: true`, `pack_hash 37ce3352…`, `validated`, 0 errores / 0 avisos |
| 4.7 | Otras `quarantine` abiertas en el workspace | Búsqueda de `status: quarantine`, `quarantined` y `quarantine:` en `vehicle-packs/` | Único hallazgo: `toyota-gt86-zn6/vehicle.yaml:488` (esta contradicción). BRZ: 0 `quarantine` |
| 4.8 | Integridad del informe previo citado | `Get-FileHash` de `docs/reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md` | `94dd7a74…3486aa`, coincide con el briefing |
| 4.9 | Requisito de fuente para specs `verified` | `semantics.ts:436-467` frente a `sources.yaml:350-351` (`S-014` `status: located`, `applies_to_unit: pending`) | Promover cualquier spec de RM2098-ES sin tocar la fuente produce `E-SOURCE` (error) — hallazgo P2-01 |
| 4.10 | Campos admitidos en `conditions` | `vehicle-pack.v0.1.schema.json:906-957` | `additionalProperties: false`: **no existe** el campo `variant` sugerido en C-01 del informe previo — hallazgo P3-01 |
| 4.11 | Contenido real de `lift.rm2098_lift_precautions` | `vehicle.yaml:470-483` | El `value` **no** incluye la instrucción de freno/palanca; la mezcla está solo en `conditions.note` y `reason_not_usable` (corrección de la descripción del informe previo §6.3) |
| 4.12 | Re-verificación de OM18092S p. 394 | `biblioteca-privada/` contiene solo 3 PDF del BRZ; `sources.yaml:209` declara el OM como documento local aportado | **No verificado en esta pasada**; evidencia de segunda mano (F-11) |

## 5. Análisis

### 5.1 La contradicción es real y no se puede resolver por jerarquía ni por alcance

Las dos instrucciones se refieren a la **misma operación** y dicen lo contrario:

- RM2098-ES `bnh:98`: antes de elevar con un gato, soltar el freno de estacionamiento y poner la palanca en N.
- OM18092S p. 394: terreno nivelado estable, freno de estacionamiento **firmemente accionado** y palanca en **P** (AT) o **R** (MT).

No cabe descartar ninguna por «no aplicable»: el tema del RM cubre la producción de la unidad (`term-date-from 201203`, sin `term-date-to`; producción 2019-01-09) y es la fuente europea de taller; el OM es la edición oficial europea en español aplicable a la unidad con reserva P2-1. Además, la sección del OM **no** es solo el gato de emergencia: la propia p. 394 dice «No utilice el gato que se suministra con el vehículo» y «Utilice siempre un gato hidráulico y/o soportes de gato de automoción en una superficie sólida, plana y nivelada», es decir, contempla el mismo escenario de gato hidráulico y soportes que el apartado del RM. Por tanto, **la decisión no puede apoyarse en el alcance de los documentos** y debe apoyarse en seguridad, en la coherencia interna de las fuentes y en la política del proyecto.

### 5.2 Coherencia interna de cada fuente

- **El RM no trata «soltar el freno» como regla general de seguridad.** Sus precauciones generales de elevación (`bng:99,102,192-196`) no mencionan el freno; sus procedimientos de freno exigen lo contrario (`cip:39,42`, `ciq:43`: P y freno aplicado antes de purgar o sustituir líquido); y la misma frase de `bnh:98` reaparece en contextos ajenos a la elevación —alineación, donde se empuja el vehículo 5 m (`cco:360,363`, `ccp:69`) y remolcado de emergencia (`bng:1493`)—. Es una instrucción **de contexto**, no un principio de seguridad del manual.
- **El OM sí formula la instrucción como precondición de seguridad** de la elevación, junto con las advertencias de no situar el cuerpo bajo el vehículo sostenido solo por el gato y de no arrancar el motor con el vehículo sujeto por el gato (misma página).
- **El RM tampoco fija la elevación en el procedimiento del cambio de aceite** (0 coincidencias en `c43`/`iggk`) y declara omitido el procedimiento de gato/elevador (`bne:56-60`): su tema de elevación es una referencia general de taller, no un paso del cambio de aceite.

### 5.3 Análisis de seguridad (modos de fallo en el escenario del simulador)

El escenario del simulador es el del propietario: gato hidráulico y soportes de seguridad, con el vehículo apoyado en el suelo antes y después, y con una ventana de riesgo real durante la elevación y la bajada, cuando aún quedan ruedas en el suelo.

| Regla | Inmovilización durante la elevación | Modo de fallo si el usuario omite una condición | Riesgo |
|---|---|---|---|
| RM (`bnh:98`): freno suelto + N | Solo los calzos | Olvida o coloca mal un calzo | El vehículo rueda con el gato puesto | Alto |
| OM (p. 394): freno aplicado + P/R **+ calzos añadidos** | Freno de estacionamiento + trinquete de estacionamiento (ruedas traseras, que son las motrices) **y** calzos | Olvida los calzos | El vehículo sigue retenido por sus propios sistemas | Bajo |

En un GT86 de tracción trasera, el freno de estacionamiento y la posición P actúan sobre el eje trasero: mantener ambos accionados **no introduce ningún riesgo adicional** en esta operación (las ruedas traseras quedan bloqueadas estén o no en el aire) y **reduce** el riesgo en la elevación del eje delantero, donde las ruedas traseras siguen en el suelo. No he encontrado en la fuente capturada ninguna razón técnica explícita para soltar el freno al elevar; si existiera una razón específica del modelo, no consta en el RM y habría que pedirla a Toyota.

El simulador, además, **no puede verificar la colocación física de los calzos** en el coche real: puede exigirla como gate, pero no comprobar que el calzo está bien puesto. Elegir la regla cuyo fallo es seguro es lo coherente con el principio fail-closed (regla 2 de `AGENTS.md`) y con la misión del producto (no inducir errores peligrosos en el coche real).

### 5.4 Precedente y coherencia del proyecto

El pack BRZ (`validated`/`executable: true`) ya resolvió la misma tensión en el mismo sentido: la §3(e) de XF8S (soltar freno y N) quedó **excluida** por contradecir S-012 p. 453/p. 462 (ADR-0010 §3.3 y alternativa 3), la spec candidata D-17 quedó `deprecated` (ADR-0011) y el procedimiento gobierna la elevación con freno aplicado y P (`cambio-aceite-y-filtro.yaml:75-81,84-103,141`; `states.yaml:13-32`). Adoptar la instrucción contraria en el GT86 crearía una contradicción **entre packs del mismo producto** para la misma operación, sin que exista equivalencia técnica declarada entre ambos vehículos.

### 5.5 Encaje con el modelo de fases de ADR-0012 y con la vertical v0.2

- La elevación se modela como activación del estado protegido `vehicle.supported_on_jack_stands` (solo con `parameters.support_points` verificado del namespace reservado, herramienta con `safety_equipment`, precondiciones no vacías y procedimiento `validated`/`executable`), intervalo de pasos bajo el vehículo (los pasos `drain` **exigen** esa precondición: `semantics.ts:1201`) y desactivación mediante un paso `action_type: lower_vehicle` con los mismos `support_points` (`semantics.ts:1140-1190`; `engine.ts:1346-1409`).
- Los pasos `start_engine` quedan bloqueados con el estado protegido activo (`engine.ts:950-957`) y deben llevar el gate ejecutable `vehicle.supported_on_jack_stands == false` (ADR-0012), lo que además satisface la prohibición de OM18092S p. 394 de arrancar con el vehículo sujeto por el gato (condición C-06 del informe de 2026-12-17).
- Con la regla elegida, el gate de elevación se expresa con estados booleanos: freno aplicado, palanca en P (6AT), motor apagado, superficie nivelada y **calzos colocados** (§7.7). Si el usuario suelta el freno o pone N, el simulador **bloquea** y explica por qué: es la materialización fail-closed de esta decisión.
- La instrucción del RM **no se puede ofrecer como «modo taller»** sin ADR nueva: un modo que enseñe a elevar con el freno suelto requiere un contrato distinto (y una advertencia de contexto), fuera del alcance de este dictamen.

### 5.6 Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| A1 · Adoptar la instrucción del RM (soltar freno + N) con calzos obligatorios | Es defendible en un taller profesional con elevador y calzos, pero en el escenario del simulador hace depender toda la inmovilización de los calzos, que el simulador no puede verificar en el coche real; y contradiría el precedente del pack BRZ |
| A2 · Mantener el `quarantine` y seguir bloqueando | El usuario ha delegado la resolución; mantenerla perpetuaría un bloqueo sin salida y dejaría la elevación sin regla definida |
| A3 · «Síntesis»: soltar el freno y poner N **solo si** hay calzos | Introduce dos reglas para la misma operación y un estado ambiguo (el simulador no puede saber si los calzos están bien puestos); en la práctica equivale a A1 con una etiqueta de seguridad que no se puede comprobar |
| A4 · Borrar la spec del conflicto | Perdería el rastro de la discrepancia entre dos fuentes oficiales (regla de trazabilidad); se conserva como `deprecated` |
| A5 · Promover la spec de precauciones sin más | Sin resolver el `E-SOURCE` de la fuente (P2-01) la compilación falla; y sin reserva explícita podría leerse como «elevación verificada» cuando las posiciones de soporte siguen sin dato |

## 6. Decisión vinculante

**D-01 · Regla que rige.** En el simulador del cambio de aceite y filtro del Toyota GT86 (ZN6), la elevación se realiza y se mantiene con el **freno de estacionamiento firmemente accionado** y la **palanca en P (6AT) o R (6MT)**, sobre terreno nivelado y estable, con el motor apagado, **y con calzos en las ruedas que permanezcan en el suelo**. Fuente de la regla: OM18092S p. 394 (S-012, `verified`, reserva P2-1). Los calzos y las demás precauciones compatibles proceden de RM2098-ES RM1000000011BNH (S-014).

**D-02 · Instrucción descartada.** La instrucción de RM2098-ES `bnh:98` («suelte el freno de estacionamiento y coloque la palanca de cambios en la posición N») **no se adopta** en el simulador. Se descarta por contexto y por seguridad, no por falsedad: corresponde a un escenario de taller con elevador, calzos obligatorios y soportes de seguridad, donde el RM sí la exige; el simulador cubre el escenario del propietario y, en él, mantener el freno accionado es un superconjunto de inmovilización sin riesgo añadido. La discrepancia se conserva como rastro y se comunica al usuario.

**D-03 · Alcance de la decisión.** Se aplica al pack `toyota-gt86-zn6` y a su futura vertical estructurada v0.2. No se transfiere al pack BRZ ni a ningún otro pack, y no declara equivalencia técnica entre vehículos.

**D-04 · Estados de las specs.** `lift.jack_precondition`: sin cambios. `lift.parking_brake_rm2098_conflict`: `quarantine` → `deprecated` (resuelta). `lift.rm2098_lift_precautions`: reescrita sin la instrucción de freno/palanca y promovida a `verified` con las condiciones C-01…C-06 de §7.1.

**D-05 · Bloqueos que permanecen.** La elevación **sigue bloqueada**: no existe spec verificada de puntos de soporte en el namespace reservado `lift.support_points.*` (las posiciones solo constan en ilustraciones no revisadas) y el perfil de unidad está incompleto (`engine_code: null`, `E-UNIT`). Ningún paso bajo el vehículo puede activarse hasta que ambos se resuelvan y exista un veredicto separado de QA.

**D-06 · Vigencia y reapertura.** Esta decisión se revisa si (a) aparece una edición posterior de RM2098-ES o de OM18092S que cambie la instrucción, (b) Toyota publica una razón técnica explícita para soltar el freno al elevar, (c) el usuario declara que el escenario real es un taller profesional con elevador (en cuyo caso procede ADR nueva), o (d) al re-verificar la p. 394 de OM18092S (pendiente, §11) el texto no coincidiera con el registrado.

## 7. Instrucciones de aplicación (exactas)

### 7.0 Requisito previo común: la fuente de las specs `verified` (P2-01)

Evidencia: `packages/pack-compiler/src/semantics.ts:436-467` exige, para toda spec `verified`, que cada fuente citada tenga `status: located` **y** `applies_to_unit: true`, además de `publisher`, `edition`, `market`, `notes`, `url` o `locator` y `accessed`. Hoy `S-014` tiene `applies_to_unit: pending` (`sources.yaml:350-351`). **Mientras no se resuelva, ninguna spec de RM2098-ES puede promoverse a `verified`** (ni las 8 ya autorizadas en el informe de 2026-12-17).

- **Opción A (recomendada, patrón S-017 del BRZ):** crear en `sources.yaml` una fuente de alcance acotado `S-020` —«RM2098-ES · temas revisados (RM1000000011C43, RM1000000011IGGK, RM1000000011BNH)»— con `type: service_manual`, `publisher: "Toyota (TechDoc, toyota-tech.eu)"`, `edition` con los tres temas y sus metadatos `term-date-from/to`, `market: "Europa (edición en español de Toyota TechDoc)"`, `language: es`, `locator` con las tres rutas de `topics/`, `accessed: "2026-12-16"`, `review_level: full_text`, `full_text_reviewed: true` (cierto **para esos tres temas**), `status: located`, `applies_to_unit: true` y `notes` con: licencia de uso personal y no redistribución; la regla de aplicabilidad por variante **no está documentada** en el manual capturado; la fecha de producción procede de la decodificación del VIN registrada en `docs/06` (sin VIN); y la advertencia de que `S-014` (publicación completa, 2 625 temas) **sigue** con `applies_to_unit: pending` porque el resto no se ha revisado. Las specs promovidas citan **solo** `[S-020]`; `S-014` queda citada únicamente en specs no verificadas y en el texto de `origin`.
- **Opción B (más simple, menos precisa):** poner `applies_to_unit: true` en `S-014` con una nota extendida. Solo es admisible si el Archivista documenta que el campo se interpreta como «la publicación corresponde al modelo y mercado de la unidad», porque declararía aplicabilidad sobre 2 625 temas no revisados. **Se recomienda A.**
- En ambos casos: actualizar el recuento de fuentes (19 → 20 en la opción A) en `pack.yaml`, `README.md` y `docs/fuentes.md`, y recompilar.

### 7.1 `vehicle.yaml` — tres specs y tres listas

**a) `lift.parking_brake_rm2098_conflict` (`vehicle.yaml:484-497`) — pasa a `deprecated`.**

- `status: quarantine` → `status: deprecated`. **No borrar la spec** (rastro) y **no reutilizar su id**.
- `label`: «Contradicción resuelta (2026-12-17): freno de estacionamiento y palanca al elevar con gato — rige OM18092S p. 394; no se adopta la instrucción de RM2098-ES RM1000000011BNH».
- `value`: conservar las dos citas y añadir: «Resuelto por dictamen QA de 2026-12-17 (`docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md`): en el simulador rige OM18092S p. 394 (freno de estacionamiento firmemente accionado; palanca en P en 6AT o R en 6MT) con calzos obligatorios; la instrucción de RM2098-ES RM1000000011BNH (soltar el freno y palanca en N) NO se adopta. No usar en simulación/examen.»
- `origin`: conservar el texto actual y añadir la cita del dictamen y de las líneas `bnh:98`, `bnh:64` y `bnh:95`.
- `conditions.note`: sustituir «requiere resolución humana/QA» por la resolución y el contexto en el que la instrucción del RM sí aplicaría (taller con elevador, calzos obligatorios y soportes; fuera del alcance del simulador).
- `reason_not_usable`: «Resuelto por dictamen QA de 2026-12-17: no se usa en simulación/examen; la instrucción de RM2098-ES no se adopta en el escenario del simulador. Se conserva como rastro de la discrepancia entre dos fuentes oficiales.»
- `source_refs: [S-014, S-012]` y `unit` sin cambios.

**b) `lift.rm2098_lift_precautions` (`vehicle.yaml:470-483`) — se reescribe y se promueve a `verified`.**

- `status: unverified` → `status: verified`.
- `label` y `value`: **sin ninguna mención al freno de estacionamiento ni a la palanca** (hoy el `value` ya no la contiene; se mantiene así). El `value` debe recoger solo las precauciones compatibles: vehículo sin carga; contrapeso o gato de transmisión al extraer piezas pesadas; superficie llana; **calzos siempre**; soportes de seguridad con protecciones de goma; aplicar gato y soportes exactamente en las posiciones especificadas del vehículo; nunca dejar o trabajar con el vehículo sostenido solo por el gato; reglas de calzado al elevar y al bajar; reglas de elevador de 4 puntos, brazo oscilante y plataforma.
- `origin`: conservar la localización (`topics/rm1000000011bnh.html`, `term-date-from 201203`) y añadir las líneas de evidencia (`bnh:36-57`, `:64`, `:70`, `:92`, `:95`, `:101-134`, `:138-221`) y la cita del dictamen.
- `conditions` (campos admitidos solo: `year`, `market`, `transmission`, `engine`, `applies_to_unit`, `tire`, `reservation`, `note` — `additionalProperties: false`, ver P3-01):
  - `year`: «2019 (unidad declarada; producción 2019-01-09 según `docs/06-documentacion-gt86.md`, sin VIN)»,
  - `market`: «España (gama europea ZN6, LHD)»,
  - `transmission`: «6AT y 6MT (tema común de gama; no consta transmisión en el tema; unidad 6AT)»,
  - `engine`: «FA20 (4U-GSE)»,
  - `applies_to_unit: true`,
  - `reservation` (obligatoria, texto mínimo): «Reserva QA 2026-12-17: precautions textuales de RM2098-ES RM1000000011BNH; NO incluyen la instrucción de soltar el freno de estacionamiento y poner la palanca en N (`bnh:98`), que no se adopta en el simulador. Las posiciones concretas de gato y de soportes solo constan en las ilustraciones del tema (no revisadas) y no están en el pack: esta spec no habilita ningún paso bajo el vehículo ni sustituye a la spec de puntos de soporte del namespace reservado `lift.support_points.*`, que sigue ausente. Licencia de la fuente: uso personal, no redistribuible.»
- `reason_not_usable`: **eliminar el campo** (deja de ser una spec no verificada).
- `source_refs`: `[S-020]` (opción A de §7.0) o `[S-014]` (opción B).
- **Condiciones de la promoción:**
  - **C-01** · La spec no contiene ni menciona la instrucción de freno/palanca en `label`, `value` ni `origin`.
  - **C-02** · `conditions.applies_to_unit: true` y tokens de `year`/`market`/`engine`/`transmission` que el motor pueda comparar con el perfil (C-01…C-03 del informe de 2026-12-17).
  - **C-03** · `reservation` con el texto mínimo anterior, visible en el paso y en la checklist exportada.
  - **C-04** · Fuente con `applies_to_unit: true` (§7.0); si no, la compilación falla.
  - **C-05** · La spec **no** declara posiciones, coordenadas ni nombres de pieza: cualquier dato de posición sigue en pendiente (A-08).
  - **C-06** · Esta promoción **no habilita nada por sí sola**: el pack sigue `draft`/`executable: false` y el paso de elevación sigue bloqueado (D-05).

**c) `lift.jack_precondition` (`vehicle.yaml:374-392`) — sin cambios.** No se modifica `value`, `label`, `unit`, `status`, `origin`, `conditions` ni `source_refs`. Se mantiene el invariante «las 9 specs `verified` de S-012 no se tocan» de los informes de 2026-12-15 y 2026-12-17. La referencia a la resolución se añade en la spec del conflicto, en el README y en el procedimiento, **no** aquí.

**d) `pending` (`vehicle.yaml:517-531`).** Sustituir la entrada de la línea 524 por: «Contradicción freno/palanca al elevar: **resuelta** por dictamen QA de 2026-12-17 (`docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md`): rige OM18092S p. 394 (freno accionado y P/R) con calzos obligatorios; la instrucción de RM2098-ES no se adopta; spec `lift.parking_brake_rm2098_conflict` en `deprecated`. Pendiente: re-verificar la p. 394 de OM18092S cuando el PDF esté disponible». Mantener la entrada de la línea 525 (posiciones de soporte).

**e) Comentario de cabecera (`vehicle.yaml:117-119`).** Actualizar el recuento y la frase final: la contradicción queda resuelta y en `deprecated`.

**Recuentos esperados tras aplicar (comprobar con el compilador, no escribirlos a mano):**

| Escenario | verified | unverified | quarantine | deprecated | total |
|---|---|---|---|---|---|
| Solo esta decisión (sin las 8 promociones ya autorizadas) | 10 | 13 | 0 | 1 | 24 |
| Esta decisión + las 8 promociones de RM2098-ES | 18 | 5 | 0 | 1 | 24 |

### 7.2 `sources.yaml`

- Aplicar §7.0 (opción A recomendada: `S-020`; `S-014` intacta en `applies_to_unit: pending`).
- Corregir la incoherencia F-09 del informe de 2026-12-17: con `S-020` de alcance acotado, `review_level: full_text` y `full_text_reviewed: true` son ciertos para los tres temas revisados, y `S-014` puede mantener `metadata_and_snippets` sin contradecir al README.

### 7.3 `pack.yaml`

- `blocked_by` (`pack.yaml:76-83`): **eliminar** la entrada de la línea 78 (contradicción freno/palanca): ya no es un bloqueo. Mantener y reforzar la entrada de la línea 79 (posiciones de soporte) y la de la línea 82 (perfil de unidad).
- `open_blockers` (`pack.yaml:107-114`): actualizar las frases que dicen «la contradicción freno/palanca al elevar queda en quarantine» (línea 109) y «conflicto en quarantine» (línea 110) por «resuelta por dictamen QA de 2026-12-17; ver `lift.parking_brake_rm2098_conflict` (`deprecated`)», y añadir en la entrada de la precondición de elevación (línea 112) que los **calzos son obligatorios** por decisión de QA.
- `description` (`pack.yaml:36-41`): sustituir la frase «la contradicción sobre freno/palanca al elevar entre RM1000000011BNH y OM18092S p. 394 queda en quarantine» por la resolución y la cita del dictamen.
- `quality.last_reviewed` y `quality.last_review_report`: actualizar a `2026-12-17` y a este dictamen **después** de aplicar los cambios.

### 7.4 `README.md` del pack

- Línea 3 y fila de `vehicle.yaml` de la tabla (línea 14): actualizar recuentos y estados (sin `quarantine`; 1 `deprecated`).
- Línea 58: mantener la frase sobre la pista RM2760U y añadir que la instrucción de **RM2098-ES** (fuente oficial europea) tampoco se adopta, con la cita del dictamen.
- Líneas 65 y 67: sustituir «contradicción… pendiente de QA» por la resolución.
- Línea 75: sustituir el pendiente de «resolución del conflicto freno/palanca» por «resolución aplicada (dictamen 2026-12-17); pendiente: re-verificación de la p. 394 y posiciones de soporte».
- Añadir una sección breve «Resolución de la contradicción freno/palanca (2026-12-17)» con: qué rige, qué no se adopta y por qué, qué hace el simulador si el freno se suelta, y el aviso de que en un taller con elevador la instrucción del RM puede ser la aplicable.
- Mantener «no es guía de taller» y la advertencia de no redistribución.

### 7.5 `procedures/cambio-aceite-y-filtro.md` (borrador no ejecutable)

- Línea 5 (`Bloqueado por`): eliminar el elemento de la contradicción.
- Línea 14: «Calzos si procede» → «**Calzos obligatorios** en las ruedas que permanezcan en el suelo (RM2098-ES RM1000000011BNH; decisión QA 2026-12-17)».
- Línea 25 (nota del conflicto reabierto): reescribir como «Resuelto (2026-12-17)» con la regla que rige, la instrucción no adoptada, el comportamiento del simulador y la cita del dictamen.
- Línea 40 (A-08): actualizar: precautions `verified` (con reserva), conflicto `deprecated`, posiciones de soporte **siguen pendientes** y bloquean el paso.
- Línea 91 (paso 1): actualizar el paréntesis final.
- Línea 114: se mantiene como error que el simulador debe enseñar (freno no aplicado o palanca no en P/R).
- Línea 123: reescribir como «Soltar el freno de estacionamiento o poner la palanca en N para elevar (instrucción de RM2098-ES no adoptada)» con feedback de bloqueo y explicación.
- Línea 134 (criterios para `review`): marcar la contradicción como resuelta y **mantener** el criterio de las posiciones de soporte.

### 7.6 Documentos de `docs/` (Mavis, con apoyo del Archivista)

- `docs/06-documentacion-gt86.md:54`: la frase «Resuelve el conflicto: … la pista no oficial RM2760U XF8S … no aplica» queda incompleta: hay una **fuente oficial europea** (RM2098-ES) con la instrucción contraria. Actualizar la fila citando este dictamen y la regla que rige.
- `docs/fuentes.md`: registrar `S-020` (si se crea) y la resolución.
- `docs/adr/ADR-0013-…md` y `ADR-0014-…md`: añadir en sus pendientes que la contradicción de elevación queda resuelta por este dictamen (propietario: Arquitecto/Mavis).

### 7.7 Procedimiento estructurado v0.2 (cuando se ejecute T5 de ADR-0013)

**Estados mínimos en `states.yaml` (v0.2), todos booleanos con `initial: false`:**

| Estado | `protected` | `source_refs` | Contenido mínimo de `description` |
|---|---|---|---|
| `vehicle.supported_on_jack_stands` | sí | la fuente de la spec de puntos de soporte (aún inexistente) | Estado protegido; solo activable con `parameters.support_points` verificado del namespace reservado |
| `vehicle.parking_brake_set` | no | `[S-012]` | Freno de estacionamiento **firmemente accionado antes de elevar y mantenido durante toda la elevación** (OM18092S p. 394; decisión QA 2026-12-17) |
| `vehicle.shift_in_park` | no | `[S-012]` | Palanca en P (6AT). **Para 6MT, un estado separado `vehicle.shift_in_reverse`** (un booleano no puede representar P y R); 6MT no se habilita hasta verificar su aplicabilidad |
| `vehicle.engine_off` | no | `[S-012]` | Motor apagado antes de elevar y durante la elevación |
| `vehicle.level_hard_surface` | no | `[S-012]` | Terreno nivelado, estable, sólido y plano |
| `vehicle.wheel_chocks_placed` | no | `[S-020]` o `[S-014]` | Calzos colocados en las ruedas que permanezcan en el suelo (RM2098-ES `bnh:64`, reglas de `:101-134`); decisión QA 2026-12-17 |

**Pasos y gates:**

1. `prepare_vehicle` (`action_type: verify`): efectos que activan los cinco estados auxiliares; `checks` con `safety_gate` `== true` para los cinco; el texto debe enunciar la regla que rige (freno aplicado, P/R, motor apagado, superficie, **calzos**) y el aviso de la instrucción no adoptada.
2. `place_jack_stands` (`place_tool`): precondiciones = los cinco estados; `checks` con `tool_required` de una herramienta con `safety_equipment: true` y `safety_gate` de los cinco; `parameters.support_points: "@spec(lift.support_points.<id>)"`. **No puede redactarse hasta que exista una spec verificada de puntos de soporte**: hoy el compilador y el motor lo bloquean (`semantics.ts:1083`, `engine.ts:1380-1404`).
3. Pasos bajo el vehículo (`drain`, filtro, unión): precondición `vehicle.supported_on_jack_stands` (obligatoria en compilación para `drain`: `semantics.ts:1201`).
4. `lower_vehicle_and_remove_jack_stands` (`action_type: lower_vehicle`): efecto `{ state: vehicle.supported_on_jack_stands, value: false }`; mismos `support_points` que la activación; precondiciones = estado protegido + los cinco auxiliares; el texto debe incluir las reglas de calzado al bajar (`bnh:123-134`).
5. Pasos `start_engine`: `checks` con `safety_gate` `vehicle.supported_on_jack_stands == false` (ADR-0012), `vehicle.parking_brake_set == true`, `vehicle.shift_in_park == true` y `vehicle.engine_off == true`; el texto debe citar OM18092S p. 394 (prohibición de arrancar con el vehículo sujeto por el gato).
6. `final_checks`: `safety_gate` `vehicle.supported_on_jack_stands == false`.

**Comportamiento del motor:** si `vehicle.parking_brake_set == false` o `vehicle.shift_in_park == false`, **cualquier** paso de elevación o bajo el vehículo se bloquea con feedback que cite esta decisión. No se añade ningún modo que permita elevar con el freno suelto o en N.

**Avisos obligatorios en la checklist exportada:**

1. «Rige OM18092S p. 394: freno de estacionamiento aplicado y palanca en P (6AT) / R (6MT) durante toda la elevación.»
2. «Calzos obligatorios en las ruedas que permanezcan en el suelo (RM2098-ES RM1000000011BNH).»
3. «RM2098-ES RM1000000011BNH indica soltar el freno y poner N antes de elevar con gato en un contexto de taller con calzos obligatorios; el simulador no adopta esa instrucción (dictamen QA de 2026-12-17).»
4. «Las posiciones de soporte no están verificadas: este procedimiento no es una guía de taller.»

### 7.8 Verificación posterior obligatoria

- `npm run validate:packs` (GT86 debe seguir válido, 0 errores; el aviso `E-UNIT` persiste hasta completar el perfil) y `npm test`.
- Recompilar y comprobar el `pack_hash` y los recuentos (24 specs; 0 `quarantine`; 1 `deprecated`).
- **Re-auditoría de QA** de: las tres specs, la fuente (`S-020`/`S-014`), los textos de `pack.yaml`/`README.md`/procedimiento y, cuando exista, el procedimiento estructurado v0.2.
- El pack sigue `draft` y `executable: false`; `validated`/`executable: true` requiere **veredicto separado** de QA.

## 8. Hallazgos

### P0 — ninguno.

### P1 — ninguno.

### P2

**P2-01 · Promover specs de RM2098-ES a `verified` falla en compilación mientras la fuente siga en `applies_to_unit: pending`.**

- **Condición que lo dispara:** que el Archivista aplique las promociones autorizadas (las 8 del informe de 2026-12-17 y la de `lift.rm2098_lift_precautions` de este dictamen) sin tocar la fuente.
- **Impacto observado:** `npm run validate:packs` emitiría `E-SOURCE` (error, no aviso) y el pack dejaría de compilar; además, la corrección «rápida» (poner `S-014` en `true`) declararía aplicabilidad sobre 2 625 temas no revisados y podría omitir la nota de licencia personal y no redistribución.
- **Evidencia reproducible:** `packages/pack-compiler/src/semantics.ts:436-467` (regla) frente a `vehicle-packs/toyota-gt86-zn6/sources.yaml:350-351` (`S-014`: `status: located`, `applies_to_unit: pending`); el informe de 2026-12-17 §6.2 (C-01…C-07) no menciona este requisito.
- **Severidad:** P2. Mitigación incorporada en §7.0 de este dictamen.

### P3

**P3-01 · La condición C-01 del informe de 2026-12-17 sugiere un campo `variant` que el esquema no admite.**

- **Condición:** que el Archivista añada `conditions.variant` al aplicar C-01.
- **Impacto:** error de esquema (`additionalProperties: false`); el dato de la variante debe ir en `conditions.note` o en `origin`.
- **Evidencia:** `docs/schemas/vehicle-pack.v0.1.schema.json:906-957`; informe de 2026-12-17:111.
- **Severidad:** P3.

**P3-02 · `docs/06-documentacion-gt86.md:54` sigue presentando el conflicto como resuelto solo por descarte de la pista de EE. UU.**

- **Condición:** lectura de la tabla de verdad del GT86 tras la incorporación de RM2098-ES.
- **Impacto:** quien lea `docs/06` concluirá que no existe ninguna fuente oficial europea con la instrucción contraria; contradice el estado real y este dictamen.
- **Evidencia:** `docs/06-documentacion-gt86.md:54` («Resuelve el conflicto: coincide con OM18075S p. 367; la pista no oficial RM2760U XF8S … no aplica»).
- **Severidad:** P3 (documentación; propietario Mavis + Archivista; instrucción en §7.6).

**P3-03 · Textos del pack que siguen describiendo la `quarantine`.**

- **Condición:** aplicar la decisión sin sincronizar `pack.yaml`, `README.md` y el procedimiento.
- **Impacto:** el pack declararía «contradicción en quarantine» mientras la spec está `deprecated`; inconsistencia de trazabilidad.
- **Evidencia:** `pack.yaml:36-37,78,109-110`; `README.md:3,14,58,65,67,75`; `procedures/cambio-aceite-y-filtro.md:5,25,40,91,123,134`; `vehicle.yaml:118,524`.
- **Severidad:** P3 (instrucciones en §7.1–§7.5).

**P3-04 · El perfil de unidad incompleto impide aprovechar la decisión.**

- **Condición:** cualquier intento de resolver specs `verified` en sesión.
- **Impacto:** `E-UNIT` (`engine_code: null`): el motor no puede confirmar aplicabilidad; el pack no puede pasar a ejecutable aunque la contradicción esté resuelta.
- **Evidencia:** salida del compilador (`warnings[0]`, `vehicle.yaml:47`); informe de 2026-12-17 F-01.
- **Severidad:** P3 (ya conocido; se reitera porque condiciona el efecto práctico de D-01).

**P3-05 · Un estado booleano no puede representar «P (6AT) o R (6MT)».**

- **Condición:** modelar la palanca en la vertical v0.2 con un único estado.
- **Impacto:** o se pierde la variante 6MT o se declara una condición que no aplica a la unidad.
- **Evidencia:** `lift.jack_precondition` (`vehicle.yaml:375-376`, «P (6AT) o R (6MT)») frente al contrato de estados booleanos (`semantics.ts:497-513`).
- **Severidad:** P3 (instrucción en §7.7).

**P3-06 · La p. 394 de OM18092S no se ha podido re-verificar en esta pasada.**

- **Condición:** ausencia del PDF en el workspace.
- **Impacto:** la regla que rige (D-01) se apoya en la verificación literal del informe de 2026-12-15, no en una lectura propia de esta pasada.
- **Evidencia:** `biblioteca-privada/` contiene solo 3 PDF del BRZ; `sources.yaml:209` declara el OM como documento local aportado; informe de 2026-12-15:101.
- **Severidad:** P3, con condición de reapertura (D-06 d).

## 9. Riesgos y condiciones

| Riesgo | Condición que lo dispara | Mitigación exigida |
|---|---|---|
| Confundir «descartada» con «falsa» | Un lector futuro interpreta que se ha declarado errónea la instrucción del RM | El texto de la spec `deprecated`, el README y la checklist deben decir que la instrucción corresponde a un contexto de taller con calzos obligatorios y que el simulador no la adopta |
| Que la regla elegida se aplique en un taller profesional con elevador | El usuario o un mecánico usa el simulador en ese contexto | Aviso 3 de §7.7 en la checklist; reapertura con ADR si el usuario declara ese escenario (D-06 c) |
| Que la promoción de `lift.rm2098_lift_precautions` se lea como «elevación verificada» | La UI muestra la spec sin la reserva | Reserva obligatoria y visible (C-03); la spec no contiene posiciones (C-05); el paso sigue bloqueado (D-05) |
| Que la decisión se aplique sin resolver el `E-SOURCE` | El Archivista promueve sin §7.0 | §7.0 es requisito previo; comprobar con `npm run validate:packs` |
| Reapertura por una fuente posterior | Nueva edición de RM2098-ES u OM18092S, o razón técnica explícita de Toyota | D-06; mantener la trazabilidad de ambas instrucciones en la spec `deprecated` |
| Que el simulador enseñe la instrucción del RM sin los calzos | Un futuro «modo taller» improvisado | Prohibido sin ADR nueva (§5.5) |

## 10. Veredicto

- **Tratamiento de la contradicción en el pack: PASS.** La `quarantine` era la medida correcta mientras no había decisión; la contradicción es real, está bien documentada y no hay ninguna otra `quarantine` abierta en el workspace.
- **Resolución: adoptada y vinculante** (D-01…D-06), con instrucciones exactas de aplicación (§7).
- **Aplicación de la decisión: no verificada** (pendiente del Archivista; este Verificador no edita el entregable).
- **Estado del pack respecto a la elevación: PARTIAL** — 0 P0, 0 P1, 1 P2 (P2-01), 6 P3. La elevación sigue bloqueada por las posiciones de soporte y el perfil de unidad.
- **Veredicto global de este dictamen: PARTIAL.** La contradicción queda resuelta, pero el objeto (pack) no puede declararse conforme hasta que se apliquen las instrucciones de §7 y se ejecute la re-auditoría de §7.8. No procede ningún PASS de G0 ni de ejecutabilidad.

## 11. Qué queda sin verificar y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | El texto literal de OM18092S p. 394 | El PDF de OM18092S en el workspace (aportado por el usuario) para re-verificar la fila 394 del informe de 2026-12-15 |
| 2 | Las ilustraciones de RM1000000011BNH (`D103831E01`, `D105260E01`, `D105083E02`, `D105261E01`) y, con ellas, las posiciones de gato y soportes | Revisión de `biblioteca-privada/GT86/_assets/RM/` y registro de posiciones como candidatos con localizador, sin reproducirlas; hasta entonces, sin spec en `lift.support_points.*` |
| 3 | Si existe una edición posterior de RM2098-ES u OM18092S que cambie la instrucción | Consulta a Toyota España / TechDoc con la suscripción del usuario |
| 4 | Si Toyota tiene una razón técnica explícita para soltar el freno al elevar | No consta en la fuente capturada; solo Toyota podría confirmarla |
| 5 | La aplicación de §7 por el Archivista | Ejecución y re-auditoría de QA (§7.8) |
| 6 | La regla de aplicabilidad por variante del RM | Sigue sin documentar (F-14 del informe de 2026-12-17); no afecta a esta decisión |
| 7 | Que el escenario real del usuario sea el de propietario con gato y soportes | Confirmación del usuario; si el escenario es un taller con elevador, procede ADR nueva (D-06 c) |

## 12. Anexo · referencias de evidencia

- **Biblioteca (lectura, sin reproducir contenido en el repositorio):** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011bnh.html`, `rm1000000011bne.html`, `rm1000000011bng.html`, `rm1000000011c43.html`, `rm100000001iggk.html`, `rm1000000011cco.html`, `rm1000000011ccp.html`, `rm1000000011cip.html`, `rm1000000011ciq.html`, `rm1000000013yqy.html`, `toc.json`.
- **Pack GT86:** `vehicle.yaml` (`:117-119`, `:374-392`, `:470-483`, `:484-497`, `:517-531`), `sources.yaml` (`:202-227`, `:339-…`), `pack.yaml` (`:36-41`, `:76-83`, `:107-114`), `README.md` (`:3`, `:14`, `:58`, `:65`, `:67`, `:75`), `procedures/cambio-aceite-y-filtro.md` (`:5`, `:14`, `:25`, `:40`, `:91`, `:114`, `:123`, `:134`).
- **Pack BRZ (solo lectura, precedente y aislamiento):** `procedures/cambio-aceite-y-filtro.yaml` (`:75-81`, `:84-103`, `:112-143`, `:515-549`, `:555-579`), `states.yaml` (`:4-32`), `README.md`.
- **Documentos:** `docs/reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md` (§4, §5, §6.2, §6.3, §7), `docs/reviews/2026-12-15-g0-revision-om18092s.md` (`:101`, `:152`, `:200`), `docs/06-documentacion-gt86.md:54`, `docs/adr/ADR-0010`, `ADR-0011`, `ADR-0012`, `ADR-0013`, `ADR-0014`.
- **Contrato:** `packages/pack-compiler/src/semantics.ts` (`:436-467`, `:497-513`, `:1083`, `:1140-1201`), `packages/sim-core/src/engine.ts` (`:425-485`, `:950-957`, `:1346-1409`), `docs/schemas/vehicle-pack.v0.1.schema.json` (`:906-957`, `:1030-1087`, `:1888-1895`).
- **Estado reproducido en esta pasada:** GT86 `pack_hash 1bf34523372278335bc2202be329be8862d6899e56a005a0af827049369bbcb1` (19 fuentes, 24 specs, 0 estados, 0 pasos, `ok: true`, 1 aviso `E-UNIT`) · BRZ `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (`validated`, 0 errores / 0 avisos) · informe previo `94dd7a74bd640ed3eb51b9bd9aaf9bc427f69daf7da35c27deb50f2b2c3486aa`.
