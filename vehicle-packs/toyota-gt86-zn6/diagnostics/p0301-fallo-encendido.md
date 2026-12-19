# P0301 · Fallo de encendido en cilindro 1 (caso formativo)

> **Estado:** `draft` · **No ejecutable** · **Escenario sintético**
> Ficha inicial para el diseño del caso en el Tramo 3. Todavía no define causa oculta, datos ni pruebas; esos elementos deben diseñarse, documentarse y revisarse antes de usarse. No es una lectura de la ECU real ni un procedimiento oficial de diagnóstico.

## 1. Definición y encuadre

P0301 es la denominación genérica OBD-II para "fallo de encendido detectado en el cilindro 1". El caso se usará para practicar razonamiento diagnóstico: obtener evidencia, formular hipótesis, descartar y confirmar antes de reparar y verificar.

## 2. Objetivo formativo

- Leer y contextualizar un DTC genérico.
- Distinguir datos relevantes de ruido.
- Elegir pruebas que aporten evidencia y descartar hipótesis.
- Confirmar una causa raíz con evidencia, reparar en el simulador y verificar la desaparición del síntoma.

## 3. Elementos por diseñar (responsable: Ingeniero de Diagnóstico OBD + Archivista GT86)

| Elemento | Estado | Nota |
|---|---|---|
| Contexto del caso (motor, temperatura, carga, síntoma) | Pendiente | Escenario sintético documentado |
| Datos de partida (DTC, freeze frame, datos en vivo) | Pendiente | Deben ser coherentes y deterministas; sin presentarlos como valores reales del GT86 |
| Causa oculta | Pendiente | No definida todavía |
| Pruebas disponibles | Pendiente | Cada una con evidencia, coste simulado y qué hipótesis prueba/descarta |
| Reglas de confirmación | Pendiente | No se puede resolver por azar ni por probar todo sin coste |
| Reparación y verificación | Pendiente | Debe incluir comprobación posterior a la reparación |
| Límites y fuentes | Pendiente | Separar estándar genérico de datos específicos del ZN6 |

## 4. Reglas de seguridad y etiquetado

- La UI mostrará siempre **"Escenario simulado · fines formativos"**; no se conectará a un coche real para "resolverlo".
- El caso no enseñará a borrar DTC ni a sustituir piezas por ensayo y error sin evidencia.
- Los valores específicos del GT86 (PIDs, rangos, tablas de diagnóstico) requieren fuente oficial; hasta entonces, el escenario usará datos sintéticos explícitos y no los presentará como especificaciones del vehículo.
- La captura OBD-II real, si se añade, será de solo lectura y se etiquetará como "captura real", separada de la simulación.

## 5. Criterio para pasar a `review`

- [ ] Todos los elementos de la tabla anterior definidos.
- [ ] Escenario determinista con pruebas que cubran el camino correcto y al menos un camino incorrecto.
- [ ] Revisión técnica y de etiquetado por el Verificador.
- [ ] Registro de fuentes y límites completo.
