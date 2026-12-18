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

| ID | Incidente | Evidencia | Principio / patrón / atributo | Qué pasa y por qué | Cómo lo comprobaron | Impacto |
|---|---|---|---|---|---|---|
| D-01 | INC-03 | `src/pedidos/pedidos.service.ts:15`, `src/reportes/reportes.controller.ts:3, 21, 28` | Una sola fuente de verdad; decisión implícita | La comisión es la constante fija `COMISION_PLATAFORMA = 0.18`. La liquidación la usa para todos e ignora el `comisionPct` de cada contrato en `restaurantes.json` (Don Tito 15, Pollos Copacabana 20). Ningún archivo lee `comisionPct`. | Pedido de Don Tito entregado y `GET /api/reportes/liquidacion?restauranteId=R-01`: devolvió `comisionPct: 18`, `comision: 10.8` (con 15 % serían 9). Búsqueda de `comisionPct` en `src/`: sin usos. | Restaurantes: mal pagados (Don Tito pierde 3 puntos, Copacabana paga 2 de menos). Negocio: riesgo legal por incumplir contratos. |
| D-02 | — | `src/pagos/pagos.service.ts:18` vs `src/reportes/reportes.controller.ts:20-21` | DRY; dos definiciones de la misma regla | `pagos.json` guarda `comisionPlataforma = total × 0,18`, y el total incluye envío, servicio y propina. La liquidación calcula `subtotal × 0,18`. Hay dos comisiones para el mismo pedido, y una se queda con el 18 % de la propina. | Mismo pedido de Don Tito: pagos 13,68 (18 % del total con propina), liquidación 10,80 (18 % del subtotal), contrato 9,00. | Negocio: reportes contables que no cuadran. Repartidor: parte de su propina se cuenta como comisión. |
| D-03 | INC-09 | `src/asignacion/estrategias.ts:8-15` (TODO en la línea 12) | Decisión de negocio sin dueño | La única estrategia es «primero disponible» en el orden del archivo; el TODO lo admite («¿el más cercano? … Lo vemos después»). `kmEnLineaRecta` (`src/utils/utils.ts:46-53`) existe y no se usa. | Pedido a Don Tito: se asignó a Marco (6,05 km, ETA 44 min) con Rosa a 0,13 km. Lectura de `estrategias.ts`. | Cliente: comida fría y más espera. Repartidor: viajes largos. |
| D-04 | INC-13 | `src/pedidos/pedidos.service.ts:251-266`, `src/pagos/pasarela-qr.client.ts:5-15` | Decisión faltante; consistencia | `cancelar` solo cambia el estado: no reembolsa (el cliente de la pasarela no tiene operación de reembolso), no libera al repartidor (sigue OCUPADO) y no devuelve stock ni cupón. | `POST /api/pedidos/<id>/cancelar` → 201 CANCELADO; el pago sigue APROBADO en `pagos.json`, REP-1 sigue OCUPADO, y las rutas de reembolso de la pasarela dan 404. | Cliente: sin su dinero. Repartidor: bloqueado toda la noche. Negocio: pedidos sin repartidor. |
| D-05 | — | `src/utils/utils.ts:11-19`, `datos-semilla/*.json` | Decisión de persistencia implícita; consistencia, escalabilidad | La «base de datos» son archivos JSON que se leen y reescriben completos en cada operación, sin transacciones ni bloqueos. Nadie escribió por qué ni hasta cuándo sirve. | Lectura de `leerJson` / `escribirJson` en `utils.ts`. | Negocio: pérdida de datos con carga; no se puede tener más de una instancia. |
| D-06 | — | `src/auth/auth.controller.ts:6, 18-19` | Decisión de sesiones implícita; escalabilidad | Las sesiones viven en un `Map` en memoria del proceso: eso decide, sin decirlo, que solo hay una instancia y que un reinicio desloguea a todos. | Lectura del código; reiniciar el servidor invalida los tokens. | Todos los usuarios: deslogueo en cada reinicio. Equipo: no se puede escalar. |
| D-07 | — | `src/restaurantes/restaurantes.controller.ts:50-58`, `src/carrito/carrito.controller.ts:56-66`, `src/pedidos/pedidos.service.ts:148-156` | Integración con el POS implícita; DRY, acoplamiento | Tres lugares llaman directo al POS y cada uno parsea la respuesta a su manera. Nadie decidió si la carta se sincroniza, se cachea o se consulta siempre. La URL por defecto del POS está repetida en los tres. | Lectura del código; búsqueda de la URL del POS: 3 lugares. | Equipo: cada cambio del POS rompe tres módulos. Restaurante: carga extra sobre su POS. |
| D-08 | INC-03 | `src/reportes/reportes.controller.ts:6, 19` | Regla de negocio sin implementar | El comentario dice «liquidación semanal», pero el filtro toma todos los pedidos ENTREGADO de la historia; la ruta no recibe fechas. | La ruta solo acepta `restauranteId`; la suma incluye pedidos de cualquier fecha. | Restaurante y negocio: montos que crecen sin fin; pagos dobles si se liquida cada semana. |
| D-09 | INC-16 | `src/app.module.ts:2-11`, `src/pagos/pagos.service.ts:2`, `src/pedidos/pedidos.service.ts:11` | Dependencia cíclica; acoplamiento | `PagosService` importa `COMISION_PLATAFORMA` de `pedidos.service`, y `pedidos.service` importa `PagosService`. Si `PagosService` se carga primero, Nest no puede inyectarlo en `PedidosService`. El comentario «ojo» de la línea 2 esconde el ciclo. | En una copia se ordenaron alfabéticamente los imports de `app.module.ts`: compila, pero `node dist/main.js` falla con `UndefinedDependencyException` («circular import»). | Negocio: 40 min de caída. Equipo: miedo a tocar `app.module.ts`. |
| D-10 | INC-16 | `src/app.module.ts:13-24` | Sin módulos ni fronteras | Un solo `AppModule` con 7 controladores y 2 providers. No hay módulos por área, así que cualquier pieza importa cualquier otra. | Lectura de `app.module.ts`. | Equipo: los ciclos y el acoplamiento crecen sin que nada lo impida. |
| D-11 | — | `src/reportes/reportes.controller.ts:19`, `src/calificaciones/calificaciones.controller.ts:25`, `src/repartidor/repartidor.controller.ts:21, 27, 43`, `src/pedidos/pedidos.controller.ts:34` | Integración por base de datos compartida | Reportes, calificaciones y la app de repartidores leen y escriben `pedidos.json` directo, sin pasar por `PedidosService`. El formato del archivo es un contrato que nadie escribió. | Búsqueda de `pedidos.json`: lo leen 4 archivos y lo escriben 2. | Equipo: renombrar un campo rompe módulos lejanos. |
| D-12 | — | `src/utils/utils.ts:1-57` | SRP; god module | `utils.ts` junta persistencia, IDs, horas, dinero, geografía y texto, y lo importan 10 de los 16 archivos de `src/`. Tiene muchas razones para cambiar. | Conteo de imports de `utils.ts`: 10 de 16. | Equipo: cambios riesgosos y difíciles de probar por partes. |
| D-13 | INC-09 | `src/asignacion/estrategias.ts:3-57`, `src/pedidos/pedidos.service.ts:135` | KISS; generalidad especulativa | Clase abstracta + registro singleton + fábrica + asignador para un `find` de una línea, y se crea una fábrica nueva en cada pedido. Mucha maquinaria y ninguna decisión. | Lectura del código. | Equipo: costo de lectura; da la impresión de que la asignación «está resuelta». |
| D-14 | — | `src/notificaciones/notificador.ts:4-41`, `src/pagos/pagos.service.ts:27-29`, `src/utils/utils.ts:46-57` | Código muerto | 5 de los 6 métodos del notificador lanzan «No implementado». `pagosDe`, `kmEnLineaRecta` y `capitalizar` no se usan. | Búsqueda de usos de cada función: ninguno. | Equipo: ruido; confunde sobre qué existe de verdad. |
| D-15 | INC-13 | `src/pedidos/pedidos.service.ts:16, 260`, `src/repartidor/repartidor.controller.ts:35` | Vocabulario de estados no decidido; invariante de dominio | La lista oficial dice `EN_CAMINO`, pero el repartidor pone `EN_RUTA`, que no está en la lista. La regla de «hasta cuándo se cancela» usa la palabra que nunca ocurre. | Un pedido en `EN_RUTA` se canceló con 201. | Restaurante y repartidor: cancelaciones con el repartidor en camino. |
| D-16 | — | `docs/` (solo retos, entrega, INSTALL, incidentes), `package.json` (`jest.projects` solo «contrato») | Falta de documentación y de red de seguridad | No hay ningún ADR ni documento de arquitectura, ni pruebas unitarias, ni lint, ni CI, ni una regla que impida ciclos. | Revisión de `docs/` y `package.json`. Las 39 pruebas de contrato pasan con el 18 % fijo (`test/contrato.spec.ts:303-310` solo comprueba que comisión + aPagar ≈ ventas). | Equipo: cada decisión se redescubre leyendo código; la deuda crece en silencio. |
| D-17 | — | `src/auth/auth.controller.ts:6` (importado por 7 archivos), `src/reportes/reportes.controller.ts:3` | Acoplamiento a detalles; estado global compartido | Siete controladores importan el `Map` `SESIONES` desde otro controlador, y reportes importa `pedidos.service` solo para leer una constante. | Búsqueda de imports de `auth.controller`: 7 archivos. | Equipo: cambios en cascada; no se puede separar auth ni reportes en su propio módulo. |


