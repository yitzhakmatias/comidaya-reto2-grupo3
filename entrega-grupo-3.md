# Proyecto final · ComidaYa · Reto 2: «Nadie sabe por qué está hecho así»

---

## 0. Portada

| Campo | Valor |
|---|---|
| Grupo | 3 |
| Reto | 2 · Decisiones y deuda técnica |
| Fecha de entrega | AAAA-MM-DD |

**Integrantes y autoría.** Quién escribió cada sección (puede ser más de una persona por sección).

| Integrante | Rol en el grupo | Secciones que escribió |
|---|---|---|
| Yitzhak | Arquitecto | 4, 3.2 |
| Carlos | Analista | 1, 2, 3.1 |
| Hugo | Documentador | 5, 3.4 |
| Antonio | Abogado del diablo | 6, 3.3, revisión |

---

## 1. Diagnóstico

<!-- Responsable: Carlos -->

Los problemas de arquitectura que encontraron **en la zona de su reto**. Uno por fila.

- **Evidencia**: el archivo y la línea (o el rango) donde se ve el problema, por ejemplo `src/pedidos/pedidos.service.ts:89-93`. Un problema sin evidencia no cuenta.
- **Principio / patrón / atributo**: lo que se viola o lo que se afecta (SRP, DRY, MVC, invariante de dominio, acoplamiento, consistencia, confidencialidad, disponibilidad…).
- **Qué pasa y por qué**: la causa, en dos o tres frases. No basta con decir "está mal": explica el mecanismo.
- **Cómo lo comprobaron**: qué hicieron para verlo (una petición con curl o Postman, un cambio en un simulador, leer el código, una prueba).
- **Impacto**: a quién le duele y cómo (cliente, restaurante, repartidor, negocio, equipo).

| ID | Incidente | Evidencia | Principio / patrón / atributo | Qué pasa y por qué | Cómo lo comprobaron | Impacto |
|---|---|---|---|---|---|---|
| D-01 | INC-NN o "—" | `src/…:NN` | | | | |
| D-02 | | | | | | |

> *Con calidad gana más que con cantidad: un problema inventado o sin evidencia **resta puntos**.*

---

## 2. Relación incidentes → causas

<!-- Responsable: Carlos -->

Para **cada incidente** que la ficha de tu reto lista como punto de partida, indica qué problema del diagnóstico lo explica. Si un incidente tiene varias causas, nómbralas todas. Si no lograron explicarlo, escriban "no explicado" y qué intentaron.

| Incidente | Lo explica | Cómo se reproduce (pasos o petición) |
|---|---|---|
| INC-03 | | |
| INC-09 | | |
| INC-13 | | |
| INC-16 | | |

---

## 3. Propuesta

La propuesta de arquitectura para resolver lo que diagnosticaron. **Las subsecciones (3.1, 3.2…) las define la ficha de tu reto** en `docs/retos/`: cópialas con sus títulos.

### 3.1 Decisiones implícitas

<!-- Responsable: Carlos -->

### 3.2 ATAM ligero

<!-- Responsable: Yitzhak -->

**Escenario.** «Viernes 20:00: entran 5000 pedidos en 15 minutos; ningún repartidor recibe dos pedidos a la vez y ningún cliente paga sin tener pedido.»

**Atributos en juego.** Rendimiento (5000 / 900 s ≈ 5,5 pedidos por segundo), consistencia (asignación y cobro), disponibilidad (pasarela, mapas y POS pueden estar lentos) y corrección del dinero.

**Árbol de utilidad (resumido).**

| Atributo | Escenario concreto | Importancia / dificultad |
|---|---|---|
| Rendimiento | 5,5 pedidos/s sostenidos durante 15 min sin que la latencia crezca con el historial | Alta / Alta |
| Consistencia | Ningún repartidor queda con dos pedidos activos a la vez | Alta / Alta |
| Corrección del dinero | Ningún cobro APROBADO sin pedido guardado; comisión = la del contrato | Alta / Media |
| Disponibilidad | Si la pasarela o mapas tardan, el pedido no queda a medias | Media / Media |

**Puntos de sensibilidad** (una decisión que mueve mucho un atributo):

