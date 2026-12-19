# Plantilla de caso de diagnóstico formativo

> Un caso formativo nunca se presenta como lectura real de la ECU. Si es sintético, se etiqueta como tal en la ficha, en la UI y en el informe.

~~~yaml
---
schema: garage-twin/diagnostic-case@0.1
id: diag.caso
title: "Título del caso"
status: draft
executable: false
synthetic: true
risk: low
sources: []
---
~~~

## 1. Situación inicial y síntomas

Describe el síntoma observable y el contexto (motor, temperatura, condiciones). Sin datos personales.

## 2. DTC y datos de partida

| DTC | Definición | Fuente / estándar | Notas |
|---|---|---|---|
|  |  |  |  |

## 3. Causa oculta (no visible para el usuario)

Documenta la causa raíz simulada y por qué es coherente con el escenario. Debe ser determinista.

## 4. Pruebas disponibles y evidencia que aportan

| Prueba | Datos que revela | Coste/tiempo simulado | Qué hipótesis descarta o apoya |
|---|---|---|---|
|  |  |  |  |

## 5. Hipótesis y reglas de confirmación

- Hipótesis A: evidencia necesaria para confirmarla/descartarla.
- Hipótesis B: idem.

## 6. Reparación y verificación posterior

Describe la acción de reparación y los datos que deben volver a rango. Sin valores específicos del GT86 sin fuente.

## 7. Límites del caso

- Qué NO modela (p. ej., comportamiento exacto de la ECU, modos de fallo no incluidos).
- Por qué es formativo y no diagnóstico oficial.

## 8. Registro de revisión

| Fecha | Revisor | Resultado | Notas |
|---|---|---|---|
|  |  |  |  |
