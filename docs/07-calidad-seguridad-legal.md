# 07 · Calidad, seguridad y legal

## 1. Principio rector

**Es mejor un simulador que bloquee un paso que un simulador que enseñe un paso peligroso con seguridad falsa.** La calidad del contenido y la seguridad del usuario están por encima de la velocidad de entrega y de la estética.

GarageTwin es una herramienta de formación y preparación. No sustituye al manual de servicio oficial, a las campañas del fabricante ni a un profesional cualificado. El usuario sigue siendo responsable de cualquier trabajo en su vehículo real.

## 2. Alcance seguro del MVP

**Incluido con controles estrictos:**
- Cambio de aceite y filtro de aceite (riesgo medio: fluidos calientes, elevación, residuos).
- Sustitución de pastillas y discos delanteros (riesgo alto: elevación, frenado, pares, fluido). Solo con procedimiento verificado y gates reforzados.
- Diagnóstico formativo P0301 en entorno simulado (sin actuaciones sobre el coche real).

**Excluido explícitamente del MVP (no simular ni orientar):**
- Airbags, pretensores y sistemas de retención (SRS).
- Vehículos de alto voltaje o cualquier trabajo eléctrico de alta tensión.
- Sistema de combustible a presión, inyección directa abierta, reparación interna de motor o distribución.
- Aire acondicionado: manipulación de refrigerante (requiere equipo y certificación).
- Reparación estructural, soldadura estructural, dirección/airbag y calibración de ADAS.
- Cualquier trabajo que el manual clasifique como requiriendo herramientas especiales, certificación o personal cualificado, salvo que se incluya más adelante con módulo y validación específicos.

Si un usuario pregunta por un trabajo excluido, el agente o la app debe explicar que queda fuera de alcance y remitir al manual/profesional, sin dar instrucciones improvisadas.

## 3. Invariantes de seguridad (verificables)

| ID | Invariante | Cómo se garantiza |
|---|---|---|
| S-01 | Ningún valor crítico sin fuente verificada y aplicable. **Excepción acotada (ADR-0014):** las aproximaciones de identificación no críticas (n.º de pieza OEM y descriptivos asimilables) pueden registrarse como `unverified` con bloque `approximation` (`scope: identification`) y usarse solo en `parts[].spec_refs`/`consumables[].spec_refs` con aviso «Aprox.»; nunca como valores de seguridad ni en taller real | Compilador + motor fail-closed; spec `unverified` bloquea; `E-APPROX-FIELDS`/`E-APPROX-CONTEXT`/`E-SPEC-APPROX` acotan la excepción |
| S-02 | No se puede trabajar bajo el coche si no consta soporte seguro | Gate de estado `supported_on_jack_stands`; nunca basta el gato |
| S-03 | Todo procedimiento de riesgo alto declara gates, EPI, herramientas y verificación final | Esquema obligatorio + revisión del Verificador |
| S-04 | Un pack en borrador no ejecuta sesiones de simulación/examen con datos sin verificar. Las aproximaciones de identificación de ADR-0014 (excepción acotada de S-01) no impiden por sí solas `validated`/`executable: true` siempre que no quede ningún `blocked_by` ni valor de seguridad o spec de paso sin verificar | Estados de pack y compilador; modo autor solo inspecciona; promoción con veredicto separado de QA |
| S-05 | Si faltan condiciones críticas de la unidad (año, mercado, transmisión…), el trabajo se bloquea y se explica qué falta | `UnitProfile` + aplicabilidad de specs |
| S-06 | Fuentes en conflicto bloquean el dato | Estado `quarantine`; no se elige "la más cómoda" |
| S-07 | Las mediciones se validan con unidad, rango y tolerancia; "sin dato" no es "correcto" | Motor de medidas + registro |
| S-08 | Toda acción tiene efectos explícitos; no hay cambios de estado ocultos | Contrato de acciones y eventos |
| S-09 | La app avisa de que es formación; el OBD real es solo lectura por defecto; no se borran códigos ni se actúa | Textos, alcance de servicios y revisión de código |
| S-10 | La IA no genera valores críticos ni ejecuta acciones | Copiloto opcional con recuperación y citas; sin herramientas de escritura |
| S-11 | Sin datos personales en el repositorio o exportaciones por defecto | Perfil privado local; VIN enmascarado; revisión de artefactos |
| S-12 | El usuario siempre puede abortar una sesión sin penalización | Acción "Salir/Abortar" siempre disponible; registro del motivo |

