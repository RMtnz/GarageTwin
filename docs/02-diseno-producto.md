# 02 · Diseño de producto y experiencia

> **Nota de alcance (2026-12-15):** el vehículo de la primera vertical es ahora el **Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20)** (pack `subaru-brz-zc6-2020`, ADR-0008), dentro de una plataforma multi-vehículo; el GT86 queda como segundo pack congelado. Los flujos y principios de este documento aplican al pack de trabajo vigente; «Mi GT86» se generaliza a «Mi vehículo» cuando exista UI.

## 1. Usuario y trabajos por resolver

**Usuario inicial:** propietario de un Toyota GT86 ZN6 que quiere hacer mantenimiento o diagnósticos básicos con criterio, antes de decidir si lo hace él, lo supervisa o lo lleva a un taller. Aprende haciendo, pero no quiere pagar el aprendizaje con errores en su coche.

**Trabajos por resolver (JTBD):**
- *"Antes de meterme debajo del coche, quiero ensayar el trabajo completo y saber qué herramientas, piezas, pares y comprobaciones necesito."*
- *"Cuando el coche da un síntoma, quiero practicar el razonamiento diagnóstico y entender qué prueba descarta cada hipótesis."*
- *"Quiero que la documentación de mi GT86 esté ordenada, verificada y adaptada a mi unidad, no repartida entre PDFs y foros."*

**No es el usuario inicial:** taller profesional buscando sustituir su software de diagnosis ni estudiante que necesite certificación oficial. El MVP es una herramienta de preparación y práctica personal.

## 2. Principios de experiencia

1. **El siguiente paso se entiende en dos segundos.** Título corto, verbo de acción, objetivo resaltado en el visor, herramienta requerida visible y consecuencia esperada.
2. **El peligro no se esconde.** Los gates de seguridad son explícitos, bloquean la acción y explican el porqué y cómo resolverlo.
3. **La incertidumbre se muestra.** Un dato `unverified` no se disfraza de bueno: queda marcado y bloquea la simulación; en modo autor se ve qué falta.
4. **El error enseña, no humilla.** Feedback inmediato: qué pasó, por qué, cómo corregirlo y qué medición o comprobación lo detectaría en el coche real.
5. **El 3D acompaña, no secuestra.** El visor 2D siempre está disponible; el 3D se puede desactivar o degradar sin perder funcionalidad.
6. **La sesión deja algo útil.** Siempre se puede exportar un informe/checklist para el taller real, con fuentes y avisos.
7. **Accesible por defecto.** Teclado, foco visible, contraste, texto legible, iconos con etiqueta y ninguna información dependiente solo del color.

## 3. Modos del producto

| Modo | Objetivo | Ayudas | Resultado |
|---|---|---|---|
| **Aprender** | Adquirir el procedimiento correcto | Pistas graduales, siguiente acción sugerida, especificaciones visibles, sin límite de tiempo | Informe con pasos, mediciones y errores explicados |
| **Examen** | Demostrar autonomía | Sin pistas proactivas; solo ayuda de emergencia (abortar) | Puntuación por seguridad, secuencia y precisión; informe con áreas a repasar |
| **Taller real** | Preparar la ejecución física | Consulta de procedimiento, checklist imprimible/exportable, fuentes y herramientas | Checklist con casillas, espacios para mediciones y avisos de seguridad |
| **Diagnosticar** | Practicar razonamiento con síntomas/DTC/datos | Bandeja de pruebas, lectura de datos, hipótesis y verificación | Informe del caso: evidencias, hipótesis descartadas, causa y verificación |
| **Biblioteca** | Encontrar documentación fiable | Búsqueda, filtros por sistema y estado de verificación | Fichas de fuentes, resúmenes y enlaces; nunca manuales completos copiados |

**Regla de cuentas:** una sola sesión puede combinar Aprender/Examen con el informe de Taller real. Diagnosticar es un flujo propio que también termina en informe. La Biblioteca es transversal.

## 4. Arquitectura de información

