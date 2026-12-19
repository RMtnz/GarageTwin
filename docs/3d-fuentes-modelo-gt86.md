# Fuentes para el modelo 3D fiel del Toyota GT86 (ZN6) · evaluación (2026-12-17)

Objetivo: sustituir el prototipo esquemático de la fase 3D‑1 por un modelo fidedigno del GT86. Criterio de fidelidad realista: **alta fidelidad visual** (modelo licenciado o escaneo) + **cotas técnicas oficiales** para las zonas de trabajo; el «exactamente igual» literal exigiría CAD del fabricante, que no está disponible.

## Vía A · Modelos CC‑BY/CC0 en internet (Sketchfab)

| Modelo | Autor | Licencia | Geometría | Valoración |
|---|---|---|---|---|
| [Toyota GT86 3D Model (Free)](https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0) | Mpgs.studio3DModels | **CC BY 4.0** (atribución) | 610,6 mil vértices; ~1,2 M triángulos | Candidato preferente por detalle y licencia permisiva; hecho en Blender; descarga gratuita con cuenta Sketchfab |
| [toyota gt 86](https://sketchfab.com/3d-models/toyota-gt-86-27aa106c5d2e4f248fdc8c351ce54554) | klikker228666 | **CC BY 4.0** | 92,5 mil vértices; 178,5 mil triángulos | Ligero, apto para web; menor detalle |
| [Upgraded Toyota GT‑86](https://sketchfab.com/3d-models/upgraded-toyota-gt-86-7ade262b6434422089ef5d901e6d92cc) | DRIVER‑FIRE | **CC BY 4.0** | 891,6 mil vértices; ~1,6 M triángulos | Muy detallado pero es una versión modificada («upgraded»; Brembo/Recaro), no de serie |
| [Toyota 86 2020](https://sketchfab.com/3d-models/toyota-86-2020-91ad48e67740423a8cf37ead8e96fa4c) | ItsDiyor | **CC BY 4.0** | 115,5 mil vértices; 208,3 mil triángulos | Modelo 2020 (posible paragolpes distinto al de la unidad 2019); comprobar fidelidad |
| [2014 Toyota GT86 ZN6](https://sketchfab.com/3d-models/2014-toyota-gt86-zn6-e595b4a9f4c847dfb9d2966e200b3a6a) | SIU Car Garage | **CC BY‑NC 4.0** (no comercial) | 56,8 mil vértices; 91 mil triángulos | Año correcto (ZN6) pero licencia no comercial: no apta si el programa se distribuye o comercializa |

Requisitos para usar cualquiera: verificar la licencia en la ficha, conservar autor/URL/atribución, inscribirla en `assets/licenses.yaml` del pack y mostrar la atribución en la app/documentación. **Ningún modelo se ha descargado todavía**: la descarga de Sketchfab exige sesión de usuario (no se leen credenciales).

## Vía B · Escaneos 3D del GT86 encontrados en internet

- **Illumaesthetic · Subaru BRZ / Scion FR‑S / Toyota GT86 (ZC6/ZN6) 3D Scan (2013‑2020)**: escaneo real con Artec Eva, precisión ~0,5 mm, STL/.blend (250–750 MB), pre‑alineado y espejado en ejes XYZ. **Precio 500 USD**; enlace de descarga por correo (7 días). Licencia: desarrollo comercial completo solo para la organización compradora; prohibida la redistribución fuera de ella. Es la opción de **máxima fidelidad**; requiere compra del usuario.
- **Sketchfab · Toyota GR86 body/chassis 3D scan** (modception): escaneo en alta resolución pero de **GR86 (ZN8, generación nueva)** — no aplicable al ZN6; solo datos de escaneo, sin dibujos ni dimensiones.
- No se ha encontrado ningún escaneo 3D gratuito específico del **GT86/86/BRZ ZN6**.

## Vía C · Modelado propio desde planos y assets de la biblioteca

La biblioteca privada contiene la **BRM BM2098** con la sección **«DIMENSIONES DE LA CARROCERÍA»**: 28 temas con distancias oficiales punto a punto en mm y 22 ilustraciones (p. ej. `biblioteca-privada/GT86/_assets/BRM/K139438E01.png` puertas, `K139450E01.png` vano motor, `K139447E01.png` travesaño trasero). Temas destacados (ruta `biblioteca-privada/GT86/BRM-ES/topics/`): `rm1000000011dmv` (travesaño suspensión trasera), `rm1000000011dmt`/`dmx` (travesaño y vano motor), `rm1000000011dmp` (puertas delanteras), `rm1000000011dn1` (distancias bidimensionales), `rm1000000011dmo`…`dn0` (valores de referencia y variantes por fecha 201606).
- Uso interno: las ilustraciones y cotas de la BRM/RM no se reproducen en `docs/` ni en assets redistribuibles; sirven de referencia para modelar geometría propia.
- Fidelidad esperable: proporciones y zonas técnicas correctas (bajos, cárter, tapón, filtro, unión, apoyos, travesaños); el aspecto exterior fino (superficies, ópticas, llantas) será aproximado salvo que se combine con un modelo/escaneo licenciado.

## Plan propuesto

1. **3D‑2 (en curso)**: refinar el modelo procedural con las cotas BRM/RM y los assets de la biblioteca (proporciones, bajos/lubricación, vano motor, travesaños) — documentando cada cota con su tema. Mantener el aviso «ilustrativo» hasta la validación.
2. **3D‑3**: integrar el exterior fiel desde un **modelo CC BY 4.0** (preferencia: Mpgs.studio o klikker228666; verificar fidelidad al ZN6 2019) o desde el **escaneo Illumaesthetic (500 USD)**; validar escala con las cotas BRM; registrar licencia y atribución; cargador GLB en `packages/viewer-3d`.
3. **3D‑4**: animaciones, despiece, herramientas, bindings del pack y modo jugable.

Nota: los modelos CC BY/NCon de Sketchfab y el escaneo Illumaesthetic son obras de terceros; su uso debe respetar su licencia (atribución / no comercial / no redistribución) y no se presentan como CAD oficial de Toyota/Subaru.

## Descarga realizada (2026-12-17)

- **Modelo elegido:** *Toyota GT86 3D Model (Free)* de **Mpgs.studio3DModels** (CC BY 4.0), formato **GLB** de Sketchfab descargado con la cuenta del usuario.
- **Guardado en:** `biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/toyota_gt86_3d_model_free.glb` (37 399 636 bytes; SHA-256 `808EADC1618B08F79A478560CFBE5A03F1ADF066ABB924C0ED06BBB185FE0FC5`) y `ATRIBUCION.md` con autor, fuente, licencia y texto de atribución.
- **Método:** descarga desde el diálogo de Sketchfab; el archivo íntegro se recuperó de la caché del navegador y se copió a la biblioteca privada (sin diálogo de guardado manual).
- **Otros candidatos CC BY 4.0 (no descargados):** *toyota gt 86* (klikker228666): GLB 15,1 MB con texturas a 1024 px o 43,5 MB a 4096 px; *Toyota 86 2020* (ItsDiyor): GLB 17,4/22,2 MB; *Upgraded Toyota GT‑86* (DRIVER‑FIRE): GLB 49,3 MB. *2014 Toyota GT86 ZN6* (SIU): 5,1 MB pero CC BY‑NC.
- **Siguiente:** añadir carga GLB al visor 3D propio (parseo glTF 2.0 binario y render WebGL) y validar escala/encaje con las cotas BRM; registrar la licencia en `assets/licenses.yaml` al integrarlo en el pack.

## Assets de la biblioteca para el modelado real de piezas (decisión del usuario, 2026-12-17)

El usuario fija el rumbo de un **simulador real** (referencia tipo Car Mechanic Simulator / Automation): modo juego como línea principal, pares de apriete notificados, elección y uso de herramientas visualizados y **modelado 3D realista (sin low poly) de todas las piezas posibles** usando los assets de la biblioteca. La biblioteca privada `biblioteca-privada/GT86/` contiene miles de ilustraciones y documentos técnicos (6.718 PNG y 485 SVG en total; p. ej. 399 ilustraciones en `_assets/BRM`, 5.581 en `_assets/RM`, además de EWD/NCF y 12 PDF), el GLB CC BY 4.0 del coche y el resto de fuentes registradas.

- **Uso permitido:** referencia interna para modelar geometría propia de alta fidelidad (formas, proporciones, disposición de piezas y cotas cuando existan, citando tema y fuente).
- **Límite de licencia:** las ilustraciones y textos de Toyota no se copian, extraen ni redistribuyen como texturas o mallas; no se incorporan a assets del proyecto fuera de `biblioteca-privada/`. Cada malla nueva es geometría original de GarageTwin con su licencia registrada.
- **Plan:** GT-137 (inventario y fichas de referencia por pieza) → GT-136 (modelado 3D real sin low poly, con presupuesto de rendimiento y degradación) → GT-138/GT-139 (herramientas y avisos de par) → GT-140 (más verticales reales con datos verificados). El inventario de referencias por pieza está en `docs/3d-referencias-piezas-gt86.md` (GT-137) y el detalle de tickets en `docs/08` E9.

## Fotos de la unidad y modelado asistido (ADR-0015 · 2026-12-18)

El propietario señaló el 2026-12-18 que el vano motor actual (geometría procedural ilustrativa de `packages/viewer-3d/src/bay.js`, sin escala) no se parece a la realidad y que dispone de fotos del vano motor real. La línea acordada en [ADR-0015](adr/ADR-0015-modelado-asistido-fotos-y-biblioteca.md) usa esas fotos como **referencia de presentación** (nunca como fuente de datos de seguridad) y prepara un flujo futuro de generación asistida del vehículo desde fotos y manuales.

**Dónde viven las fotos.** En almacenamiento local privado fuera del repositorio versionado: `C:\Users\usuario\Documents\GarageTwin\privado\GT86\fotos-vano\` (en este equipo), con `LEEME.md` (protocolo de captura) y `manifest.local.json` (sin VIN ni matrícula; 6 fotos registradas el 2026-12-18 a las 18:44 CET: 4 del vano y 2 de rueda/freno). La auditoría visual del vano actual frente a las fotos está en [3d-auditoria-vano-fotos-gt86.md](3d-auditoria-vano-fotos-gt86.md). No se copian a `docs/`, `vehicle-packs/`, `visual/` ni a Git; se recomienda recortar o enmascarar matrícula, VIN, documentos y personas y revisar EXIF/GPS.

**Tomas que ayudan:** vano completo con el capó abierto (3/4 frontal izquierda y derecha, y cenital), laterales del vano, acercamientos a tapa de llenado, varilla, filtro y unión, cárter/tapón de vaciado, caja de aire/admisión y batería, vista de bajos si es posible (con el coche elevado y con seguridad, nunca bajo un coche sostenido solo por el gato) y al menos una foto con referencia de escala; luz uniforme y cámara recta.

**Uso previsto (F0):** auditoría visual actual vs. foto con discrepancias priorizadas; corrección de `bay.js`, anclas de hotspots y presets de cámara (ticket GT-151); comparativa foto/render; vista previa y verificación en navegador + QA. Las fotos no se incrustan como texturas en el entregable.

**Límites:** no se derivan de fotos o ilustraciones pares, capacidades, secuencias, precondiciones, gates ni mediciones (siguen exigiendo spec `verified`; las aproximaciones de identificación se rigen por ADR-0014); los manuales TechDoc/BRM/RM son solo referencia interna y no se copian ni se usan como texturas; el GLB CC BY 4.0 se mantiene con atribución; la geometría nueva es propia de GarageTwin con su licencia registrada. El uso comercial o la publicación de las fotos exige decisión expresa del propietario (GT-154).

**Resultado (2026-12-18 ~20:10 CET).** F0 cerrada: el Diseñador de Taller 3D ejecutó el rework del vano (`packages/viewer-3d/`, GT-151) con las tres fotos privadas del vano (`vano-02`, `vano-03`, `vano-04`; la frontal no se usó) como referencia de presentación, y QA independiente emitió **PASS** (0 P0/P1/P2; 8 P3 menores) en [reauditoría QA](reviews/2026-12-18-reauditoria-vano-fotos-gt151.md) (SHA-256 `8170F9BE…50A3`, 39 983 bytes). Detalle de hallazgos y seguimiento en [3d-auditoria-vano-fotos-gt86.md](3d-auditoria-vano-fotos-gt86.md). Las fotos siguen siendo privadas y no se han copiado al workspace.

**F1 implementada (2026-12-18 ~23:30 CET).** El contrato de escena de presentación y el modo comparación foto↔render están implementados en `packages/viewer-3d/` (`docs/3d-contrato-escena-presentacion.md`, ya vigente): la escena GT86 se describe con datos equivalentes (anclas y presets idénticos, geometría bit a bit igual), la comparación se hace con la herramienta local `tools/compare.ts` cargando la foto solo en memoria, y los puntos de control viven en la ficha privada del propietario (nunca en el repositorio; en el repo solo hay fixtures sintéticos). Las fotos privadas siguen siendo solo referencia de presentación y no se han usado en la verificación automática ni se han copiado al workspace. Detalle y límites en el README del visor §26–§27 y en la reauditoría QA `docs/reviews/2026-12-18-reauditoria-gt152-f1-contrato-y-comparacion.md` (PASS, 0 P0/P1/P2; 9 P3 → GT-160).