## 2. Relación incidentes → causas

<!-- Responsable: Carlos -->

| Incidente | Lo explica | Cómo se reproduce (pasos o petición) |
|---|---|---|
| INC-03 | D-01, D-02, D-08 | 1) Reiniciar datos. 2) Valeria pide P-101 + P-104 de Don Tito (R-01) con propina 5 (subtotal 60, total 76). 3) Operaciones lo marca ENTREGADO. 4) `GET /api/reportes/liquidacion?restauranteId=R-01` → `{"ventas":60,"comisionPct":18,"comision":10.8,"aPagar":49.2}`. Con el 15 % del contrato la comisión sería 9. En Pollos Copacabana (20 %) pasa al revés: 5,04 en vez de 5,60. |
| INC-09 | D-03, D-13 | 1) Reiniciar datos. 2) Distancias en línea recta a Don Tito: Rosa 0,13 km, Pedro (desconectado) 2,16 km, Marco 6,05 km. 3) Valeria hace un pedido a Don Tito → se asigna a Marco, ETA 44 min. 4) Un segundo pedido va a Rosa (ETA 27 min) solo porque Marco ya está ocupado. |
| INC-13 | D-04, D-15 | 1) Reiniciar datos. 2) Valeria pide (Bs 55,25) y queda APROBADO con REP-1 asignado. 3) `POST /api/pedidos/<id>/cancelar` → 201 CANCELADO. 4) `pagos.json` sigue APROBADO; la pasarela no tiene ruta de reembolso (`/reembolsos`, `/cobros/<id>/reembolso`, `/devoluciones` → 404); REP-1 sigue OCUPADO. 5) Un pedido posterior de Jorge se cobra (Bs 46,75) con `repartidorId: null`. |
| INC-16 | D-09, D-10 | 1) En una copia del proyecto, ordenar alfabéticamente los imports de `src/app.module.ts` (PagosService queda antes que pedidos). 2) `pnpm build` compila. 3) `node dist/main.js` → `UndefinedDependencyException: Nest can't resolve dependencies of the PedidosService (?)`, precedido de «This may be due to a circular import». El grafo de imports tiene un solo ciclo: `pedidos.service.ts:11` ↔ `pagos.service.ts:2`. |