| Pantalla | Propósito | Elementos clave |
|---|---|---|
| **Inicio / Mi GT86** | Estado de la unidad y siguiente acción recomendada | Ficha de unidad, datos faltantes, trabajos disponibles, campañas pendientes de comprobar, acceso a biblioteca |
| **Trabajos** | Catálogo de procedimientos del pack | Tarjetas por trabajo con riesgo, tiempo orientativo, estado de verificación y requisitos |
| **Taller** | Ejecución del trabajo | Lista de pasos, visor 2D/3D, panel de herramientas/piezas, especificaciones, avisos, historial de eventos |
| **Diagnóstico** | Caso guiado | Resumen del síntoma, DTC, datos en vivo, pruebas disponibles, hipótesis, registro de evidencias |
| **Biblioteca** | Consulta y fuentes | Buscador, filtros, ficha de fuente, fragmento/resumen, estado de verificación |
| **Informe** | Cierre y exportación | Resultado, seguridad, secuencia, mediciones, piezas, fuentes, checklist para el taller real |
| **Ajustes** | Preferencias y datos | Modo 3D/2D, idioma, privacidad, exportar/borrar datos locales, aviso de entorno simulado |

## 5. Flujo principal: un trabajo en modo Aprender

1. **Entrada:** en "Trabajos" se elige *Cambio de aceite y filtro*. La tarjeta muestra riesgo, si faltan datos de la unidad y el estado de verificación.
2. **Preparación:** se confirman condiciones previas (vehículo en plano, motor apagado y temperatura adecuada, freno de mano, calzos, elevación segura). Si falta una, el taller no deja avanzar y explica cómo resolverla.
3. **Herramientas y piezas:** el usuario prepara la bandeja. Puede equivocarse: el motor indica qué falta o qué sobra antes de empezar, sin bloquear la exploración.
4. **Ejecución:** cada paso tiene una acción principal (aflojar, drenar, retirar, instalar, llenar, medir, comprobar). El visor resalta el objetivo; el usuario elige herramienta y actúa. El resultado modifica el estado del vehículo y se registra.
5. **Mediciones y pares:** cuando toca, se abre un campo numérico con unidad, rango y tolerancia procedentes del pack. Si el usuario introduce un valor fuera de rango, el motor explica la consecuencia y permite corregir en modo Aprender; en Examen penaliza.
6. **Verificación final:** nivel de aceite, fugas, testigos, herramientas recogidas, residuos gestionados. Solo entonces se cierra el trabajo.
7. **Informe:** resumen de seguridad, secuencia, precisión, mediciones y fuentes; botón "Exportar checklist para taller real".

## 6. Flujo de diagnóstico formativo

1. **Síntoma:** el caso plantea un síntoma y, si procede, un testigo o DTC. Se indica claramente que es un escenario simulado.
2. **Recogida de evidencia:** el usuario consulta datos en vivo, estados y pruebas disponibles; cada prueba tiene coste/tiempo simbólico y revela información.
3. **Hipótesis:** el usuario formula una o varias hipótesis y elige la siguiente prueba para descartarlas; el sistema guarda el razonamiento.
4. **Confirmación:** se identifica la causa oculta con evidencia suficiente, no por ensayo y error ilimitado.
5. **Reparación y verificación:** se aplica la corrección en el simulador y se comprueba que el síntoma desaparece y que los datos vuelven a rangos coherentes.
6. **Informe:** evidencias, hipótesis descartadas, causa, reparación y límites del caso.

**Caso inicial:** P0301 (fallo de encendido detectado en cilindro 1) con causa oculta y datos sintéticos. No se afirmará que reproduce exactamente la ECU del GT86 hasta que exista validación con documentación y datos reales.

## 7. Modelo de interacción del taller

**Zonas de la pantalla (escritorio):**

| Zona | Contenido | Regla |
|---|---|---|
| Columna izquierda (≈22 %) | Pasos del trabajo, estado, paso actual | Se puede consultar el detalle de pasos anteriores; no se puede saltar un gate sin resolverlo |
| Centro (≈52 %) | Visor 2D/3D, objetivo, anotaciones y estado del coche | El foco visual está en la pieza/objetivo del paso actual; controles de cámara/zoom accesibles |
| Columna derecha (≈26 %) | Herramienta requerida, piezas, especificaciones y avisos | La especificación muestra valor, unidad, tolerancia y fuente; el aviso crítico no se puede ocultar |
| Barra inferior | Acciones disponibles, bandeja, deshacer (solo modo Aprender), cámara, salir | El botón principal refleja la acción actual; nunca hay dos acciones primarias compitiendo |