| Decisión | Evidencia | Atributo que mueve | Qué pasa en el escenario |
|---|---|---|---|
| Persistencia en archivos JSON completos (D-05) | `src/utils/utils.ts:11-19` | Rendimiento, consistencia | Cada pedido lee y reescribe el archivo entero: la latencia crece con el historial y dos escrituras simultáneas se pisan. |
| Asignación «leer, decidir, escribir» con un `await` en medio | `src/pedidos/pedidos.service.ts:134-143` | Consistencia | Entre leer `repartidores.json` y escribirlo pasan llamadas a terceros; dos pedidos pueden elegir al mismo repartidor DISPONIBLE. |
| Orden «cobrar primero, guardar al final» | `src/pedidos/pedidos.service.ts:121, 189-191` | Corrección del dinero | Si algo falla entre el cobro y el guardado, el cliente paga y no hay pedido. |
| Criterio de asignación «primero del archivo» (D-03) | `src/asignacion/estrategias.ts:8-15` | Calidad del servicio | Con carga, siempre se ocupan primero los mismos repartidores, estén donde estén (INC-09). |

**Puntos de compromiso** (trade-offs):

| Decisión | Mejora | Empeora |
|---|---|---|
| Asignar al más cercano (ADR-001) | Calidad del servicio, minutos por pedido | Si se usa mapas por candidato: N consultas pagas y más latencia. Por eso ADR-001 usa línea recta y mapas solo para el ETA del elegido. |
| Guardar el pedido antes de cobrar (estado `PENDIENTE_PAGO`) | Consistencia y corrección del dinero | Complejidad: un estado más y una compensación si el cobro falla. |
| Base relacional en vez de JSON (ADR-002) | Consistencia (transacciones, bloqueos), varias instancias | Costo de migración y de operar la base. |
| Cancelación con compensaciones (ADR-003) | Corrección del dinero, repartidores disponibles | Necesita reembolso en la pasarela (hoy no existe) y estados intermedios. |

**Riesgos encontrados en la v0** (frente al escenario):

- **R1 · Doble asignación bajo concurrencia** (sensibilidad 2): la v0 no tiene bloqueo ni transacción alrededor de `repartidores.json`.
- **R2 · Cobro sin pedido** (sensibilidad 3): el cobro ocurre antes de guardar el pedido y no hay compensación.
- **R3 · Una sola instancia**: las sesiones viven en un `Map` del proceso (`src/auth/auth.controller.ts:6`, D-06) y la persistencia es un archivo local (D-05); no se puede escalar horizontalmente para absorber el pico.
- **R4 · Terceros sin límite de tiempo**: la latencia de la pasarela, mapas y el POS se suma a cada pedido sin timeout.

**No riesgos** (decisiones que soportan bien el escenario):

- El cálculo del total en el servidor es determinista, siempre que se ignore el total que manda el cliente.
- Las 39 pruebas de contrato cubren el flujo feliz y sirven de red para los cambios de la propuesta.

**Cómo responde la propuesta.** ADR-002 da transacciones para R1 y R2; ADR-001 fija un criterio de asignación simple que no agrega llamadas pagas; ADR-003 resuelve el dinero y los repartidores retenidos al cancelar. R1, R2 y R4 tocan zonas de otros retos, así que se dejan también en la sección 6 (Riesgos).

### 3.3 Inventario de deuda técnica priorizado

<!-- Responsable: Antonio -->

### 3.4 Plan de pago

<!-- Responsable: Hugo -->

---

## 4. Decisiones (ADR)

<!-- Responsable: Yitzhak -->

### ADR-001 · Asignación de repartidores

- **Estado:** Propuesta
- **Atributos de calidad afectados:** calidad del servicio (tiempo de entrega), rendimiento, costo (mapas cobra por consulta), simplicidad.

**Contexto.** Hoy se asigna al primer repartidor DISPONIBLE en el orden de `repartidores.json` (`src/asignacion/estrategias.ts:8-15`). El propio código dice que nadie decidió el criterio: el TODO de la línea 12 pregunta «¿el más cercano? … Lo vemos después» (D-03). Resultado: en INC-09 Rosa estaba a 0,13 km de Don Tito y se asignó a Marco, a 6,05 km en línea recta, con un ETA de 44 min en vez de 27. Además, la «estrategia» es una clase abstracta con registro singleton, fábrica y asignador para un `find` de una línea, y se crea una fábrica nueva en cada pedido (`pedidos.service.ts:135`, D-13). La función `kmEnLineaRecta` ya existe y no se usa (`src/utils/utils.ts:46-53`).