Cada invariante crítico (S-01 a S-06, S-09) debe tener al menos una prueba automatizada o evidencia de auditoría antes de G1.

## 4. Severidad de hallazgos

| Severidad | Definición | Efecto en puerta |
|---|---|---|
| **P0 · Bloqueante** | Dato crítico falso/sin fuente usado en simulación, riesgo de daño o lesión, corrupción de datos, fuga de datos personales | Bloquea la puerta; corrección obligatoria y re-auditoría |
| **P1 · Mayor** | Paso inseguro o confuso que puede inducir error, gate ausente, enlace roto en flujo crítico, prueba crítica fallando | Bloquea la puerta salvo decisión explícita del usuario con riesgo registrado |
| **P2 · Menor** | Fricción de UX, texto poco claro, caso límite no cubierto, deuda técnica acotada | Se corrige antes del lanzamiento o se planifica con fecha |
| **P3 · Mejora** | Estilo, rendimiento no crítico, idea futura | Backlog |

El Verificador no puede aprobar una puerta con P0 o P1 abiertos sin que Mavis lo escale al usuario y quede constancia.

## 5. Flujo de verificación de contenido

~~~text
Fuente primaria localizada
  → registro en sources.yaml (edición, mercado, URL/localizador)
  → extracción del dato + condiciones
  → spec en unverified
  → contraste (segunda fuente si hay ambigüedad)
  → aplicabilidad a la unidad
  → revisión del Verificador
  → spec en verified + uso en el pack
  → prueba en sesión / replay
~~~

**Reglas del flujo:**
- El Archivista GT86 no autoverifica sus datos críticos: la revisión es del Verificador y, cuando afecta a seguridad, del usuario como decisión final.
- La verificación se hace contra la edición exacta del manual; una captura de foro no asciende un dato.
- Si un dato deja de ser válido (nueva edición, TSB, corrección), se marca `deprecated`, se busca sustituto y se revisan los procedimientos afectados.
- Los casos de diagnóstico sintéticos se revisan dos veces: coherencia técnica (Ingeniero OBD + Archivista) y etiquetado seguro (Verificador).

## 6. Estrategia de pruebas y evidencia

Ver [03-arquitectura.md](03-arquitectura.md), sección 11. Reglas adicionales:

- Los tests de seguridad deben intentar **saltarse** gates y comprobar que el motor lo impide, no solo recorrer el camino feliz.
- El informe de verificación de cada puerta incluye: qué se comprobó, evidencia, hallazgos, veredicto PASS/FAIL/PARTIAL y lo que no pudo verificarse.
- Las pruebas de usabilidad internas registran errores de seguridad y de procedimiento por separado; un fallo crítico no se "compensa" con una puntuación alta.
- La revisión humana de la checklist real en el GT86 es parte de la validación de G4.

## 7. Derechos de autor, licencias y marcas