**Visor 3D del coche completo por zonas (decisión del usuario, 2026-12-15):** el visor 3D parte del vehículo completo modelado (carrocería, vano motor, bajos, ruedas/frenos) y el usuario elige la zona que quiere visitar o reparar; la cámara se aproxima a esa zona y, dentro de ella, a la pieza del paso actual. Es una vista de progresión: el coche completo es el punto de partida y los subconjuntos (lubricación, freno, etc.) se cargan con más detalle bajo demanda. Sigue siendo una proyección enlazada por los bindings del pack (nada de reglas de dominio en el visor) y el visor 2D esquemático permanece como base y fallback real; cada modelo o subconjunto necesita licencia y origen registrados. La creación o licencia de un modelo 3D completo se presupuesta aparte. **Todos los recursos de Toyota TechDoc como fuente 3D (decisión del usuario, 2026-12-16):** se aprovechan los manuales y sus ilustraciones (referencia para modelar geometría propia), los procedimientos, pares y secuencias (animaciones y transiciones), las especificaciones y los tiempos de tarifa fija (escala y duración), el EWD (topología eléctrica), el catálogo de piezas y las herramientas especiales. Se citan localización y fuente; no se reutilizan ilustraciones ni texto literal de Toyota sin consentimiento.

**Simulación de taller 3D (idea registrada, 2026-12-17):** más adelante el visor 3D podrá ir más allá del coche aislado y representar un **taller realista** alrededor del GT86: nave con iluminación de taller, **elevador** (plataforma o de brazos oscilantes, como en RM2098-ES `D105083E02`/`D105261E01`), **gato, soportes de seguridad y calzos** (`D105260E01`), **carro/mesa de herramientas** con las herramientas del paso (torquímetro, SST 09228-22020, vasos, embudo, bandeja de aceite, trapos/EPI), consumibles y residuos, con animaciones ilustrativas de uso y de subida/bajada del elevador. Reglas: el taller es **presentación** (sin reglas de dominio; la validez de acciones, gates y estados sigue en `sim-core`), el **3D es opcional** y el fallback 2D/modelo técnico sigue disponible; cada asset con licencia registrada; pertenece a la fase 3D/jugable posterior a la fidelidad del coche y las piezas, no al MVP inicial. Registrado en `docs/08` E9 (GT-130…GT-134) y en `docs/04` §8. **Estado (2026-12-17):** primer incremento implementado y verificado (GT-130/131/132: nave, elevador de dos columnas con brazos, gato, soportes y calzos, y carro de herramientas en modo «Taller», con estado estático guiado por `vehicle.supported_on_jack_stands` recibido de la API). **Modo juego (feedback del usuario, 2026-12-17):** la sesión del GT86 se presenta como pantalla de juego limpia (sin avalancha de texto; avisos y referencias en el panel Información), con capó practicable, vano motor FA20 con piezas (tapa de llenado, varilla, filtro/unión, cárter/tapón…) con estado visual tomado de la sesión, cámara automática por paso y acciones hechas directamente sobre el coche (clic en la pieza/herramienta, verificación compacta, arranque/paro); todo pasa por la API de `sim-core`. Pendientes: animación de subida/bajada, GT-133 (consumibles/residuos), pulido del vano y tecla física de arranque. **Rumbo de simulador real (decisión del usuario, 2026-12-17):** el modo juego pasa a ser la línea principal de desarrollo, con la meta de un simulador de taller realista con datos y situaciones reales (referencia tipo Car Mechanic Simulator / Automation): notificación de pares de apriete en el momento del apretón y en el HUD (GT-135 implementado), visualización de la elección y el uso de las herramientas sobre la pieza (GT-138/GT-139) y modelado 3D realista —sin low poly— de todas las piezas posibles usando como referencia los assets de la biblioteca (BRM/RM/EWD) y el GLB CC BY 4.0 (GT-136/GT-137). Reglas que no cambian: los valores críticos salen de specs `verified` del pack, el visor no contiene reglas de dominio, las ilustraciones de Toyota no se copian ni redistribuyen (solo referencia interna para modelar geometría propia), cada asset tiene licencia registrada y el fallback 2D/técnico sigue existiendo.

