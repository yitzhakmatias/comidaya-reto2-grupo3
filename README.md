# ComidaYa · Reto 2 · Decisiones y deuda técnica (Grupo 3)

Proyecto final del módulo 7, **Arquitectura de Software**.
Entregamos **un solo archivo Markdown**, `entrega-grupo-3.md`, que sigue la plantilla `docs/entrega/plantilla-entrega.md` del proyecto ComidaYa sin cambiar números ni títulos de sección.

> **Encargo:** el inversor pide un informe de riesgos técnicos: qué decisiones se tomaron, cuáles nadie tomó, cuánta deuda arrastramos y qué pagamos primero.
> **Dónde mirar en ComidaYa:** `src/app.module.ts`, `src/pedidos/`, `src/pagos/`, `src/reportes/`, `src/asignacion/`, `src/utils/`, `datos-semilla/` y `docs/`.
> **Incidentes de partida:** INC-03, INC-09, INC-13, INC-16.

## Reparto del trabajo

| Integrante | Rol | Secciones | Archivos |
|---|---|---|---|
| Yitzhak | Arquitecto | 4 · ADR, 3.2 · ATAM ligero | `secciones/4-adr.md`, `secciones/3.2-atam.md` |
| Carlos | Analista | 1 · Diagnóstico, 2 · Incidentes → causas, 3.1 · Decisiones implícitas | `secciones/1-diagnostico.md`, `secciones/2-incidentes.md`, `secciones/3.1-decisiones-implicitas.md` |
| Hugo | Documentador | 5 · C4, 3.4 · Plan de pago, armado final (0 · Portada y 7 · Fuentes) | `secciones/5-c4.md`, `secciones/3.4-plan-de-pago.md`, `secciones/0-portada.md`, `secciones/7-fuentes.md` |
| Antonio | Abogado del diablo | 6 · Riesgos, 3.3 · Inventario de deuda, revisión de todo | `secciones/6-riesgos.md`, `secciones/3.3-deuda.md` |

Pesos de la nota: diagnóstico 30 %, propuesta 30 %, C4 15 %, incidentes 10 %, ADR 10 %, riesgos 5 %.

**Regla clave:** un problema inventado o sin evidencia (archivo y línea) **resta puntos**.

## Qué pide cada sección (ficha del Reto 2)

- **3.1 Decisiones implícitas.** Tabla: qué se decidió sin escribirlo, dónde se ve, qué consecuencia tiene hoy.
- **3.2 ATAM ligero.** Escenario: *viernes 20:00, 5000 pedidos en 15 minutos; ningún repartidor recibe dos pedidos a la vez y ningún cliente paga sin tener pedido.* Atributos, puntos de sensibilidad, trade-offs y riesgos en la v0.
- **3.3 Inventario de deuda priorizado.** Descripción, evidencia, interés semanal, esfuerzo S/M/L, prioridad, y por qué ese orden.
- **3.4 Plan de pago.** Qué se paga en 4 semanas y cómo se evita que la deuda vuelva (reglas, revisiones, pruebas, métricas).
- **4 · ADR mínimos:** ADR-001 asignación de repartidores (al menos 3 estrategias), ADR-002 persistencia (JSON o cambiar), ADR-003 pago y repartidor al cancelar.
- **5 · C4:** contexto y contenedores completos; componentes = módulos de la API **sin ciclos** (pedidos, pagos, reportes/liquidación, asignación, configuración de comisiones, utilidades repartidas).

## Cómo trabajamos

Ver [CONTRIBUTING.md](CONTRIBUTING.md). En resumen: cada uno edita **solo sus archivos** en `secciones/`, sube su evidencia a `evidencia/`, y al final se arma el entregable con `node unir.mjs`.

## Fechas

| Hito | Fecha |
|---|---|
| Cada rol sube su parte | ________ |
| Antonio revisa el archivo armado | ________ |
| Entrega final del grupo | ________ |