- **Manuales oficiales:** son material protegido. Se usan para consulta y resumen personal; los resúmenes del pack son originales, breves y citan la fuente. Solo se capturan de internet fuentes oficiales o abiertas (o aportadas por el usuario con declaración de procedencia legítima y autorización de uso registradas); nunca copias no autorizadas. **Decisión del usuario (2026-12-16):** los PDF completos pueden guardarse en `biblioteca-privada/` dentro del repositorio; mientras los contenga, el repositorio no es distribuible: no se publican, no se comparten ni se suben a remotos, y quedan sujetos a la licencia personal de su comprador. Lo distribuible (pack, docs, instalador) solo contiene resúmenes y citas.
- **S-011 (BRZ 2020):** el usuario declara (2026-12-15) que se obtuvo por vía legítima y autoriza su uso interno en el proyecto; la declaración no es una licencia verificada. Uso interno/local mientras la licencia no se aclare; sin comercialización ni redistribución; R-1 visible.
- **Excepción ADR-0009 (app `t3Portal-GT86.app`, 2026-12-15):** el usuario autorizó una excepción acotada para admitir la app local `t3Portal-GT86.app` (carpeta NW.js en `DATASET GT86`; su readme la declara rip de Toyota TIS hecho «without permission»; copia de RM2760U, 86 MY 2017 EE. UU.) como **fuente aportada por el usuario derivada de documentación oficial, no oficial**: solo uso interno, sin redistribución, sin copiar texto ni ilustraciones al repositorio o al pack, y solo para candidatos `unverified` y pendientes del pack `subaru-brz-zc6-2020`. No se etiqueta como oficial y no eleva ningún estado; la promoción a `verified` exige dictamen favorable de QA sobre admisibilidad y aplicabilidad (por defecto no aplica al BRZ 2020). Ver [ADR-0009](adr/ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md).
- **Excepción acotada ADR-0010 (puntos de apoyo con soportes de gato, 2026-12-15):** convalidación expresa del propietario («se convalidan») de las cuatro posiciones de soporte de XF8S (`D105260E01`, 86 MY 2017 EE. UU., fuente no oficial S-016/S-017) para `lift.support_points.jack_stand_locations_s016` del pack BRZ 2020, con dictamen QA T4 favorable con condiciones (C1–C14) y re-auditoría PASS con observaciones P3. Uso interno/local, sin redistribución ni copia de texto o ilustraciones, sin licencia ni autorización de Toyota; no es equivalencia técnica acreditada; §3(e) excluida; posiciones A de §5 fuera; D-17…D-23 no convalidadas. Ver [ADR-0010](adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md).
- **Deprecación de candidatos S-016 y licencia del asset 2D (2026-12-15):** la [ADR-0011](adr/ADR-0011-resolucion-deprecacion-candidatos-s016-brz-2020.md) registra, por decisión delegada por el usuario y conforme al dictamen previo de QA, la deprecación motivada de D-17…D-23 (fuente no aplicable al BRZ 2020; se conserva el rastro y no se usan). El asset `assets/lubrication-2d.svg` es obra original del proyecto registrada en `assets/licenses.yaml` con uso interno/local y **licencia de publicación pendiente de decisión del usuario** (sin licencia pública elegida; no se redistribuye; R-1 sigue vigente).
- **Si el proyecto se comercializa:** revisar con asesoría legal el uso de resúmenes, datos de servicio y marcas; valorar acuerdos de licencia con el fabricante o proveedor de datos. No asumir que "es un resumen" elimina todos los riesgos.
- **Piezas y assets 3D:** cada archivo necesita origen, autor, licencia y permisos de uso/derivados. Prohibido extraer modelos de videojuegos, juegos móviles, renders de terceros o catálogos sin permiso.
- **Marcas:** "Toyota", "GT86", "Subaru" y "BRZ" y denominaciones asociadas se usan de forma nominativa para identificar el vehículo simulado; no se sugiere patrocinio ni aprobación oficial. Incluir aviso de no afiliación en README y app.
- **Código y contenido:** la licencia del código y del pack está por decidir por el usuario. Hasta entonces, sin licencia pública por defecto; si se comparte, elegir y documentar licencias compatibles con las fuentes y assets.
- **Fuentes tipográficas de la página visual:** DM Serif Display, Outfit y JetBrains Mono se cargan desde Google Fonts bajo SIL Open Font License; si se necesita uso offline, descargar y empaquetar las fuentes con su licencia.

## 8. Privacidad y protección de datos