## 3. Propuesta

### 3.1 Decisiones implícitas

<!-- Responsable: Carlos -->

![Diagrama](./assets/ComidaYa.png)

| Qué se decidió sin escribirlo | Dónde se ve | Consecuencia hoy |
|---|---|---|
| La comisión es 18 % para todos | `src/pedidos/pedidos.service.ts:15` | Contratos de 15 % y 20 % no se respetan (D-01, INC-03) |
| La comisión se calcula sobre el total con propina (pagos) y sobre el subtotal (liquidación) | `src/pagos/pagos.service.ts:18`, `src/reportes/reportes.controller.ts:21` | Dos cifras de comisión por pedido (D-02) |
| El repartidor es el primero disponible del archivo | `src/asignacion/estrategias.ts:11-14` | Asignaciones lejanas (D-03, INC-09) |
| Cancelar no reembolsa ni libera nada | `src/pedidos/pedidos.service.ts:251-266` | Dinero retenido y repartidores bloqueados (D-04, INC-13) |
| La persistencia son archivos JSON completos | `src/utils/utils.ts:11-19` | Una sola instancia, sin transacciones (D-05) |
| Las sesiones viven en la memoria del proceso | `src/auth/auth.controller.ts:6` | No se puede escalar; reinicio = deslogueo (D-06) |
| La carta del POS se consulta en vivo desde tres lugares | `restaurantes.controller.ts:50`, `carrito.controller.ts:56`, `pedidos.service.ts:148` | Formato del POS repartido; carga sobre el POS (D-07) |
| Los módulos se comunican leyendo `pedidos.json` | `reportes.controller.ts:19`, `repartidor.controller.ts:21` | El archivo es un contrato implícito (D-11) |
| La liquidación es «de siempre», no semanal | `src/reportes/reportes.controller.ts:19` | Montos acumulados sin período (D-08) |
| El orden de los imports importa | `src/app.module.ts:2` | Caída de 40 min (D-09, INC-16) |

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