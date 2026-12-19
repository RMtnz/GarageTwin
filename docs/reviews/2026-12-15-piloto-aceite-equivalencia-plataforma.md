# Revisión del piloto · Cambio de aceite y filtro · Admisibilidad de equivalencia de plataforma (RM2760U / BRZ 2020)

- **Fecha:** 2026-12-15
- **Revisor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`) · auditoría independiente
- **Alcance:** piloto acotado de cambio de aceite y filtro para la unidad del usuario (Toyota GT86 ZN6; España y 2019 declarados por el usuario; 6AT confirmada por S-013; FA20 por confirmar en el perfil; frenos Brembo; neumáticos 215/45R17 87W; Euro 6d-TEMP). Se evalúa la admisibilidad de promover a `verified` datos procedentes de RM2760U (Toyota 86 MY2017, EE. UU., copia no oficial en t3Portal) o del manual de servicio Subaru BRZ 2020 (S-011), usando S-012 (OM18092S), S-010 (PartsList), S-013 (Techdoc de la unidad) y el índice rápido BRZ 2012. También se dictaminan el conflicto de seguridad de elevación/arranque y el efecto sobre G0. Quedan fuera los datos de servicio de frenos Brembo, otros fluidos, la prueba en el coche real, el compilador y la implementación del simulador. No se ha editado ningún archivo del entregable; este informe es la única escritura.
- **Privacidad:** se omiten el VIN y el nombre de archivo del Techdoc de la unidad; se cita como «S-013» o «Techdoc Vehicle Summary (S-013)». No se copian PDF, texto extenso ni ilustraciones al workspace; solo se resumen valores y se citan páginas o fichas. No se ejecutó la app t3Portal: se leyeron archivos locales estáticos de su carpeta `app.nw/t3Portal`.

## 1. Resumen de veredicto

**Veredicto del piloto: PARTIAL.** No procede PASS porque el piloto no aporta ninguna fuente aplicable nueva y el procedimiento sigue bloqueado; no procede FAIL de seguridad porque el estado actual del pack mantiene los ocho datos afectados en `unverified`, el procedimiento sigue en `draft` y `executable: false`, y no se observa ningún P0/P1 materializado.

| Bloque | Veredicto |
|---|---|
| Propuesta de promover datos nuevos con RM2760U, S-011 o S-010 | **No admisible** (0 ítems nuevos promovibles) |
| Controles fail-closed del estado actual del pack | **PASS** (nada no aplicable se usa en pasos ejecutables) |
| Piloto acotado en conjunto | **PARTIAL** (evidencia útil como pista; sin cierre documental) |
| G0 | **PARTIAL** (sin cambio; ver F) |

- Las **9 especificaciones `verified`** existentes proceden de S-012 (OM18092S), con reserva de aplicabilidad **P2-1**, y no cambian. Las **8 restantes** (capacidad en seco 6,3 L; pares de tapón, filtro y unión; cuatro números de pieza candidatos) siguen `unverified`.
- Con `engine_code: null` en `vehicle.yaml`, las 9 especificaciones `verified` **no se resuelven en sesión** (`E-UNIT`, S-05). El bloqueo es correcto y deliberado.
- Las coincidencias numéricas entre RM2760U y BRZ 2020 (425 kgf·cm; 45 N·m; 14 N·m; 5,4/5,2 L) son una **pista de trabajo**, no una verificación. Los SST son códigos OEM distintos y la instrucción de soltar freno/palanca en N de RM2760U XF8S contradice OM18092S p. 394.

## 2. Metodología y evidencia comprobada

Se leyeron las reglas y el pack en el workspace, se inspeccionaron los PDF locales con `pypdf` 7.4.0 (instalado solo en carpeta temporal dentro de `%TEMP%`, sin tocar el workspace), se leyeron los HTML/XML estáticos de t3Portal y se calcularon hashes SHA-256. No se consultó la red para esta revisión; el informe se basa en los archivos locales y del workspace.

### 2.1 Workspace
- Reglas: `AGENTS.md:19-20,24,26,32`; `docs/07-calidad-seguridad-legal.md:30-41,56-72,87-91`; `docs/00-resumen-ejecutivo.md`; `docs/03-arquitectura.md:76,88-89,106,198`; `docs/schemas/README.md:55-186`; `docs/schemas/vehicle-pack.v0.1.schema.json:906-955`.
- Fuentes y hoja de ruta: `docs/fuentes.md:3,16-19,30-31,39,43-55,75-77`; `docs/04-hoja-de-ruta.md:8,31-40,42`; `docs/06-documentacion-gt86.md:3,66-67,80-82,109,113-114,126-134,141-143,181`.
- Antecedente G0: `docs/reviews/2026-12-15-g0-revision-om18092s.md:39-50,79-82,131,157-164,229-240`.
- Pack: `vehicle-packs/toyota-gt86-zn6/sources.yaml:5-6,174-200,202-230,297-310`; `vehicle.yaml:41-53,106-154,223-324,363-380`; `pack.yaml:5,27-30,59-62,92`; `procedures/cambio-aceite-y-filtro.md:3-5,13-24,32-43,45-58,66-74,88-97`.

### 2.2 Documentos locales
- **S-012 · OM18092S (`2017-toyota-gt86-owners-manual.pdf`):** 584 páginas, 14.298.720 bytes, metadatos de creación 2017-11-24, membrete `OM18092S` en 584/584 páginas. Leídas pp. 383, 393, 394, 396, 397, 398, 554, 555, 584. La búsqueda en el texto completo da **0** coincidencias de «filtro de aceite», «tapón de vaciado», «N·m», «SST» y «unión del filtro»; «soportes de gato» aparece solo en p. 394. La p. 394 contiene la precondición de freno firmemente accionado y palanca en P (AT) o R (MT) y la prohibición de arrancar el motor con el vehículo sujeto por el gato hidráulico. La p. 383 remite al «Manual de servicio de Toyota» o «Manual de Garantía de Toyota» sin cifras. La p. 393 solo contiene los títulos «Parte delantera» y «Parte trasera» con diagramas (sin puntos de soporte con soportes de gato).
- **S-011 · BRZ 2020 (`2020_BRZ_Service_Manual_G4470BE_V1.pdf`):** 4.202 páginas, 293.411.254 bytes; portada p. 1: `G4470BE` y `2020`; metadatos de creación 2019-07-09 y modificación 2020-02-14. Leídas pp. 3–4, 13, 18, 1178–1180. La p. 13 prescribe 0W-20 sintético, API SN/SN PLUS «Resource Conserving» o ILSAC GF-5, con 5,2 L solo aceite y 5,4 L con filtro para FA20. La p. 18 (dato fuera del piloto) declara presión de aceite de 350 kPa o más a 6.000 rpm, frente a 500 kPa en RM2760U XFN3/XFD3: indicio adicional de que no cabe presumir identidad de datos de servicio entre ambos manuales. Las pp. 1178–1180 se detallan en la tabla.
- **S-010 · PartsList (`PartsList.pdf`):** 382 páginas, 10.293.212 bytes, metadatos 2015-05-30. Portada: «2012–2015 GT86 ZN6 ALE8 FA20 HI MTM 6F LHD EUR». Pp. 334, 363 y 364 verificadas literalmente: `12101A SU00302194 PLUG(FOR OIL PAN DRAIN)`, `12101B SU00302159 GASKET(FOR OIL PAN DRAIN PLUG)`, `15601 SU00300311 FILTER SUB-ASSY, OIL`, `15600A SU00300302 UNION(FOR OIL FILTER)`. No aplica a la unidad 2019 6AT.
- **Índice rápido BRZ 2012 (`2012-brz-service-shop-manual.pdf`):** 172 páginas, 7.974.335 bytes; p. 1: «2012 APRIL BRZ SERVICE MANUAL QUICK REFERENCE INDEX», Fuji Heavy Industries, `G4400BE`; p. 4: modelo aplicable «2013 MY ZC*****». Es otro modelo/año y no aporta datos de servicio utilizables.
- **S-013 · Techdoc Vehicle Summary (PDF local privado; nombre omitido):** 3 páginas, 296.136 bytes, metadatos de creación 2026-12-15, VIN redactado en toda salida. Confirma: modelo GT86, código ZN6; palanca/pomo de cuero «6at»; freno de rueda delantero y trasero Brembo; neumáticos y llantas 215/45R17 7,5J de aluminio de verano; «Euro6d temp with obd»; «Spareless + repair kit»; «Cold area package Europe»; «Destination package Germany, italy»; «Owner's manual Without». **No contiene año de producción, año 2019 ni mercado España**; el año 2019 y el mercado España son declarados por el usuario.
- **t3Portal (carpeta local `app.nw/t3Portal`):** `readme.html` se titula «TechInfo Rip - ReadMe», se describe como «rip of Toyota's TIS / TechInfo (t3Portal)» y declara que se hizo «without permission»; además indica que solo se copió el contenido en inglés. El TOC `external/en/rm/RM2760U/toc.xml` se titula «TOYOTA 2017 86 Repair Manual (RM2760U)» (modelo 86, FA20, VDS ZNAA1, desde 06/2016). Se leyeron las fichas `RM100000000XFN4` (cambio de aceite y filtro), `XF8S` (elevación y soportes), `XFD4` (pares), `XF9T` (lubricante), `XF9P` (SST), `XF9Q` (vasos), `XF9S` (equipo), `XFN3` (inspección de presión) y `XFD3` (datos de servicio). No se evaluaron las ilustraciones ni se ejecutó la aplicación.

## 3. Tabla por ítem del piloto

Claves de dictamen: **(i)** apto para `verified` ya; **(ii)** candidato bloqueado o `unverified` y qué falta; **(iii)** rechazado o no acreditado.

| Ítem | Evidencia comprobada | Dictamen y condiciones |
|---|---|---|
| Capacidades 5,4 L con filtro / 5,2 L sin filtro; viscosidad, calidad, espera >5 min y añadido 1,0 L (Low→Full) | **S-012** pp. 554–555 (0W-20 preferido / 5W-30 alternativo; API SL/SM «Energy-Conserving», SN «Resource-Conserving» o ILSAC multigrado; 5,2/5,4 L), p. 584 (tarjeta), pp. 396–397 (>5 min; ambos lados de la varilla; añadir 1,0 L). **S-011** p. 13: 0W-20 sintético, API SN/SN PLUS «Resource Conserving» o ILSAC GF-5, FA20 5,2/5,4 L. **RM2760U XFN4/XF9T:** 0W-20, API SL/SM/SN o ILSAC, 5,4/5,2/6,3 L. | **(i) Ya `verified` con S-012**, con reserva P2-1; el piloto no añade promociones. No sustituir la redacción europea por la de S-011 ni la de RM2760U. Condición: mantener P2-1 y confirmar `engine_code` en el perfil. |
| Capacidad en seco 6,3 L | **RM2760U XFN4/XF9T:** 6,3 L (6,7 US qt). Ausente en **S-012** (solo 5,4/5,2 L); no consta en **S-011** p. 13. | **(ii) Candidato bloqueado, `unverified`.** Falta manual de servicio europeo aplicable. No usar para el rellenado rutinario. |
| Par del tapón de vaciado: 42 vs 41,7 N·m | **RM2760U XFN4/XFD4:** 42 N·m {425 kgf·cm, 31 ft·lbf}, con junta nueva. **S-011** p. 1178: 41,7 N·m {425 kgf·cm, 30,8 ft·lbf}, en vista de despiece con junta marcada como no reutilizable. Conversión (inferencia aritmética): 425 kgf·cm = 41,68 N·m; ambos manuales comparten 425 kgf·cm y difieren en el redondeo a N·m/ft·lbf. | **(ii) Candidato bloqueado, `unverified`.** Falta manual de servicio europeo aplicable y su tolerancia/redondeo oficial. La coincidencia numérica no eleva a `verified`. |
| Par de la unión del filtro y alcance de la operación (45 N·m; «as necessary») | **RM2760U XFN4/XFD4:** quitar e instalar la unión con vaso profundo de 24 mm, 45 N·m {459 kgf·cm, 33 ft·lbf}; pasos 3–4 sin condición. **S-011** p. 1178: 45 N·m {459 kgf·cm, 33,2 ft·lbf}; p. 1179: quitar e instalar la unión con la nota «Perform this operation as necessary». | **(ii) Bloqueado, `unverified`.** Falta el manual europeo aplicable para fijar el par y si quitar/instalar la unión es obligatorio o condicional. No forzar el paso ni importar la nota del BRZ. |
| Par del filtro (14 N·m) | **RM2760U XFN4/XFD4:** 14 N·m {143 kgf·cm, 10 ft·lbf}, apretar a mano y luego con SST 09228-22020. **S-011** p. 1179: 14 N·m {143 kgf·cm, 10,3 ft·lbf} con SST 18332AA020. | **(ii) Bloqueado, `unverified`.** Falta manual europeo aplicable y la herramienta/corrección de par que corresponda. No usar 14 N·m como verificado. |
| SST: 09228-22020 frente a 18332AA020 | **RM2760U XFN4/XF9P:** SST 09228-22020 («Oil Filter Wrench»); **XF9Q/XF9S:** vasos profundos de 19/24 mm, torquímetro y manómetro. **S-011** p. 1179: SST 18332AA020, con fórmula de lectura del torquímetro T'=T×L2/(L1+L2), L1=0,080 m, SST y torquímetro alineados. No hay datos dimensionales ni declaración de intercambiabilidad en las páginas revisadas. | **(iii) Equivalencia dimensional rechazada/no acreditada; como SST de la unidad, (ii) bloqueado.** Son números OEM distintos y la fórmula del BRZ no se extrapola al SST Toyota. Falta manual europeo o documentación oficial de herramienta/equivalencia. |
| Junta nueva del tapón y vaso profundo de 24 mm | **RM2760U XFN4:** junta nueva y vaso profundo de 24 mm; **XF9Q:** vaso profundo de 24 mm. **S-011** p. 1178: junta marcada como no reutilizable; p. 1179: unión con nota condicional. **S-010** p. 334: junta candidata SU00302159 (catálogo 2012–2015 6MT EUR). | **(ii) Bloqueado, `unverified`.** Falta manual europeo aplicable y catálogo OEM por VIN para la unidad 2019 6AT. La junta candidata no se promueve. |
| Secuencia de cambio (incluye quitar/instalar unión y arrancar para comprobar fugas) | **RM2760U XFN4, 8 pasos:** quitar tapa de llenado; quitar tapón y vaciar; limpiar e instalar tapón con junta nueva a 42 N·m; retirar filtro con SST; retirar unión con vaso de 24 mm; instalar unión a 45 N·m; instalar filtro nuevo (aceite en la goma, a mano y con SST a 14 N·m); añadir aceite; arrancar y comprobar fugas en la conexión del filtro; comprobar nivel. **S-011** pp. 1178–1180: unión condicional, llenado, nivel (LU-2) y arranque para comprobar fugas. **S-012** no contiene la secuencia de cambio de aceite/filtro; solo nivel y añadido (pp. 396–398, 554). | **(ii) Bloqueado, `unverified`.** Falta manual de servicio europeo aplicable con secuencia y condiciones. El procedimiento sigue `draft` y no ejecutable. El paso de arranque no se usa sin resolver el gate de OM18092S p. 394 (ver E). |
| Puntos de soporte con soportes de gato (A-08) y precondición de elevación | **S-012** p. 393: diagramas «Parte delantera/trasera» de colocación del gato (sin texto de puntos); p. 394: terreno sólido, plano y nivelado; freno de estacionamiento firmemente accionado; palanca en P (6AT) o R (6MT); gato en el punto designado; nunca bajo el vehículo sostenido solo por el gato; gato y/o soportes; no arrancar el motor con el vehículo sujeto por el gato; nadie dentro; nada encima ni debajo del gato; espacio suficiente. No da puntos para soportes de gato. **RM2760U XF8S:** gato y soportes de seguridad con bases de goma en ubicaciones especificadas, calzos siempre, no trabajar solo con el gato; pero §3(e) dice soltar el freno y poner la palanca en N. | **Parcial: (i)** precondición y advertencias de S-012, `verified` con P2-1; **(ii)** puntos de soporte con soportes de gato, bloqueados. Falta manual europeo con ubicaciones y spec `lift.support_points.*` verificada; el gate S-02 sigue fail-closed. |
| Números de pieza (S-010) | **S-010** portada: 2012–2015, 6MT (6F), LHD, EUR; p. 334: tapón SU00302194 y junta SU00302159; p. 363: filtro SU00300311; p. 364: unión SU00300302. Registrado con `applies_to_unit: false`. | **(ii) Bloqueado, `unverified`.** Falta catálogo oficial de piezas por VIN para la unidad 2019 6AT (y/o documento europeo aplicable). No extrapolar por compartir ZN6/FA20. |

**Balance de la tabla:** ningún ítem pasa a `verified` con este piloto; no hay ninguna promoción nueva admisible. Las únicas especificaciones utilizables (las 9 de S-012) ya estaban verificadas con P2-1, y en sesión seguirían bloqueadas por `engine_code: null`. Las conversiones de unidades son inferencias aritméticas del revisor, no una fuente de verificación.

## 4. Respuestas concretas A–F

### A. Admisibilidad bajo las reglas vigentes
**No es admisible promover ningún dato nuevo usando RM2760U ni S-011 como fuente.**
- **Regla positiva:** `AGENTS.md:19-20,32` exige fuente primaria localizada, aplicabilidad confirmada y dato contrastado; `docs/07-calidad-seguridad-legal.md:30,56-72` exige fuente primaria registrada, edición exacta y aplicabilidad a la unidad; `docs/fuentes.md:3` advierte que una fuente oficial no equivale a verificada para la unidad si no es la edición aplicable.
- **E-SOURCE:** `docs/schemas/README.md:155` y `docs/03-arquitectura.md:198` rechazan toda spec `verified` si **alguna** fuente de `source_refs` no está `located` o no tiene `applies_to_unit: true`. S-011 está registrada pero con `applies_to_unit: false` (`sources.yaml:188-200`); S-010 también (`sources.yaml:174-185`). RM2760U no está registrada en `sources.yaml` y carece de `source_id`, edición europea y localizador en el registro; además su propio readme declara copia no autorizada de TIS/TechInfo en inglés.
- **`conditions` y aplicabilidad:** `docs/schemas/README.md:105-117` exige `applies_to_unit: true` solo si la spec aplica a la unidad de referencia y coincidencia por token de año, mercado, transmisión y motor. La unidad tiene `engine_code: null` (`vehicle.yaml:47`), por lo que ni siquiera las specs de S-012 superan hoy el filtro (`docs/schemas/README.md:126-130`). Para S-011 o RM2760U, poner `applies_to_unit: true` o escribir año 2019, mercado España, transmisión 6AT y motor FA20 sería **falsear la aplicabilidad**: la fuente es BRZ 2020 o Toyota 86 MY2017 de otro mercado, no la edición europea 2019. Eso violaría AGENTS.md:19 (edición/mercado/año), S-01 y la política de `sources.yaml:6`. El filtro por tokens de v0.1 no comprueba modelo/chasis ni edición real de la fuente; la revisión humana debe impedir ese fraude.
- **Veredicto:** 0 ítems nuevos `verified`; los 8 ítems no cubiertos por S-012 permanecen `unverified`; S-012 no se modifica.

### B. ¿Hace falta un ADR/protocolo de «equivalencia de plataforma»?
**Sí sería necesario un ADR y un cambio de contrato si el proyecto quisiera admitir equivalencias entre mercados/modelos como base de `verified`** (afecta a `Source.applies_to_unit`, a la semántica de `conditions` y a `E-SOURCE`/compilador; no basta editar YAML). **Pero no recomiendo crear ese ADR ahora para bendecir estos datos: la vía preferente es esperar/obtener el manual de servicio europeo aplicable.** Mientras no exista, el pack debe seguir fail-closed y el alcance puede limitarse a biblioteca/checklist con datos del manual del propietario.
Requisitos mínimos que exigiría a una equivalencia futura:
1. **Fuente primaria oficial y autorizada** para la unidad o declaración OEM explícita de equivalencia, con edición, mercado, modelo/año, identificador, localizador, fecha de consulta y páginas; nunca una copia no autorizada ni un foro.
2. **Al menos una fuente directamente aplicable** a la unidad (GT86 ZN6 europeo 2019, 6AT, FA20, configuración Euro 6d-TEMP) o un boletín/comunicado oficial de Toyota/Subaru que declare la equivalencia concreta; dos fuentes no aplicables que coinciden entre sí no bastan.
3. **Identidad del objeto y de la operación:** mismo número OEM de pieza cuando se trate de piezas (contrastado en catálogo oficial por VIN, consultado en local), misma configuración de motor/transmisión/emisiones, mismo tipo de rosca/junta/material y misma operación; para puntos de soporte y secuencias de seguridad, documento oficial del ZN6 europeo, no inferencia.
4. **Segunda fuente OEM independiente** cuando haya ambigüedad, redondeos o conflicto (p. ej. manual europeo + boletín técnico oficial, o Toyota + Subaru); si dos fuentes oficiales aplicables chocan, `quarantine` y resolución humana, nunca elegir la más cómoda (S-06).
5. **Herramientas:** mismo número SST o documentación oficial de intercambiabilidad/dimensiones; si la geometría difiere, herramientas y fórmulas de corrección de par separadas (no extrapolar la fórmula del BRZ).
6. **Trazabilidad y condiciones explícitas:** cada dato parte de `unverified`, declara condiciones veraces (año, mercado, transmisión, motor), conserva la fuente de origen y la base de equivalencia, y requiere revisión del Verificador y, si afecta a seguridad, decisión del usuario (`docs/07:56-72`).
7. **Pruebas y reversibilidad:** casos de rechazo `E-SOURCE`/`E-SPEC-COND`, migración de esquema documentada y degradación a bloqueo si aparece una edición aplicable que contradiga la equivalencia.

### C. Procedencia: t3Portal/RM2760U, S-011 y documentos necesarios
- **RM2760U (t3Portal):** su `readme.html` declara ser un «rip» de TIS/TechInfo hecho «without permission» y solo en inglés. No es fuente oficial autorizada ni puede estar en `source_refs` de una spec `verified`; de hecho no está en `sources.yaml` y `docs/fuentes.md:39,75` lo excluye. Como **pista** tiene valor limitado y legítimo: orienta qué campos pedir (pares, SST, secuencia, capacidad en seco) y qué preguntas llevar al manual europeo; sus valores deben quedar `unverified` y fuera de simulación/examen. Como **corroboración ante QA no tiene valor normativo**: no cuenta como segunda fuente, no levanta P2-1, no resuelve conflictos y no puede usarse como oráculo en pruebas; a lo sumo sirve para señalar coincidencias o discrepancias que se investigan en fuentes oficiales. Su origen no autorizado también desaconseja copiar texto o ilustraciones y exige revisión legal si el proyecto se comercializa (`docs/07:87-91`).
- **S-011 (BRZ 2020):** está registrada como referencia con `applies_to_unit: false` (`sources.yaml:188-200`), por lo que **solo es admisible como referencia no normativa** (modo autor/documentación), nunca en `source_refs` de `verified` ni como corroboración suficiente para la unidad. La portada revisada muestra `G4470BE 2020`; el mercado EE. UU. consta en el registro pero no se vio rotulado en las páginas muestreadas, y en todo caso es otro modelo y otro año. No se ha verificado la autorización/licencia de esta copia aportada por el usuario.
- **Documentos oficiales/autorizados necesarios:** manual de servicio/reparación oficial del **Toyota GT86 ZN6 europeo aplicable a 2019** (sección de lubricación FA20: pares, SST, secuencia, capacidad en seco, datos de servicio), su hoja de datos de servicio y la sección de puntos de elevación/soportes; catálogo oficial de piezas OEM **por VIN** consultado en local (VIN nunca en el pack); documentación oficial de herramientas/SST; confirmación de Toyota España/portal del propietario sobre la edición OM18092S o revisión española posterior; plan de mantenimiento oficial aplicable (S-005). Vía natural: toyota-tech.eu (S-008) o red oficial Toyota. Una declaración OEM explícita de equivalencia para un dato concreto sería aceptable solo con los requisitos de B.

### D. Tabla por ítem
La respuesta a D es la **tabla de la sección 3**. En síntesis: (i) solo las 9 specs ya verificadas de S-012 siguen aptas con P2-1; (ii) capacidad en seco, pares de tapón/filtro/unión, junta/vaso, secuencia y puntos de soporte con soportes de gato quedan bloqueados y `unverified`; los cuatro P/N de S-010 quedan `unverified`; (iii) la equivalencia dimensional de los SST y el uso de RM2760U/S-011 como fuente se rechazan. Las diferencias 42 vs 41,7 N·m, 45 vs 45 N·m y 14 vs 14 N·m son compatibles con el mismo valor en kgf·cm redondeado de forma distinta, pero esa es una inferencia del revisor y no una verificación para la unidad. **Ningún ítem cambia de estado con este piloto.**

### E. Conflicto de seguridad y gates que deben prevalecer
1. **Freno y palanca:** RM2760U XF8S §3(e) dice: «When jacking up the vehicle, first release the parking brake and move the shift lever to N». OM18092S p. 394 (S-012, aplicable con P2-1) exige terreno nivelado y estable, freno de estacionamiento firmemente accionado y palanca en **P** (6AT) o **R** (6MT). Debe prevalecer OM18092S p. 394 y descartarse XF8S para la unidad, como ya hace el pack (`procedures/cambio-aceite-y-filtro.md:13,24,58,66,97`). La regla S-06 no obliga a conservar un conflicto cuando una fuente no es aplicable; si en el futuro un manual europeo oficial contradijera a OM18092S, el dato pasaría a `quarantine` y se resolvería con revisión humana.
2. **Arranque del motor:** RM2760U XFN4 paso 7 manda arrancar el motor y comprobar fugas; OM18092S p. 394 prohíbe arrancar el motor cuando el vehículo está sujeto por el gato hidráulico. El paso de arranque/comprobación de fugas **no puede ejecutarse con el coche sostenido solo por el gato** y permanece bloqueado hasta que el manual europeo aplicable fije la secuencia exacta y, como mínimo, el vehículo esté bajado al suelo de forma segura o sobre soportes verificados si el manual europeo lo autoriza expresamente.
3. **Gates/precondiciones que deben prevalecer en el futuro YAML:** (a) gate de elevación con terreno sólido/plano/nivelado, freno firmemente accionado, palanca P en 6AT (R si se habilita 6MT), gato en el punto designado, calzos si procede, y `vehicle.supported_on_jack_stands` solo tras verificar `lift.support_points.*` y usar soportes declarados como equipo de seguridad; nunca trabajar bajo el coche solo con el gato (S-02; `docs/schemas/README.md:138,186`). (b) Gate de arranque con precondición explícita de que el vehículo no está sujeto por el gato (idealmente una precondición booleana de vehículo bajado al suelo, declarada en `states.yaml`), aceite añadido y tapón/filtro instalados a par verificado. Hoy el borrador no es ejecutable y ya advierte la prohibición (`procedures/cambio-aceite-y-filtro.md:15,72`), por lo que el riesgo inmediato está mitigado; el gate debe formalizarse antes de cualquier paso a YAML ejecutable.

### F. ¿Puede cerrar G0 o cambiar G0 = PARTIAL?
**No. G0 sigue en PARTIAL y este piloto no lo modifica.** No aporta ninguna fuente aplicable nueva; por tanto no cierra pares, piezas, SST, secuencia ni puntos de soporte. Siguen fuera: **S-005** (edición/aplicabilidad e intervalo sin confirmar), **perfil de unidad** incompleto (mes de matriculación, `engine_code: null`, acabado, kilometraje, modificaciones, historial), **P2-1** (aplicabilidad de OM18092S a 2019 sin confirmación oficial y S-013 indica «Owner's manual: Without»), **piezas** (sin catálogo oficial por VIN), **Brembo** (sin datos de servicio), recordatorio de mantenimiento (A-11), requisito legal local de residuos (A-12), y entregables de G0 ajenos al piloto (compilador/implementación, wireframe 2D y bindings). El procedimiento `maint.oil_and_filter` debe permanecer `draft` y `executable: false` (`pack.yaml:5,59-62`).

## 5. Hallazgos por severidad

### P0 · Bloqueante
**Ninguno.** No hay dato crítico no aplicable usado en simulación ni fuga de datos personales en el estado actual.

### P1 · Mayor
**Ninguno materializado.** Riesgo condicional: si se importara XF8S (soltar freno y palanca en N) o el paso de arranque de XFN4 como si fueran aplicables, podría inducirse un error peligroso en el coche real (P1). No está en el pack actual; esta revisión rechaza expresamente esa importación.

### P2-1 (heredado) · Reserva de aplicabilidad de OM18092S a la unidad 2019
- **Condición que lo dispara:** usar o promover las 9 specs de S-012 como definitivamente aplicables a la unidad 2019.
- **Impacto observado:** si existiera una revisión española posterior con cambios (p. ej. por Euro 6d-TEMP), los valores de aceite podrían no corresponder a la edición exacta; el riesgo sigue abierto aunque no hay conflicto declarado.
- **Evidencia:** `docs/reviews/2026-12-15-g0-revision-om18092s.md:39-50,131`; S-013 p. 3 «Owner's manual Without»; `sources.yaml:221-231`; `vehicle.yaml:106-220` (reserva P2-1 en las specs verificadas).
- **Severidad:** P2. Se mantiene la reserva y la confirmación por Toyota España/portal/documentación de entrega.

### P2-2 · El piloto no aporta fuente aplicable: 0 promociones nuevas y 8 especificaciones siguen bloqueadas
- **Condición que lo dispara:** intentar promover A-04/A-05/A-06/A-07/A-08/A-09 o la capacidad en seco con RM2760U, S-011 o S-010.
- **Impacto observado:** cualquier cambio a `verified` con esas fuentes dispararía `E-SOURCE` (fuente no registrada o con `applies_to_unit: false`) o exigiría falsear aplicabilidad, con riesgo de habilitar pares, secuencia y soportes no verificados para la unidad.
- **Evidencia:** `docs/schemas/README.md:110-117,155`; `sources.yaml:174-200`; `vehicle.yaml:140-154,223-324`; `procedures/cambio-aceite-y-filtro.md:35-43,58`; tabla de la sección 3.
- **Severidad:** P2 como bloqueo documental; sería P1 si llegara a materializarse en pasos ejecutables.

### P2-3 · Perfil de unidad: `engine_code: null` bloquea las 9 specs verificadas en sesión
- **Condición que lo dispara:** abrir una sesión con el perfil actual (`year: 2019`, `market: España`, `transmission: 6AT`, `engine_code: null`).
- **Impacto observado:** las 9 specs `verified` no se resuelven; el motor debe bloquear con `E-UNIT`/S-05 y explicar que falta el motor confirmado. No hay riesgo de ejecución indebida; el efecto es que el piloto no puede simularse aún ni con los datos de S-012.
- **Evidencia:** `vehicle.yaml:41-48`; `docs/schemas/README.md:110-130`; `docs/reviews/2026-12-15-g0-revision-om18092s.md:229-240`.
- **Severidad:** P2 (dato de perfil pendiente; fail-closed correcto).

### P3-1 (hereda P3-5) · Precisar en el futuro YAML el gate de arranque y el estado de soporte
- **Condición que lo dispara:** convertir el borrador Markdown en procedimiento estructurado ejecutable.
- **Impacto observado:** el borrador ya advierte la prohibición de arrancar con el coche sujeto por el gato (`cambio-aceite-y-filtro.md:15,72-73,88-89`), pero el gate de arranque no está formalizado como precondición booleana ni existe `states.yaml`/spec de puntos de soporte; sin ello no puede demostrarse que el motor impida el paso.
- **Evidencia:** `docs/reviews/2026-12-15-g0-revision-om18092s.md:79-82`; `docs/schemas/README.md:138,186`; `procedures/cambio-aceite-y-filtro.md:22-24,72-73`; `docs/07-calidad-seguridad-legal.md:31,34`.
- **Severidad:** P3 mientras el procedimiento siga `draft`/no ejecutable; debe cerrarse antes de `review`/`validated`.

### P3-2 · S-013 no acredita año 2019 ni mercado España
- **Condición que lo dispara:** citar S-013 como fuente del año o del mercado de la unidad.
- **Impacto observado:** el año 2019 y el mercado España siguen siendo declarados por el usuario; S-013 solo confirma ZN6, 6AT, Brembo, neumáticos/llantas, Euro 6d-TEMP, paquete de clima frío Europa, paquete de destino «Germany, italy» y ausencia de manual a bordo. El pack lo matiza correctamente en `vehicle.yaml:42-44` y `sources.yaml:302`, pero la prosa de algunos documentos puede leerse como si S-013 lo confirmara.
- **Evidencia:** S-013 pp. 1–3 (texto extraído con VIN redactado); `vehicle.yaml:42-47`; `sources.yaml:297-310`.
- **Severidad:** P3 (precisión documental; no altera el bloqueo del piloto).

### P3-3 · `conditions` v0.1 no codifica modelo/chasis ni edición editorial de la fuente
- **Condición que lo dispara:** que un autor declare `applies_to_unit: true` y escriba año/mercado/transmisión/motor de la unidad en una fuente de otro modelo o edición.
- **Impacto observado:** la coincidencia por token podría pasar sin detectar que la fuente es BRZ 2020 o Toyota 86 MY2017; `E-SOURCE` comprueba metadatos, no la verdad editorial del documento. La revisión independiente debe verificar la fuente real; el diseño v0.1 ya reconoce la limitación de tokens (`docs/schemas/README.md:132`).
- **Evidencia:** `docs/schemas/README.md:105-132,155`; `docs/schemas/vehicle-pack.v0.1.schema.json:906-955`; `sources.yaml:188-200`.
- **Severidad:** P3 (requiere metadatos falsos y revisión humana; candidato a mejora de v0.2 con modelo/chasis y comprobación de coherencia editorial).

## 6. Limitaciones y lo no verificado
- **S-011:** revisión selectiva (portada, pp. 3–4, 13, 18, 1178–1180 y muestreo de mercado en primeras 30/últimas 20 páginas), no lectura completa de 4.202 páginas ni de las secciones de herramientas/preparación. El mercado EE. UU. consta en el registro, pero no se confirmó en las páginas revisadas; la no aplicabilidad se sostiene por otro modelo/año y por `applies_to_unit: false`.
- **Ilustraciones:** no se inspeccionaron visualmente las ilustraciones de XF8S, XFN4, S-012 p. 393 ni el despiece de S-011 p. 1178; solo su texto extraído. No se midieron herramientas ni se comprobó equivalencia dimensional de SST.
- **S-013:** solo 3 páginas; sin año de producción y sin mercado España; el VIN se redactó. No se verificó la autenticidad del Techdoc más allá de su contenido y metadatos.
- **S-005, S-008 y datos Brembo:** no se releyó S-005 (sin red y sin acceso al portal), no hay manual de servicio europeo, catálogo por VIN, boletín de campaña ni datos de servicio Brembo. El requisito legal local de residuos no se verificó.
- **Simulador/compilador:** no existe código de compilador/motor en el workspace; no se ejecutaron pruebas de sesión, validación con parser YAML/JSON Schema ni simulación. La afirmación sobre `E-UNIT`/`E-SOURCE` proviene del contrato escrito (`docs/schemas/README.md`), no de una ejecución.
- **Conversión de pares:** la equivalencia 425 kgf·cm ≈ 41,7 N·m y los redondeos asociados son cálculos del revisor; no sustituyen la especificación oficial europea.
- **Para verificar lo pendiente:** manual de servicio oficial europeo GT86 ZN6 2019 (lubricación, preparación/SST, elevación/soportes, datos de servicio), catálogo oficial de piezas por VIN en local, confirmación oficial de la edición OM18092S/revisión posterior, S-005 aplicable, confirmación de `engine_code` y datos completos de la unidad, y datos de servicio Brembo.

## 7. Hashes SHA-256 (primeros 12 hex)

### 7.1 Archivos del workspace
| Archivo | SHA-256 (12 hex) |
|---|---|
| `AGENTS.md` | `9390f8038b7f` |
| `docs/00-resumen-ejecutivo.md` | `b10e24058c21` |
| `docs/03-arquitectura.md` | `660619dc6e2a` |
| `docs/04-hoja-de-ruta.md` | `c53f7aefeb3f` |
| `docs/06-documentacion-gt86.md` | `8453da34ee52` |
| `docs/07-calidad-seguridad-legal.md` | `d1eddde9f549` |
| `docs/fuentes.md` | `d3d2c21ad94d` |
| `docs/reviews/2026-12-15-g0-revision-om18092s.md` | `b4ea279d7a2a` |
| `docs/schemas/README.md` | `33a1ec5be8d8` |
| `docs/schemas/vehicle-pack.v0.1.schema.json` | `312a0795aa93` |
| `vehicle-packs/toyota-gt86-zn6/sources.yaml` | `4e0f504a3987` |
| `vehicle-packs/toyota-gt86-zn6/vehicle.yaml` | `dc817ea1c755` |
| `vehicle-packs/toyota-gt86-zn6/pack.yaml` | `d231afb92e9b` |
| `vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md` | `c3ef0c3d0a9e` |

### 7.2 Documentos locales usados
| Documento | SHA-256 (12 hex) |
|---|---|
| S-012 · `2017-toyota-gt86-owners-manual.pdf` | `9dad778abdde` |
| S-011 · `2020_BRZ_Service_Manual_G4470BE_V1.pdf` | `75679f723f31` |
| S-010 · `PartsList.pdf` | `31125a6a953a` |
| Índice BRZ 2012 · `2012-brz-service-shop-manual.pdf` | `03d2bf79a5bd` |
| S-013 · Techdoc Vehicle Summary (PDF local privado; nombre omitido) | `66c6784d8f8f` |
| t3Portal · `readme.html` | `e074941c86ba` |
| t3Portal · `RM2760U/toc.xml` | `b12dcd7cd6d0` |
| t3Portal · `RM2760U/XFN4` | `64261ab3dba4` |
| t3Portal · `RM2760U/XF8S` | `59b18ba3a0a0` |
| t3Portal · `RM2760U/XFD4` | `9b383341b75d` |
| t3Portal · `RM2760U/XF9T` | `c3d11d15e783` |
| t3Portal · `RM2760U/XF9P` | `cd09733ce51e` |
| t3Portal · `RM2760U/XF9Q` | `b634fe72e9b0` |
| t3Portal · `RM2760U/XF9S` | `c49786a055c4` |
| t3Portal · `RM2760U/XFN3` | `05d765bc95ca` |
| t3Portal · `RM2760U/XFD3` | `effe29f4a9fb` |

---
*Fin del informe. Auditoría independiente; no se modificó ningún archivo del entregable.*