- **Minimización:** solo se recoge lo necesario para la simulación: perfil de unidad, sesiones, mediciones y ajustes.
- **Local por defecto:** sin cuentas, sin telemetría, sin analytics y sin nube en el MVP.
- **Datos sensibles:** VIN, matrícula, dirección, fotos privadas y capturas OBD reales no se versionan ni se comparten por defecto. En exportaciones, VIN y matrícula se enmascaran salvo acción explícita del usuario.
- **Base legal y RGPD:** si el tratamiento se hace para uso personal, el riesgo es bajo; si se comercializa en la UE, revisar base jurídica, información al usuario, derechos y encargados de tratamiento antes de lanzar. No afirmar cumplimiento sin revisión.
- **Seguridad local:** la base SQLite y los archivos exportados quedan en el perfil del usuario; no se promete cifrado si no se implementa. Ofrecer borrado desde Ajustes y documentar dónde se guardan los datos.
- **Copiloto futuro:** si se conecta a un proveedor externo, debe ser opt-in, explicar qué texto se envía y permitir desactivarlo; nunca enviar documentos privados ni VIN por defecto.

## 9. Texto de aviso para la app (borrador)

> **GarageTwin es una herramienta de formación.** Te ayuda a ensayar procedimientos y a entender sus riesgos, pero no sustituye al manual de servicio oficial de tu vehículo ni a un profesional cualificado. Las especificaciones pueden variar según año, mercado y versión: compruébalas siempre en la documentación de tu unidad. Si no tienes la formación, las herramientas o el espacio adecuados, no realices el trabajo en tu coche. El uso de la información es bajo tu responsabilidad.

## 10. Checklist legal/operativa antes de publicar v0.1

> **Checklist operativa (GT-124/GT-154, 2026-12-19):** inventario por pack, fuente, asset, foto y puertas de publicación en [checklist-legal-licencias.md](checklist-legal-licencias.md).

- [ ] Créditos de fuentes, assets, tipografías y librerías.
- [x] Aviso de no afiliación con Toyota y Subaru y uso nominativo de marcas (GT-168: README raíz y panel «Información y avisos» de la app; sesión verificada por QA en Chromium real; detalle en [checklist-legal-licencias.md](checklist-legal-licencias.md) §6).
- [ ] Licencia de código y del Vehicle Pack decidida.
- [ ] Ningún VIN, matrícula, dato personal ni material no autorizado en el repositorio o instalador; los manuales completos solo en `biblioteca-privada/` (no distribuible) o fuera del repositorio.
- [ ] Texto de aviso de formación visible al inicio y en informes.
- [ ] Revisión de privacidad de datos locales y exportaciones.
- [ ] Confirmación de que no se incluyen servicios de escritura OBD ni trabajos excluidos.


## 7. Aproximaciones usables y resolución de contradicciones (actualización 2026-12-17)

- **Aproximaciones de identificación (ADR-0014, decisión del usuario 2026-12-17):** los datos de identificación no críticos para la seguridad (n.º de pieza OEM y descriptivos asimilables) pueden registrarse como aproximación no verificada (`approximation` con `scope: identification`, `basis`, `caution`, `declared_on`) y usarse en el simulador y en el programa final con aviso «Aprox.» y cautela no descartable («no usar en el taller real; confirmar antes de comprar o instalar»), sin bloquear. Los valores de seguridad (pares, capacidades, secuencia, precondiciones, gates, mediciones) siguen exigiendo `verified` y aplicable (fail-closed intacto). Las aproximaciones solo pueden figurar en `parts[].spec_refs`/`consumables[].spec_refs`, nunca en `@spec` de seguridad (`E-APPROX-CONTEXT`/`E-SPEC-APPROX`). Podrán sustituirse manualmente por dato oficial en el futuro (overrides locales fuera del pack, contrato en ADR-0014).
- **Contradicciones en `quarantine` (decisión del usuario 2026-12-17):** las resuelve el agente más preparado en el ámbito (seguridad: Verificador de Seguridad y Calidad) con dictamen motivado y documentado; no quedan esperando intervención humana (ejemplo: `docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md`).
- **Cierre de G0 por vía del criterio (decisión del usuario 2026-12-17):** cuando falte un dato no crítico de la unidad, se puede precisar el criterio en la ADR de la puerta (p. ej. perfil de unidad completo a efectos de G0 = campos críticos que exige el motor) manteniendo los pendientes como condiciones residuales documentadas.
