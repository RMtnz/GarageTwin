# Referencias 3D de la biblioteca para piezas del GT86 (GT-137 · 2026-12-17)

Inventario de solo lectura (agente `explore`) de los assets de `biblioteca-privada/GT86/` útiles como **referencia interna** para modelar en 3D realista (sin low poly) las piezas del cambio de aceite y filtro del Toyota GT86 (ZN6, 2019, FA20, Europa/España).

> **Licencia y uso:** las ilustraciones de Toyota TechDoc (RM2098-ES, BRM-ES) son solo referencia interna para modelar geometría propia; **no se copian, extraen ni redistribuyen** como texturas o mallas ni salen de `biblioteca-privada/`. El GLB del coche es **CC BY 4.0** (Mpgs.studio3DModels, ver `ATRIBUCION.md`) con atribución obligatoria.

> **Catálogo vigente (GT-163, 2026-12-19):** el inventario consolidado de todas las piezas documentadas del GT86 y su estado en el visor 3D está en `docs/3d-catalogo-piezas-gt86.md`.

## Inventario por pieza

| Pieza / zona | Temas (ruta relativa a `biblioteca-privada/GT86/`) | Ilustraciones (`_assets/`) | Qué muestra (breve) | Cotas / escala |
|---|---|---|---|---|
| Tapón de vaciado del cárter y junta | `RM2098-ES/topics/rm1000000011c44.html` (componentes); `rm1000000011c43.html` (paso de vaciado) | `_assets/RM/U146691E03.png`; `_assets/RM/A276044.png` (contexto) | Despiece con tapón de vaciado + junta nueva (42 N·m) y su disposición en el bloque; sin vista aislada del tapón | Parcial (posición y proporción relativa; sin cotas) |
| Cárter de aceite | `rm1000000011c44.html`; `rm1000000011c43.html` | `U146691E03.png`; `A276044.png` | Cárter contextualizado en el bloque/vista inferior; **no hay tema ni despiece dedicado del cárter** | Parcial (volumen y proporción; sin cotas) |
| Subconjunto del filtro de aceite | `rm1000000011c43.html`; `rm100000001iggk.html` (variante 201903); `rm1000000011c44.html` | `_assets/RM/A276044.png`; `_assets/RM/U146691E03.png`; `_assets/RM/I000453.png` | Filtro cilíndrico vertical con tapa ranurada atacado desde arriba por la SST; `U146691E03` marca «14 (143, 10)» | Parcial (forma y altura relativa; sin diámetros) |
| Unión (soporte) del filtro | `rm1000000011c43.html`; `rm100000001iggk.html`; `rm1000000011c44.html` | `_assets/RM/A276915.png`; `_assets/RM/U146691E03.png` | Unión desmontada con rosca central, hexágono y junta anular; `U146691E03` marca «45 (459, 33)» | Parcial (geometría de la unión; sin cotas) |
| Tapa de llenado, boca y varilla | `rm1000000011c44.html` (tapa y junta); `rm1000000011c4d.html` (mención a la varilla) | `_assets/RM/U146691E03.png` | Tapón de llenado roscado con junta anular sobre la tapa de balancines; **no hay ilustración de la varilla** (`A276043.png` es el manómetro de presión) | Parcial (tamaño relativo y posición; sin cotas) |
| SST 09228-22020 y llaves/vasos | `rm1000000011boc.html`; `rm1000000011bod.html`; `rm1000000011c43.html` | `_assets/RM/I000453.png`; `_assets/RM/I102194.png` | Llave de filtro tipo copa con muescas, ranura central y hexágono para carraca; cubo profundo 19/24 mm | Sin cotas (forma y proporción) |
| Vistas del vano motor y bajos (BRM) | `BRM-ES/topics/rm1000000011dmx.html`, `…1dmo.html`, `…1dmr.html`, `…1dms.html`, `…1dmt.html`, `…1dmu.html`, `…1dmz.html`, `…1dn0.html`, `…1dn1.html` | `_assets/BRM/K139450E01.png` (vano cenital con cotas A–E/a–e: A–C 361, B–E 671, A–B 79, C–E 606, D–E 149 mm); `K139437E01.png` (despiece del vano); `K139441E01.png`–`K139443E01.png` (bajos); `K139444E01.png`–`K139446E01.png` (travesaño); `K139452E01.png`–`K139454E01.png` (valores de referencia) | Vistas oficiales con puntos de medida y cotas en mm | **Sí (cotas oficiales)** para escala y ubicación del vano y bajos |
| Puntos de elevación / soportes / plataforma | `RM2098-ES/topics/rm1000000011bnh.html` | `_assets/RM/D103831E01.png`, `D105260E01.png`, `D105083E02.png`, `D105261E01.png` (copias también en `_assets/BRM/`) | Soporte con protección de goma, vista inferior con posiciones de gato/apoyo y centro de gravedad, elevador de brazos y plataforma | Parcial (cotas del acoplador; posición relativa) |
| Modelo GLB del coche | `modelos-3d/mpgs-toyota-gt86-ccby/ATRIBUCION.md` | `modelos-3d/mpgs-toyota-gt86-ccby/toyota_gt86_3d_model_free.glb` (37.399.636 bytes; SHA-256 `808EADC1…`) | GT86 completo exterior/interior (≈610,6 mil vértices / ~1,2 M triángulos); no es CAD oficial | Proporciones del coche completo; sin cotas internas |

## Lo que NO se encontró
- Tema o despiece dedicado del **cárter de aceite** ni del **tapón de vaciado/junta** como piezas sueltas (solo contextualizados en `U146691E03`/`A276044`).
- Ilustración específica de la **varilla de nivel de aceite** (solo mención textual) ni de la **boca de llenado** aislada.
- Vistas del vano motor en `_assets/RM`; las vistas con cotas están en `_assets/BRM`.
- Planos o cotas de las piezas internas (diámetro del filtro, rosca de la unión…).
- Assets 3D de piezas concretas: solo existe el GLB del coche completo.

## Orden recomendado para modelar el vano motor
1. `_assets/RM/U146691E03.png` → filtro, unión, tapón de llenado + junta y tapón de vaciado + junta, y su disposición sobre el bloque.
2. `_assets/RM/A276915.png` → detalle de la unión del filtro (rosca, hexágono, junta).
3. `_assets/RM/A276044.png` → filtro instalado y contexto de acceso (manguitos/racers).
4. `_assets/RM/I000453.png` e `I102194.png` → SST 09228-22020 y vaso profundo.
5. `_assets/BRM/K139450E01.png` y `K139437E01.png` (vano con cotas) y `K139441E01`/`K139442E01`/`K139444E01` (bajos y travesaño) → escala y ubicación.
6. `_assets/BRM/D105260E01.png`/`D105083E02.png` y el GLB `toyota_gt86_3d_model_free.glb` → silueta completa y puntos de apoyo.