**Acciones del usuario:** seleccionar herramienta o pieza, seleccionar objetivo, aplicar una acción (aflojar, retirar, limpiar, lubricar, instalar, apretar, medir, llenar, comprobar, arrancar/parar). El motor valida precondiciones y muestra feedback en menos de 100 ms percibidos (objetivo de UX, no dato de rendimiento medido).

**Ejemplo de acción y feedback:**

> El usuario intenta retirar el tapón de vaciado sin haber colocado los soportes de seguridad. El motor bloquea, resalta los soportes en el visor, explica el riesgo y muestra cómo resolverlo. Queda registrado como "bloqueo de seguridad", no como paso completado.

## 8. Feedback y evaluación

**Tres dimensiones, en este orden:**

1. **Seguridad (crítica):** ¿se respetaron gates y precondiciones? Un fallo crítico no se compensa con velocidad ni con una secuencia perfecta. En modo Examen, un fallo crítico no resuelto implica no superar la sesión.
2. **Procedimiento:** ¿se hicieron los pasos necesarios en orden válido? ¿Se verificó al final?
3. **Precisión:** ¿herramientas correctas, valores dentro de tolerancia, unidades correctas, residuos gestionados?

**Qué no se premia:** velocidad, clics rápidos, atajos que saltan comprobaciones. El tiempo se registra como información, no como objetivo.

**Informe de sesión:** estado final, pasos completados, bloqueos y errores con explicación, mediciones frente a especificación, fuentes consultadas, pendientes para el taller real y aviso de que la simulación no sustituye al manual ni a un profesional.

## 9. Biblioteca y confianza

- Cada especificación o paso muestra su **fuente** en una ficha desplegable: editorial, edición, mercado, sección/página y estado.
- Los filtros mínimos: sistema (motor, lubricación, frenos, transmisión, chasis, eléctrico), tipo (manual del propietario, manual de servicio, boletín, campaña, dato de unidad) y estado de verificación.
- La búsqueda debe funcionar offline; el MVP usa índice de texto completo local sobre el pack y los resúmenes, no sobre PDFs completos redistribuidos.
- Un resultado sin fuente verificada se muestra como "borrador" y no como procedimiento ejecutable.

## 10. Accesibilidad y ergonomía

- **Teclado:** recorrido completo de pasos, selección de herramientas y acciones; atajos documentados dentro de la app.
- **Foco y anuncios:** foco visible; los cambios de paso, bloqueos y errores se anuncian a tecnologías de apoyo (región viva).
- **Contraste y color:** los estados críticos usan texto e icono además de color; se prueba en modo claro y con zoom 200 %.
- **Movimiento:** opción de reducir animaciones; el visor 3D puede desactivarse y el 2D asume el relevo.
- **Lenguaje:** español inicial; textos claros, sin jerga innecesaria, con glosario de términos de taller.

## 11. Lenguaje visual

- **Sensación:** manual de taller moderno, preciso y tranquilizador; nada de videojuego arcade ni neón.
- **Paleta:** papel cálido (#f7f5f0), tinta (#14171e), verde taller (#2f6f5e) como acento principal, ámbar (#c97b3f) para atención y arcilla (#b06367) para peligro.
- **Tipografía:** DM Serif Display para titulares editoriales, Outfit para interfaz y JetBrains Mono para especificaciones y unidades.
- **Componentes:** tarjetas con borde fino y sombra difusa, fichas de especificación con valor/unidad/fuente, gates de seguridad con icono y texto, visor con marco claro y leyenda.
- La vista visual del plan está en [../visual/garage-twin-plan.html](../visual/garage-twin-plan.html).

## 12. Qué no haremos en el MVP

- No prometeremos "reparar cualquier coche" ni "física exacta": seremos explícitos sobre el alcance y el nivel de fidelidad.
- No incluiremos trabajos de airbags/SRS, alto voltaje, combustible a presión, A/C con refrigerante ni reparación estructural.
- No permitiremos que la IA invente valores ni que el visor 3D sea la única forma de completar un paso.
- No añadiremos cuentas, telemetría ni nube por defecto.
- No copiaremos manuales de servicio completos ni assets de terceros sin licencia.
