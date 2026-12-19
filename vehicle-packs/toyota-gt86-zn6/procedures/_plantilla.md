# Plantilla de procedimiento

> Copia este archivo y sustituye los campos. Un procedimiento con datos críticos `unverified` o `quarantine` permanece `draft` y no se ejecuta en simulación.

~~~yaml
---
schema: garage-twin/procedure@0.1
id: sistema.trabajo
title: "Título del trabajo"
status: draft            # draft | review | validated | deprecated
executable: false
risk: medium             # low | medium | high
system: "lubricacion"    # lubricacion | frenos | motor | transmision | chasis | electrico
applies_to:
  make: Toyota
  model: GT86
  chassis_code: ZN6
  market: "pendiente"
  years: "pendiente"
  transmissions: []
estimated_time_min: null
prerequisites: []
required_tools: []
required_parts: []
consumables: []
sources: []
---
~~~

## 1. Objetivo y resultado esperado

Describe qué cambia en el vehículo y cómo se comprueba que el trabajo terminó bien.

## 2. Riesgos y medidas de seguridad

- Riesgo principal, EPI, elevación, fluidos, temperatura, residuos.
- **Gate crítico:** qué debe ser cierto antes de empezar.

## 3. Herramientas y piezas

| ID | Elemento | Cantidad | Notas | Fuente |
|---|---|---|---|---|
|  |  |  |  |  |

## 4. Especificaciones

| ID de spec | Descripción | Valor | Unidad | Tolerancia | Condiciones | Fuente | Estado |
|---|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |  |

## 5. Pasos

| # | ID | Acción | Objetivo | Herramienta | Precondiciones / gate | Spec | Efecto | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 1 |  |  |  |  |  |  |  |  |

## 6. Verificación final

- [ ] Comprobación 1 (con criterio medible).
- [ ] Comprobación 2.
- [ ] Herramientas recogidas, residuos gestionados, vehículo seguro.

## 7. Errores comunes y feedback

| Error | Por qué es incorrecto | Cómo se explica en el simulador |
|---|---|---|
|  |  |  |

## 8. Huecos y bloqueos

- [ ] Dato pendiente → responsable → fuente necesaria.

## 9. Registro de verificación

| Fecha | Revisor | Resultado | Notas |
|---|---|---|---|
|  |  |  |  |