**Opciones consideradas.**
1. **Opción A · Primero disponible (v0).** No cuesta nada; asigna lejos y siempre carga a los mismos repartidores.
2. **Opción B · Más cercano al restaurante por línea recta.** Usa `kmEnLineaRecta`, sin llamadas extra; puede equivocarse cuando la ruta real por calle es muy distinta (laderas y ríos de La Paz).
3. **Opción C · Más cercano por calle, consultando mapas para cada candidato.** Más exacto; N consultas pagas y más latencia por pedido, justo en el pico del viernes (ver 3.2).
4. **Opción D · Puntaje (distancia + entregas del día + calificación).** Más justo con los repartidores; hay que calibrar pesos y explicarlo.

**Decisión.** Usamos la opción B: se asigna al repartidor DISPONIBLE más cercano al restaurante por línea recta, y mapas se consulta una sola vez, solo para el ETA del elegido. No usamos el registro, la fábrica ni el singleton: la asignación queda como una función pura `elegirRepartidor(restaurante, candidatos)` en un `AsignacionModule`, fácil de probar y de cambiar a la opción D más adelante.

**Consecuencias.**
- **Gana:** asignaciones razonables desde el primer día sin costo extra en mapas; menos código (se borran 4 piezas de maquinaria); el criterio queda escrito.
- **Paga:** errores cuando la línea recta engaña (dos puntos cerca pero separados por una ladera); no reparte la carga entre repartidores.
- **Riesgos:** quejas por distancias reales mayores que la línea recta. Se detecta midiendo los minutos entre la asignación y la recogida por pedido; si el percentil 90 supera un umbral, se pasa a la opción C solo para los 3 candidatos más cercanos.

### ADR-002 · Persistencia: seguir con archivos JSON o cambiar

- **Estado:** Propuesta
- **Atributos de calidad afectados:** consistencia, escalabilidad, rendimiento, operabilidad.

**Contexto.** La «base de datos» son archivos JSON que se leen y se reescriben completos en cada operación, sin transacciones ni bloqueos (`src/utils/utils.ts:11-19`, D-05). Nadie escribió por qué ni hasta cuándo sirve. Varios módulos leen y escriben `pedidos.json` directamente, sin pasar por `PedidosService` (`reportes.controller.ts:19`, `calificaciones.controller.ts:25`, `repartidor.controller.ts:21, 27, 43`, D-11): el formato del archivo es un contrato implícito. En el escenario ATAM (3.2) esto produce la doble asignación y el cobro sin pedido, y no permite una segunda instancia.

**Opciones consideradas.**
1. **Opción A · Seguir con JSON (v0).** Cero costo hoy; no soporta concurrencia, ni varias instancias, ni crecer el historial.
2. **Opción B · SQLite.** Transacciones con muy poco costo de operación; sigue atado a una sola máquina.
3. **Opción C · PostgreSQL.** Transacciones, bloqueo por fila (`SELECT … FOR UPDATE` para asignar) y varias instancias de la API; hay que operar la base.
4. **Opción D · Base documental (MongoDB).** Encaja con la forma de los JSON actuales; las transacciones de varios documentos son más limitadas y costosas para reglas de dinero.

**Decisión.** Usamos PostgreSQL (opción C), detrás de interfaces de repositorio por módulo (`PedidosRepository`, `PagosRepository`, `RepartidoresRepository`). La migración es módulo por módulo: primero se crean los repositorios sobre los JSON actuales, después se cambia la implementación. No usamos acceso directo a los datos de otro módulo: reportes, calificaciones y repartidores leen pedidos vía `PedidosService`.

**Consecuencias.**
- **Gana:** atomicidad para asignar repartidor, descontar stock y registrar el cobro; varias instancias de la API; el contrato de datos queda en un esquema y no en un archivo.
- **Paga:** tiempo de migración, un esquema que mantener, una base que operar (respaldos, monitoreo) y un entorno local más pesado.
- **Riesgos:** datos mal migrados o perdidos. Se detecta corriendo las 39 pruebas de contrato en cada paso y comparando conteos y sumas (pedidos, pagos, montos) antes y después de migrar cada módulo.

### ADR-003 · Pago y repartidor al cancelar un pedido

- **Estado:** Propuesta
- **Atributos de calidad afectados:** corrección del dinero, consistencia, confianza del cliente, disponibilidad de repartidores.

**Contexto.** Cancelar solo cambia el estado del pedido (`src/pedidos/pedidos.service.ts:251-266`, D-04). No reembolsa (el cliente de la pasarela ni siquiera tiene una operación de reembolso, `src/pagos/pasarela-qr.client.ts:5-15`), no libera al repartidor, que sigue OCUPADO, y no devuelve stock ni cupón. En INC-13 el pago siguió APROBADO y REP-1 quedó ocupado; un pedido posterior se cobró con `repartidorId: null`. Además, la regla de «hasta cuándo se cancela» usa `EN_CAMINO`, pero el repartidor pone `EN_RUTA` (`pedidos.service.ts:16, 260`, `repartidor.controller.ts:35`, D-15), así que un pedido en ruta todavía se puede cancelar.

**Opciones consideradas.**
1. **Opción A · No hacer nada (v0).** Soporte devuelve el dinero y libera repartidores a mano.
2. **Opción B · Reembolso total y liberación siempre que el pedido no haya salido del local.** Simple y justo con el cliente; el restaurante pierde la comida si ya la cocinó.
3. **Opción C · Reembolso según el estado.** 100 % en CONFIRMADO; en EN_PREPARACION o LISTO, se descuenta la comida ya preparada; desde EN_CAMINO no se cancela. Justo con ambas partes; más reglas.
4. **Opción D · Saga con compensaciones.** Reembolsar, liberar repartidor y devolver stock y cupón como pasos con reintento. Robusto; requiere estados intermedios y reintentos.

**Decisión.** Usamos la opción C como regla de negocio, ejecutada con las compensaciones de la opción D: al cancelar, el pedido pasa a `REEMBOLSO_PENDIENTE`, se libera al repartidor, se devuelven stock y cupón, y se pide el reembolso a la pasarela con reintentos; cuando la pasarela confirma, pasa a `CANCELADO`. Se fija el vocabulario: `EN_CAMINO` es el único estado del repartidor en ruta, y `EN_RUTA` desaparece. No usamos el reembolso manual por soporte.

**Consecuencias.**
- **Gana:** ni dinero retenido a clientes ni repartidores perdidos; la regla de cancelación se aplica de verdad.
- **Paga:** hay que agregar una operación de reembolso a la pasarela (hoy no existe), un estado nuevo y la lógica de reintentos; la regla por estado debe acordarse con los restaurantes.
- **Riesgos:** reembolsos que fallan y quedan colgados. Se detecta con una alarma de pedidos en `REEMBOLSO_PENDIENTE` por más de 1 hora y con una conciliación diaria entre pagos APROBADO y pedidos CANCELADO.

---

## 5. Diagrama C4

<!-- Responsable: Hugo -->

Los tres niveles, **con la arquitectura que proponen** (no la v0), salvo que la ficha pida otra cosa.

### 5.1 Contexto (nivel 1)

Quién usa ComidaYa y con qué sistemas externos habla.

```mermaid
C4Context
  title ComidaYa · Contexto
  Person(cliente, "Cliente")
  System(comidaya, "ComidaYa")
  Rel(cliente, comidaya, "Pide comida")
```

| Elemento | Tipo (persona / sistema / sistema externo) | Relación principal |
|---|---|---|
| | | |

### 5.2 Contenedores (nivel 2)

Qué se ejecuta y dónde están los datos. Un "contenedor" de C4 es una aplicación o un almacén de datos, no un contenedor de Docker.

```mermaid
C4Container
  title ComidaYa · Contenedores
```

| Contenedor | Tecnología | Responsabilidad | Se comunica con (protocolo) |
|---|---|---|---|
| | | | |

### 5.3 Componentes (nivel 3) de la zona del reto

Los componentes **dentro de la API** que tu propuesta crea o cambia, y cómo se relacionan.

```mermaid
C4Component
  title ComidaYa · Componentes
```

| Componente | Responsabilidad | Depende de |
|---|---|---|
| | | |

---

## 6. Riesgos y trade-offs

<!-- Responsable: Antonio -->

Lo que su propuesta empeora, cuesta o deja abierto. Mínimo **tres** riesgos.

| Riesgo o trade-off | Probabilidad / impacto | Cómo se mitiga o cómo se detectaría |
|---|---|---|
| | | |

---

## 7. Fuentes

<!-- Responsable: Todos -->

Guías de sesión, libros, artículos o herramientas que usaron. Si usaron IA, digan **para qué** y **qué verificaron ustedes**.
