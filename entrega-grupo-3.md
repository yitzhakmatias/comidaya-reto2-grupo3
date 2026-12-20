# Proyecto final · ComidaYa · Reto 2: «Nadie sabe por qué está hecho así»

---

## 0. Portada

| Campo | Valor |
|---|---|
| Grupo | 3 |
| Reto | 2 · Decisiones y deuda técnica |
| Fecha de entrega | 2026-12-20 |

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
| D-01 | INC-03 | `src/pedidos/pedidos.service.ts:15`, `src/reportes/reportes.controller.ts:3, 21, 28`,`datos/restaurantes.json` | Una sola fuente de verdad; decisión implícita | La comisión es la constante fija `COMISION_PLATAFORMA = 0.18`. La liquidación la usa para todos e ignora el `comisionPct` de cada contrato en `restaurantes.json` se tiene `{id: R-01,nombre: Pizzería Don Tito, comisionPct: 15}`. Ningún archivo lee `comisionPct`. | Pedido de Don Tito entregado y `GET /api/reportes/liquidacion?restauranteId=R-01`: devolvió `{restaurante: Pizzería Don Tito, comisionPct: 18}`. Búsqueda de `comisionPct` en `src/`: sin usos. | Restaurantes: mal pagados (Don Tito pierde 3 puntos, los otros restaurantes reciben más o menos dependiendo la comisión). Negocio: riesgo legal por incumplir contratos. |
| D-02 | — | `src/pagos/pagos.service.ts:18` vs `src/reportes/reportes.controller.ts:20-21` | DRY; dos definiciones de la misma regla | `pagos.json` guarda `comisionPlataforma = total × 0,18`. La liquidación calcula `subtotal × 0,18`. Hay dos comisiones para el mismo pedido, y una se queda con el 18 % de la propina. | Un pedido con registro de pago: monto: 84.4, comisionPlataforma: 15.19, Cálculo: 84.40 × 18 % = 15.19, en el reporte de liquidación Comando: curl -s -H Authorization: Bearer $TOKEN_OPERACIONES /api/reportes/liquidacion?restauranteId=R-01 `ventas: 68, comisionPct: 18, comision: 12.24, aPagar: 55.76` Cálculo: 68 × 18 % = 12.24| Negocio: reportes contables que no cuadran. Repartidor: parte de su propina se cuenta como comisión. |
| D-03 | INC-09 | `src/asignacion/estrategias.ts:8-15`, `src/pedidos/pedidos.service.ts:136-143` (TODO en la línea 12) | Decisión de negocio sin dueño | La única estrategia es «primero disponible» en el orden del archivo; el TODO lo admite («¿el más cercano? … Lo vemos después»). `kmEnLineaRecta` (`src/utils/utils.ts:46-53`) existe y no se usa. | Pedido a Don Tito: se asignó a Marco (6,05 km, ETA 44 min) con Rosa a 0,13 km. Lectura de `estrategias.ts`.  Utilizando la funcion km() se obtiene los siguientes resultados de diferencia de distancia entre el restaurante y la ubicacion de cada repartidor: Rosa: 0.13 km, Marco: 6.05 km y se asignó a Marco. Si no hay repartidor libre, el pedido se cobra igual| Cliente: comida fría y más espera. Repartidor: viajes largos. |
| D-04 | INC-13 | `src/pedidos/pedidos.service.ts:251-266`, `src/pagos/pasarela-qr.client.ts:5-15` | Decisión faltante; consistencia | `cancelar` solo cambia el estado: no reembolsa (el cliente de la pasarela no tiene operación de reembolso), no libera al repartidor (sigue OCUPADO) y no devuelve stock ni cupón. | `POST /api/pedidos/<id>/cancelar` → 201 CANCELADO; el pago sigue APROBADO en `pagos.json`, REP-1 sigue OCUPADO, y las rutas de reembolso de la pasarela dan 404. | Cliente: sin su dinero. Repartidor: bloqueado toda la noche. Negocio: pedidos sin repartidor. |
| D-05 | — | `src/utils/utils.ts:11-19`, `datos-semilla/*.json` | Decisión de persistencia implícita; consistencia, escalabilidad | La «base de datos» son archivos JSON que se leen y reescriben completos en cada operación, sin transacciones ni bloqueos. Nadie escribió por qué ni hasta cuándo sirve. | Lectura de `leerJson` / `escribirJson` en `utils.ts`. | Negocio: pérdida de datos con carga; no se puede tener más de una instancia. |
| D-06 | — | `src/auth/auth.controller.ts:6, 18-19` | Decisión de sesiones implícita; escalabilidad | Las sesiones viven en un `Map` en memoria del proceso: eso decide, sin decirlo, que solo hay una instancia y que un reinicio desloguea a todos. | Lectura del código; reiniciar el servidor invalida los tokens. Una vez autenticado, se genera token y permite el cosumo de otros servicios, al reiniciar la aplicación genera la respuesta: `statusCode: 401, message: Inicia sesión`| Todos los usuarios: deslogueo en cada reinicio. Equipo: no se puede escalar. |
| D-07 | — | `src/restaurantes/restaurantes.controller.ts:50-58`, `src/carrito/carrito.controller.ts:56-66`, `src/pedidos/pedidos.service.ts:148-156` | Integración con el POS implícita; DRY, acoplamiento | Tres lugares llaman directo al POS y cada uno parsea la respuesta a su manera. Nadie decidió si la carta se sincroniza, se cachea o se consulta siempre. La URL por defecto del POS está repetida en los tres. | Lectura del código; búsqueda de la URL del POS: 3 lugares. http://localhost:4101/pos/carta?local=0457, http://localhost:3000/api/restaurantes/R-01/menu  | Equipo: cada cambio del POS rompe tres módulos. Restaurante: carga extra sobre su POS. |
| D-08 | INC-03 | `src/reportes/reportes.controller.ts:6, 19` | Regla de negocio sin implementar | El comentario dice «liquidación semanal», pero el filtro toma todos los pedidos ENTREGADO de la historia; la ruta no recibe fechas. | La ruta solo acepta `restauranteId`; la suma incluye pedidos de cualquier fecha. | Restaurante y negocio: montos que crecen sin fin; pagos dobles si se liquida cada semana. |
| D-09 | INC-16 | `src/app.module.ts:2-11`, `src/pagos/pagos.service.ts:2`, `src/pedidos/pedidos.service.ts:11` | Dependencia cíclica; acoplamiento | `PagosService` importa `COMISION_PLATAFORMA` de `pedidos.service`, y `pedidos.service` importa `PagosService`. Si `PagosService` se carga primero, Nest no puede inyectarlo en `PedidosService`. El comentario «ojo» de la línea 2 esconde el ciclo. | En una copia se ordenaron alfabéticamente los imports de `app.module.ts`: compila, pero `node dist/main.js` falla con `UndefinedDependencyException` («circular import»). | Negocio: 40 min de caída. Equipo: miedo a tocar `app.module.ts`. |
| D-10 | INC-16 | `src/app.module.ts:13-24` | Sin módulos ni fronteras | Un solo `AppModule` con 7 controladores y 2 providers. No hay módulos por área, así que cualquier pieza importa cualquier otra. | Lectura de `app.module.ts`. | Equipo: los ciclos y el acoplamiento crecen sin que nada lo impida. |
| D-11 | — | `src/reportes/reportes.controller.ts:19`, `src/calificaciones/calificaciones.controller.ts:25`, `src/repartidor/repartidor.controller.ts:21, 27, 43`, `src/pedidos/pedidos.controller.ts:34` | Integración por base de datos compartida | Reportes, calificaciones y la app de repartidores leen y escriben `pedidos.json` directo, sin pasar por `PedidosService`. El formato del archivo es un contrato que nadie escribió. | Búsqueda de `pedidos.json`: lo leen 4 archivos y lo escriben 2. | Equipo: renombrar un campo rompe módulos lejanos. |
| D-12 | — | `src/utils/utils.ts:1-57` | SRP; god module | `utils.ts` junta persistencia, IDs, horas, dinero, geografía y texto, y lo importan 10 de los 16 archivos de `src/`. Tiene muchas razones para cambiar. | Conteo de imports de `utils.ts`: 10 de 16. | Equipo: cambios riesgosos y difíciles de probar por partes. |
| D-13 | INC-09 | `src/asignacion/estrategias.ts:3-57`, `src/pedidos/pedidos.service.ts:135` | KISS; generalidad especulativa | Clase abstracta + registro singleton + fábrica + asignador para un `find` de una línea, y se crea una fábrica nueva en cada pedido. Mucha maquinaria y ninguna decisión. | Lectura del código. | Equipo: costo de lectura; da la impresión de que la asignación «está resuelta». |
| D-14 | — | `src/notificaciones/notificador.ts:4-41`, `src/pagos/pagos.service.ts:27-29`, `src/utils/utils.ts:46-57` | Código muerto | 5 de los 6 métodos del notificador lanzan «No implementado». `pagosDe`, `kmEnLineaRecta` y `capitalizar` no se usan. | Búsqueda de usos de cada función: ninguno. | Equipo: ruido; confunde sobre qué existe de verdad. |
| D-15 | INC-13 | `src/pedidos/pedidos.service.ts:16, 260`, `src/repartidor/repartidor.controller.ts:35` | Vocabulario de estados no decidido; invariante de dominio | La lista oficial dice `EN_CAMINO`, pero el repartidor pone `EN_RUTA`, que no está en la lista. La regla de «hasta cuándo se cancela» usa la palabra que nunca ocurre. | Un pedido en `EN_RUTA` se canceló con 201. | Restaurante y repartidor: cancelaciones con el repartidor en camino. |
| D-16 | — | `docs/retos/`, `docs/entrega/`, `package.json:15-16, 41-62`, `test/contrato/contrato.spec.ts:303-310` | Falta de documentación y red de seguridad | No hay ADR previos ni una regla que impida ciclos. El proyecto solo declara el proyecto Jest `contrato`; no existe lint ni CI. La prueba de liquidación verifica que comisión más monto a pagar sea igual al subtotal, pero no comprueba que el porcentaje coincida con el contrato del restaurante. | Revisión de `package.json`, la carpeta `docs/` y `test/contrato/contrato.spec.ts`. Ejecutamos `corepack pnpm test:contrato`: 39 pruebas pasan. Consultamos `GET /api/reportes/liquidacion?restauranteId=R-01` y confirmamos que devuelve `comisionPct: 18`, aunque el contrato de Don Tito es 15 %. | El equipo puede redistribuir decisiones implícitas, y los cambios llegan a producción sin detectar ciclos o reglas comerciales incorrectas. |
| D-17 | — | `src/auth/auth.controller.ts:6` (importado por 7 archivos), `src/reportes/reportes.controller.ts:3` | Acoplamiento a detalles; estado global compartido | Siete controladores importan el `Map` `SESIONES` desde otro controlador, y reportes importa `pedidos.service` solo para leer una constante. | Búsqueda de imports de `auth.controller`: 7 archivos. | Equipo: cambios en cascada; no se puede separar auth ni reportes en su propio módulo. |

---

## 2. Relación incidentes → causas

<!-- Responsable: Carlos -->

| Incidente | Lo explica | Cómo se reproduce (pasos o petición) |
|---|---|---|
| INC-03 | D-01, D-02, D-08 | 1) Reiniciar datos. (`pnpm datos:reiniciar`) e Inicie simuladores (`pnpm simuladores; pnpm start`) 2) Loguear con Valeria (`curl -s -X POST localhost:3000/api/login -H 'content-type: application/json' -d '{"email":"valeria@comidaya.test","password":"demo1234"}'`3) Valeria pide P-101 + P-104 de Don Tito (R-01) con propina 5 (subtotal 60, total 76) (`curl -X POST localhost:3000/api/carrito/items -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"platoId":"P-101"}', curl -X POST localhost:3000/api/carrito/items -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"platoId":"P-104"}'`). 4) Valeria confirma el pedido con propina 5 (`curl -X POST localhost:3000/api/pedidos -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"direccionId":"DIR-11","propina":5}'`). 5) Operaciones lo marca ENTREGADO (`curl -X PATCH localhost:3000/api/pedidos/PED-XXXX/estado -H "authorization: Bearer $TOKEN_OPERACIONES" -H 'content-type: application/json'  -d '{"estado":"ENTREGADO"}'`). 6) Consulta de liquidación: `GET /api/reportes/liquidacion?restauranteId=R-01` → `{"ventas":60,"comisionPct":18,"comision":10.8,"aPagar":49.2}`. Sin embargo, el contrato de Pizzería Don Tito indica 15 %, por lo que para ventas de Bs 60 la comisión debería ser Bs 9 y el pago Bs 51. |
| INC-09 | D-03, D-13 | 1) Reiniciar datos. 2) Distancias en línea recta a Don Tito: Rosa 0,13 km, Pedro (desconectado) 2,16 km, Marco 6,05 km. 3) Valeria hace un pedido a Don Tito → se asigna a Marco, ETA 44 min. 4) Un segundo pedido va a Rosa (ETA 27 min) solo porque Marco ya está ocupado. |
| INC-13 | D-03, D-04, D-15 | 1) Reiniciar datos. 2) Valeria pide (Bs 55,25) y queda APROBADO con REP-1 asignado. 3) `POST /api/pedidos/<id>/cancelar` → 201 CANCELADO. 4) `pagos.json` sigue APROBADO; la pasarela no tiene ruta de reembolso (`/reembolsos`, `/cobros/<id>/reembolso`, `/devoluciones` → 404); REP-1 sigue OCUPADO. 5) Un pedido posterior de Jorge se cobra (Bs 46,75) con `repartidorId: null`. |
| INC-16 | D-09, D-10 | 1) En una copia del proyecto, ordenar alfabéticamente los imports de `src/app.module.ts` (PagosService queda antes que pedidos). 2) `pnpm build` compila. 3) `node dist/main.js` → `UndefinedDependencyException: Nest can't resolve dependencies of the PedidosService (?)`, precedido de «This may be due to a circular import». El grafo de imports tiene un solo ciclo: `pedidos.service.ts:11` ↔ `pagos.service.ts:2`. |

---

## 3. Propuesta

### 3.1 Decisiones implícitas

<!-- Responsable: Carlos -->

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
- **R5 · La red de pruebas fija un error**: las 39 pruebas de contrato cubren el flujo feliz, pero tres esperan que el pedido de Valeria vaya a Marco (`test/contrato/contrato.spec.ts:134-143, 253, 273`), es decir, fijan el comportamiento del INC-09. Con el ADR-001 esas pruebas fallan, así que no sirven como red neutral para la propuesta hasta actualizarlas (ver sección 6).

**No riesgos** (decisiones que soportan bien el escenario):

- El cálculo del total en el servidor es determinista, siempre que se ignore el total que manda el cliente.
- Las pruebas de contrato que no tocan la asignación (pedido, pago, liquidación) sirven de red para los cambios de la propuesta: comprueban la forma de la API, no el criterio que cambia.

**Cómo responde la propuesta.** ADR-002 da transacciones para R1 y R2; ADR-001 fija un criterio de asignación simple que no agrega llamadas pagas; ADR-003 resuelve el dinero y los repartidores retenidos al cancelar. Para R5, las tres pruebas se actualizan en un commit aparte que cita el INC-09, junto con el ADR-001. R1, R2 y R4 tocan zonas de otros retos, así que se dejan también en la sección 6 (Riesgos).

### 3.3 Inventario de deuda técnica priorizado

<!-- Responsable: Antonio -->

**Cómo la ordenamos.** A cada deuda le damos un **interés** de 1 a 5 (cuánto cuesta cada semana que no se paga) y un **esfuerzo** S, M o L. S es hasta 2 días de una persona, M hasta una semana y L de 2 a 3 semanas. El puntaje es interés ÷ esfuerzo, contando S = 1, M = 2 y L = 3. El interés y el esfuerzo son estimaciones del grupo; los hechos que los sostienen están en la sección 1.

| # | Deuda | Descripción | Evidencia | Interés: qué cuesta cada semana | Esfuerzo | Puntaje | Prioridad |
|---|---|---|---|---|---|---|---|
| DT-01 | Comisión fija con dos cálculos | La comisión es 18 % para todos e ignora el `comisionPct` de cada contrato. Además, pagos y liquidación la calculan sobre bases distintas. | D-01, D-02 · `src/pedidos/pedidos.service.ts:15`, `src/pagos/pagos.service.ts:18`, `src/reportes/reportes.controller.ts:21` | 3 de 5 contratos se incumplen en cada liquidación: Don Tito y Heladería Polar pagan Bs 3 de más por cada Bs 100 vendidos y Pollos Copacabana Bs 2 de menos. Crece con las ventas. **(5)** | S | 5,0 | Crítica |
| DT-02 | Red de seguridad y registro de decisiones | No hay lint, CI, regla contra ciclos ni ADR. Las 39 pruebas de contrato pasan con el 18 % fijo. | D-16 · `package.json` (`jest.projects`), carpeta `docs/` | Un error como el INC-16 llega a producción sin que nada lo frene, y cada decisión se vuelve a discutir leyendo código. **(3)** | S | 3,0 | Alta |
| DT-03 | Ciclo pedidos ↔ pagos | `pedidos.service` importa `PagosService`, y `pagos.service` importa la comisión desde `pedidos.service`. | D-09 · `src/pedidos/pedidos.service.ts:11`, `src/pagos/pagos.service.ts:2`, `src/app.module.ts:2` | Reordenar los imports tumba el sistema (40 min en el INC-16) y nadie puede separar pagos en su propio módulo. **(3)** | S | 3,0 | Alta |
| DT-04 | Liquidación sin período | El comentario dice «liquidación semanal», pero la ruta suma todos los pedidos entregados de la historia. | D-08 · `src/reportes/reportes.controller.ts:6, 19` | Si Operaciones paga cada semana con este reporte, vuelve a pagar lo que ya pagó. **(3)** | S | 3,0 | Alta |
| DT-05 | Cancelar sin compensar | Cancelar solo cambia el estado: no reembolsa, no libera al repartidor ni devuelve stock y cupón. Además, la regla usa `EN_CAMINO`, pero el repartidor escribe `EN_RUTA`. | D-04, D-15 · `src/pedidos/pedidos.service.ts:251-266`, `src/repartidor/repartidor.controller.ts:35` | Cada cancelación deja a un cliente sin su dinero y a un repartidor fuera de servicio, y se pueden cancelar pedidos que ya van en camino (INC-13, INC-08). **(5)** | M | 2,5 | Crítica |
| DT-06 | Cobrar antes de guardar | El cobro ocurre en el paso 11 y el pedido se guarda en el 16. Entre ambos hay llamadas a mapas, POS y push. | 3.2 (R2) · `src/pedidos/pedidos.service.ts:121, 189-191` | Cada falla después del cobro deja a un cliente que pagó sin pedido. Una caída de push de 20 min dejó 37 casos (INC-07). **(5)** | M | 2,5 | Crítica |
| DT-07 | Asignación sin criterio | Se elige al primero del archivo, con mucha maquinaria alrededor. Si nadie está libre, el pedido se cobra con `repartidorId: null`. | D-03, D-13 · `src/asignacion/estrategias.ts:3-57`, `src/pedidos/pedidos.service.ts:135-143` | 17 minutos extra en el INC-09 (44 frente a 27), y pedidos pagados que nadie lleva cuando todos están ocupados. **(4)** | M | 2,0 | Alta |
| DT-08 | Persistencia en JSON compartido | Todo se guarda en archivos que se reescriben completos, sin transacciones, y varios módulos leen y escriben `pedidos.json` directamente. | D-05, D-11 · `src/utils/utils.ts:11-19`, `src/pedidos/pedidos.service.ts:134-143` | Dos pedidos simultáneos pueden recibir al mismo repartidor, solo puede haber un servidor y cada pedido nuevo reescribe todo el historial. Empeora cada semana porque el archivo crece. **(5)** | L | 1,7 | Alta |
| DT-09 | Estructura sin fronteras | `utils.ts` mezcla siete temas y lo importan 10 de 16 archivos; hay un solo módulo y siete controladores comparten el `Map` de sesiones. | D-10, D-12, D-17 · `src/utils/utils.ts:1-57`, `src/app.module.ts:13-24`, `src/auth/auth.controller.ts:6` | Cada cambio toca archivos de los que depende casi todo, y el acoplamiento crece sin que nada lo impida. **(3)** | M | 1,5 | Media |
| DT-10 | Sesiones en memoria | Las sesiones viven en un `Map` del proceso. | D-06 · `src/auth/auth.controller.ts:6, 18-19` | Cada reinicio desconecta a todos, e impide sumar un segundo servidor para el pico. **(2)** | M | 1,0 | Media |
| DT-11 | POS repetido en tres lugares | Tres archivos llaman al POS, cada uno con su propia URL y su propio análisis de la respuesta. | D-07 · `src/restaurantes/restaurantes.controller.ts:50-58`, `src/carrito/carrito.controller.ts:56-66`, `src/pedidos/pedidos.service.ts:148-156` | Un cambio de formato del POS rompe tres módulos, y cada consulta de la carta carga al POS del restaurante. **(2)** | M | 1,0 | Media |
| DT-12 | Código muerto | 5 métodos del notificador que solo lanzan «No implementado», y `pagosDe`, `kmEnLineaRecta` y `capitalizar` sin uso. | D-14 · `src/notificaciones/notificador.ts:4-41`, `src/pagos/pagos.service.ts:27-29`, `src/utils/utils.ts:46-57` | No rompe nada, pero confunde sobre qué funciona de verdad. **(1)** | S | 1,0 | Baja |

**Por qué este orden.**

- **DT-01 va primero** porque es dinero mal pagado cada semana y se corrige en poco tiempo. Al sacar la constante de `pedidos.service`, también se rompe el ciclo de DT-03: un solo cambio paga dos deudas.
- **Entre los empates de 3,0, DT-02 va antes** porque es la red que protege todos los cambios siguientes. DT-03 va junto con DT-01, y DT-04 después.
- **DT-05 y DT-06 son críticas aunque su puntaje sea 2,5**, porque afectan el dinero de los clientes. DT-06 se puede empezar sin base de datos, guardando el pedido como `PENDIENTE_PAGO` antes de cobrar, como propone 3.2.
- **DT-08 tiene un puntaje bajo solo por su tamaño.** No se puede dejar al final: DT-05 y DT-06 solo quedan completas con transacciones (ADR-002). Por eso empieza dentro de las 4 semanas (semana 4 de 3.4) con los repositorios sobre los JSON actuales, que es el primer paso del ADR-002. El cambio a PostgreSQL queda para las semanas 5 y 6.
- **DT-10 y DT-11 esperan** porque solo duelen al escalar o al tocar el POS. **DT-12 casi no cuesta**: `kmEnLineaRecta` vuelve a usarse con el ADR-001 y el resto se borra.

**Tipo de deuda (cuadrante de Fowler, Sesión 4).** No hay registro de la intención original, así que esta ubicación es nuestra lectura del código.

| | Deliberada | Inadvertida |
|---|---|---|
| **Imprudente** | DT-07 (el `TODO` dice «Lo vemos después») | DT-01, DT-03, DT-04, DT-05, DT-06, DT-12 |
| **Prudente** | DT-08, DT-10: razonables para salir rápido, pero sin escribir hasta cuándo servían | DT-09, DT-11: el diseño creció sin que nadie lo planeara |

### 3.4 Plan de pago
<!-- Responsable: Hugo -->
**Las próximas 4 semanas.**
 
| Semana | Qué se paga | Cómo sabemos que quedó pagado |
|---|---|---|
| 1 | **DT-02:** crear `docs/adr/` con plantilla `0000`, índice y ADR-001, 002 y 003 (sección 4), y agregar la regla contra ciclos al build. **DT-01 + DT-03:** crear el módulo `configuracion-comercial` que lee `comisionPct` de cada restaurante y la tarifa de servicio; `pagos` y `reportes` dejan de importar `pedidos`; la comisión se calcula en **un solo lugar** y sobre **una sola base** (el subtotal, como dice el contrato). **DT-04:** la liquidación recibe un período (`desde`, `hasta`) y solo suma los pedidos `ENTREGADO` de esa semana. | El script de métricas muestra **0 ciclos** y Ce de `pagos` baja de 2 a 1. Mover el import de `PagosService` a la primera línea y arrancar: Nest arranca. Prueba nueva: la liquidación de Don Tito cobra 15 %. Prueba nueva: dos liquidaciones de semanas seguidas no repiten ningún pedido. El contrato sigue pasando. |
| 2 | **DT-05:** unificar los estados del pedido en un solo tipo (`EN_CAMINO`; `EN_RUTA` desaparece); implementar la política de ADR-003: reembolso según el estado, con reintentos a la pasarela; el pedido pasa a `REEMBOLSO_PENDIENTE` y a `CANCELADO` cuando la pasarela confirma (con una pasarela de prueba; la real no tiene reembolso); en la misma operación se libera al repartidor y se devuelven stock y cupón; no se cancela en camino; `entregar` valida el estado. **DT-06:** guardar el pedido como `PENDIENTE_PAGO` **antes** de cobrar (3.2, R2); si algo falla después del cobro, se usa la misma compensación de ADR-003 (reembolso con reintentos). | Pruebas: cancelar en `CONFIRMADO` deja el pedido en `REEMBOLSO_PENDIENTE` y, cuando la pasarela confirma, en `CANCELADO`, con el repartidor `DISPONIBLE` y el stock y el cupón devueltos; cancelar en `EN_CAMINO` responde 400; entregar un `CANCELADO` responde 400. Con push caído (`PUSH_FALLA=true`), un pedido nuevo queda guardado y no aparece ningún cobro aprobado sin pedido (métrica en **0**). La prueba de `contrato.spec.ts:288` se ajusta en este cambio, porque esperaba a Rosa con Marco ocupado. |
| 3 | **DT-07:** estrategia "más cercano en línea recta" según ADR-001, con la función de distancia movida de `utils` a `asignacion`; la reserva del repartidor se hace sin `await` entre leer y marcar; se quitan el registro y la fábrica. | Prueba de concurrencia: 20 pedidos en paralelo con 3 repartidores → nunca dos pedidos al mismo. Prueba: Valeria en Don Tito recibe a Rosa. Se actualizan las tres pruebas que esperan a Marco (`contrato.spec.ts:134-143, 253, 273`). |
| 4 | **Inicio de DT-08 + DT-09:** extraer la persistencia de `utils.ts` a `persistencia/` con un repositorio por módulo (`PedidosRepository`, `PagosRepository`, `RepartidoresRepository` primero), todavía sobre los JSON; reportes, calificaciones y repartidores leen pedidos a través de `PedidosService` (D-11); vaciar `utils.ts` (cada función se muda con quien la usa; se borran `capitalizar` y la copia de `kmEnLineaRecta`). Preparar el esquema PostgreSQL de ADR-002. | Ningún archivo fuera de `persistencia/` importa `fs`, y solo `pedidos` lee `pedidos.json`. `utils.ts` ya no existe. El contrato sigue pasando. El cambio a PostgreSQL de pedidos, pagos y repartidores queda para las semanas 5 y 6. |
 
**Cómo evitamos que la deuda vuelva.**
 
- **Regla de ciclos en el build.** Una prueba (o `dependency-cruiser` / `madge` en CI) falla si aparece un ciclo entre archivos o módulos. Es la métrica convertida en regla, como en la Sesión 4.
- **Una sola fuente de verdad, vigilada.** Una prueba de arquitectura falla si aparece un literal de comisión o tarifa (`0.18`, `0.05`) fuera de `configuracion-comercial`, o si algún archivo fuera de `persistencia/` importa `node:fs`.
- **ADR obligatorio en el pull request.** Si un cambio pasa las cuatro preguntas de la Sesión 3 (¿es caro deshacerlo?, ¿se nota si sale mal?, ¿había más de un camino?, ¿alguien preguntará por qué?), el PR lleva su ADR. Una prueba revisa que cada ADR tenga contexto, opciones, decisión y consecuencias, y que esté en el índice.
- **Prohibido el "ojo" sin ADR.** En la revisión, un comentario tipo "no mover esto" o un `TODO` de decisión se convierte en un ADR o en una entrada del inventario.
- **Métricas cada sprint.** Publicar Ca, Ce, I y ciclos por módulo; alerta si un módulo pasa de Ca ≥ 5 con baja cohesión (como `utils`).
- **El inventario es un backlog.** Se revisa en cada planificación y se reserva una parte fija de la capacidad (por ejemplo, 20 %) para pagar deuda. Cada incidente nuevo se enlaza a una deuda del inventario.
- **Métricas de negocio que delatan la deuda:** repartidores `OCUPADO` sin pedido activo, cobros aprobados sin pedido, cancelaciones sin reembolso y diferencia entre comisión liquidada y comisión de contrato. Todas deberían ser **0**.
 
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

**Decisión.** Usamos la opción C como regla de negocio, ejecutada con las compensaciones de la opción D: al cancelar, el pedido pasa a `REEMBOLSO_PENDIENTE`, se libera al repartidor, se devuelven stock y cupón, y se pide el reembolso a la pasarela con reintentos; cuando la pasarela confirma, pasa a `CANCELADO`. Se fija el vocabulario: `EN_CAMINO` es el único estado del repartidor en ruta, y `EN_RUTA` desaparece. Al cancelar se avisa al restaurante y al repartidor asignado, igual que al crear el pedido (`src/pedidos/pedidos.service.ts:148-165`): el restaurante deja de preparar y el repartidor deja de ir a recoger. Como el POS no permite anular comandas, en los locales con POS Operaciones llama al local. `CANCELADO` es un estado final: hoy `cambiarEstado` no controla de qué estado a qué estado se pasa (`src/pedidos/pedidos.service.ts:231-242`), así que se agrega una tabla de transiciones permitidas y cualquier cambio desde `CANCELADO` (o desde `REEMBOLSO_PENDIENTE` hacia un estado de preparación o entrega) responde error. No usamos el reembolso manual como mecanismo normal; mientras la pasarela no ofrezca reembolso, Operaciones lo hace a mano (ver sección 6).

**Consecuencias.**
- **Gana:** ni dinero retenido a clientes ni repartidores perdidos; la regla de cancelación se aplica de verdad; el restaurante no cocina un pedido cancelado y un pedido ya reembolsado no puede volver a prepararse ni entregarse.
- **Paga:** hay que agregar una operación de reembolso a la pasarela (hoy no existe), un estado nuevo y la lógica de reintentos; la regla por estado debe acordarse con los restaurantes; hay que mantener la tabla de transiciones y avisar a la empresa de la app de repartidores del nuevo aviso de cancelación.
- **Riesgos:** reembolsos que fallan y quedan colgados. Se detecta con una alarma de pedidos en `REEMBOLSO_PENDIENTE` por más de 1 hora y con una conciliación diaria entre pagos APROBADO y pedidos CANCELADO. Avisos que no llegan: se registra cada aviso de cancelación y se alerta si el restaurante o el repartidor no lo recibió. Alerta si un pedido reembolsado cambia de estado.

---

## 5. Diagrama C4
<!-- Responsable: Hugo -->
### 5.1 Contexto (nivel 1)
 
```mermaid
%%{init: {"c4": {"c4ShapeMargin": 40}}}%%
C4Context
  title ComidaYa · Contexto
  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
 
  Person(cliente, "Cliente", "Pide, paga con QR, cancela y califica")
  Person(restaurante, "Restaurante", "Recibe y prepara pedidos")
  Person(operaciones, "Operaciones", "Supervisa pedidos y liquida a restaurantes")
 
  System_Ext(push, "Notificaciones push", "Avisos al celular")
  System(comidaya, "ComidaYa", "Plataforma de pedidos a domicilio")
  System_Ext(pasarela, "Pasarela de pago QR", "Cobra; reembolso a negociar con el banco")
 
  System_Ext(appRep, "App de repartidores", "Desarrollada por otra empresa")
  System_Ext(mapas, "Proveedor de mapas", "Distancia y tiempo por calle")
  System_Ext(pos, "POS legado", "Carta y cocina de los locales grandes")
 
  Person(repartidor, "Repartidor", "Recoge y entrega pedidos")
 
  Rel(cliente, comidaya, "Pide, paga, cancela, califica", "HTTPS")
  Rel(restaurante, comidaya, "Gestiona pedidos", "HTTPS")
  Rel(operaciones, comidaya, "Supervisa y liquida", "HTTPS")
  Rel(comidaya, push, "Envía avisos", "HTTPS")
  Rel(comidaya, pasarela, "Cobra y reembolsa", "HTTPS + JSON")
  Rel(appRep, comidaya, "Consulta y actualiza entregas", "HTTPS + JSON")
  Rel(comidaya, mapas, "Distancia y tiempo", "HTTPS + JSON")
  Rel(comidaya, pos, "Carta y comandas", "HTTP + CSV/texto")
  Rel(repartidor, appRep, "Usa")
 
  UpdateRelStyle(cliente, comidaya, $offsetX="-60")
  UpdateRelStyle(restaurante, comidaya, $offsetX="5")
  UpdateRelStyle(comidaya, push, $offsetX="-105", $offsetY="-80")
  UpdateRelStyle(comidaya, pasarela, $offsetX="105", $offsetY="-80")
  UpdateRelStyle(appRep, comidaya, $offsetX="-55", $offsetY="10")
  UpdateRelStyle(comidaya, mapas, $offsetX="10", $offsetY="10")
```
 
| Elemento | Tipo (persona / sistema / sistema externo) | Relación principal |
|---|---|---|
| Cliente | Persona | Pide, paga, cancela y califica en ComidaYa |
| Restaurante | Persona | Recibe y prepara los pedidos en ComidaYa |
| Operaciones | Persona | Supervisa pedidos y consulta la liquidación |
| Repartidor | Persona | Usa la app de repartidores para recoger y entregar |
| ComidaYa | Sistema | El que diseñamos |
| Notificaciones push | Sistema externo | Recibe los avisos para clientes y restaurantes |
| Pasarela de pago QR | Sistema externo | Cobra al cliente. El reembolso es propuesto (ADR-003): hoy la pasarela no lo ofrece y hay que negociarlo con el banco |
| App de repartidores | Sistema externo | La desarrolla otra empresa; consume la API de ComidaYa |
| Proveedor de mapas | Sistema externo | Da distancia y tiempo por calle |
| POS legado | Sistema externo | Carta y comandas de los locales grandes |
 
### 5.2 Contenedores (nivel 2)
 
```mermaid
%%{init: {"c4": {"c4ShapeMargin": 15, "width": 175}}}%%
C4Container
  title ComidaYa · Contenedores (propuesta)
  UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
 
  Person(cliente, "Cliente")
  Person(restaurante, "Restaurante")
  Person(operaciones, "Operaciones")
  System_Ext(appRep, "App de repartidores", "Desarrollada por otra empresa")
 
  System_Boundary(b, "ComidaYa") {
    Container(web, "Frontend web", "HTML + JavaScript, en el navegador", "Pantallas de cliente, restaurante (nuevas) y Operaciones; los archivos los sirve la API")
    Container(api, "API", "NestJS 11 · TypeScript", "Pedidos, pagos, asignación, cancelación y liquidación")
    ContainerDb(bd, "Base de datos", "PostgreSQL", "Todas las entidades, con transacciones; restaurantes con su comisionPct")
    Container(reintentos, "Proceso de reembolsos", "NestJS, proceso aparte (cron)", "Reintenta reembolsos pendientes")
  }
 
  Boundary(ext, "Sistemas externos") {
    System_Ext(push, "Notificaciones push")
    System_Ext(mapas, "Proveedor de mapas")
    System_Ext(pos, "POS legado")
    System_Ext(pasarela, "Pasarela de pago QR")
  }
 
  Rel(cliente, web, "Usa", "HTTPS")
  Rel(restaurante, web, "Usa", "HTTPS")
  Rel(operaciones, web, "Usa", "HTTPS")
  Rel(appRep, api, "Llama", "HTTPS + JSON")
  Rel(web, api, "Llama", "HTTPS + JSON")
  Rel(api, bd, "SQL")
  Rel(reintentos, bd, "Reembolsos pendientes", "SQL")
  Rel(api, push, "Avisos", "HTTPS")
  Rel(api, mapas, "Distancia y tiempo", "HTTPS + JSON")
  Rel(api, pos, "Carta y comandas", "HTTP + CSV/texto")
  Rel(api, pasarela, "Cobra y reembolsa", "HTTPS + JSON")
  Rel(reintentos, pasarela, "Reembolsa", "HTTPS + JSON")
 
  UpdateRelStyle(web, api, $offsetX="-10", $offsetY="75")
  UpdateRelStyle(reintentos, bd, $offsetX="5", $offsetY="-80")
  UpdateRelStyle(api, bd, $offsetX="-9")
  UpdateRelStyle(appRep, api, $offsetX="40")
```
 
| Contenedor | Tecnología | Responsabilidad | Se comunica con (protocolo) |
|---|---|---|---|
| Frontend web | HTML + JavaScript en el navegador (`public/`); los archivos los sirve la misma API | Pantallas de cliente y Operaciones; pantallas de restaurante nuevas (en la v0 no existen) | API (HTTPS + JSON) |
| API | NestJS 11 + TypeScript | Reglas de pedidos, pagos, asignación, cancelación y liquidación | Base de datos (SQL), Pasarela (HTTPS + JSON), Mapas (HTTPS + JSON), POS (HTTP + CSV/texto), Push (HTTPS) |
| Proceso de reembolsos | NestJS, proceso aparte con tarea programada (mismo código que la API; dependencia nueva `@nestjs/schedule`) | Reintentar el reembolso de los pedidos en `REEMBOLSO_PENDIENTE` y pasarlos a `CANCELADO` cuando la pasarela confirma (ADR-003) | Base de datos (SQL, lee y actualiza), Pasarela (HTTPS + JSON) |
| Base de datos | PostgreSQL (reemplaza a los archivos JSON, ADR-002) | Guardar todas las entidades con transacciones; cada restaurante con el `comisionPct` de su contrato | API y Proceso de reembolsos (SQL) |
 
### 5.3 Componentes (nivel 3) de la zona del reto
 
Los módulos de la API y sus dependencias, **sin ciclos**: los módulos de negocio dependen de `configuracion-comercial`, `persistencia` y `comun`, y ninguno de esos tres depende de un módulo de negocio. `comun` no depende de nadie, `configuracion-comercial` solo de `persistencia`, y `persistencia` solo de la base de datos. `pagos` ya no importa `pedidos`, así que desaparece el ciclo de D-09. Los demás módulos leen pedidos a través de `pedidos`, no de la base (ADR-002, D-11).
 
```mermaid
%%{init: {"c4": {"c4ShapeMargin": 40}}}%%
C4Component
  title ComidaYa · Componentes de la API (sin ciclos)
  UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")

  Container_Boundary(api, "API (NestJS)") {
    Component(liquidacion, "liquidacion (hoy reportes)", "Módulo Nest", "Liquidación semanal con la comisión del contrato")
    Component(repartidor, "repartidor", "Controlador Nest", "Endpoints de la app de repartidores; recoger y entregar pasan por pedidos")
    Component(comun, "comun", "Funciones puras", "ids, tiempo y dinero. Lo usan pedidos, pagos y liquidacion")

    Component(config, "configuracion-comercial", "Módulo Nest", "Única fuente de comisión por restaurante y de tarifas")
    Component(pedidos, "pedidos", "Módulo Nest", "Crear, cambiar estado y cancelar; política de cancelación (ADR-003)")
    Component(asignacion, "asignacion", "Función pura", "elegirRepartidor: el disponible más cercano en línea recta (ADR-001)")

    Component(persistencia, "persistencia", "Repositorios", "Acceso a PostgreSQL y transacciones (ADR-002)")
    Component(pagos, "pagos", "Módulo Nest", "Cobrar y reembolsar con reintentos (ADR-003). No conoce pedidos")
    Component(integraciones, "integraciones", "Clientes HTTP", "Mapas, POS y push (fuera de la zona del reto)")
  }

  Boundary(fuera, "Fuera de la API") {
    ContainerDb(bd, "Base de datos", "PostgreSQL")
    System_Ext(pasarela, "Pasarela de pago QR")
  }

  Rel(liquidacion, config, "Lee comisión")
  Rel(liquidacion, pedidos, "Pedidos del período")
  Rel(repartidor, pedidos, "Recoger / entregar")
  Rel(pedidos, config, "Tarifas")
  Rel(pedidos, asignacion, "Elige")
  Rel(pedidos, persistencia, "Guarda pedido, reserva repartidor")
  Rel(pedidos, pagos, "Cobra / reembolsa")
  Rel(pedidos, integraciones, "Ruta, comanda, avisos")
  Rel(config, persistencia, "Lee contratos")
  Rel(pagos, persistencia, "Guarda pagos")
  Rel(persistencia, bd, "Lee y escribe", "SQL")
  Rel(pagos, pasarela, "Cobra y reembolsa", "HTTPS + JSON")

  UpdateRelStyle(pedidos, config, $offsetX="-10", $offsetY="-22")
  UpdateRelStyle(pedidos, asignacion, $offsetY="-22")
  UpdateRelStyle(pagos, persistencia, $offsetX="-12", $offsetY="-22")
  UpdateRelStyle(pedidos, persistencia, $offsetX="-55", $offsetY="10")
  UpdateRelStyle(pedidos, pagos, $offsetX="12", $offsetY="10")
```
 
> Las flechas hacia `comun` no se dibujan para no recargar el diagrama: lo usan `pedidos`, `pagos` y `liquidacion` (ver la tabla).
 
| Componente | Responsabilidad | Depende de |
|---|---|---|
| `repartidor` | Endpoints de la app de repartidores. `recoger` y `entregar` ya no escriben archivos: piden el cambio de estado a `pedidos`, que valida el estado y usa `EN_CAMINO` (ADR-003, D-11, D-15) | `pedidos` |
| `pedidos` | Orquestar crear / cambiar estado / cancelar; aplicar la política de cancelación por estado (ADR-003): `REEMBOLSO_PENDIENTE` → `CANCELADO`, liberar repartidor y devolver stock y cupón. Reserva al repartidor que elige `asignacion` en la misma transacción (ADR-002). Único módulo que lee y escribe pedidos (ADR-002, D-11) | `asignacion`, `pagos`, `configuracion-comercial`, `persistencia`, `integraciones`, `comun` |
| `asignacion` | Función pura `elegirRepartidor(restaurante, candidatos)`: el disponible más cercano en línea recta (ADR-001). No guarda nada: la reserva la hace `pedidos` | — |
| `pagos` | Cobrar y reembolsar con reintentos (ADR-003). **Ya no importa `pedidos`** (se rompe el ciclo de D-09). El proceso de reembolsos usa este mismo módulo | `persistencia`, `comun`, Pasarela |
| `liquidacion` (hoy `reportes`) | Calcular ventas, comisión del contrato y monto a pagar de los pedidos `ENTREGADO` de un período (DT-04). Lee los pedidos a través de `pedidos` (ADR-002) | `pedidos`, `configuracion-comercial`, `comun` |
| `configuracion-comercial` | Única fuente de verdad de comisión (`comisionPct`) y tarifas (servicio, envío por km) | `persistencia` |
| `persistencia` | Repositorios por entidad y transacciones (reemplaza `leerJson` / `escribirJson`) | Base de datos |
| `comun` | `nuevoId`, `ahoraIso`, `redondear`, `formatoBs`, `aMinutos`, cada uno junto a quien lo usa o en un módulo pequeño por tema | — |
| `integraciones` | Clientes HTTP de mapas, POS y push (fuera de la zona del reto; se muestran para que se vea de dónde salen) | Mapas, POS, Push |
 
---

## 6. Riesgos y trade-offs

<!-- Responsable: Antonio -->

| Riesgo o trade-off | Probabilidad / impacto | Cómo se mitiga o cómo se detectaría |
|---|---|---|
| **El reembolso del ADR-003 no existe todavía.** La pasarela solo permite cobrar y listar cobros (`simuladores/pasarela.ts:4-6`, `src/pagos/pasarela-qr.client.ts:5-15`). Sin esa operación, los pedidos se quedarían en `REEMBOLSO_PENDIENTE` para siempre: sería el INC-13 con otro nombre. | Alta / alto | Mientras el banco no ofrezca reembolsos, Operaciones devuelve el dinero y registra el comprobante, como excepción temporal. La alarma de más de 1 hora del ADR-003 lo detecta. |
| **Las pruebas de contrato fijan el error del INC-09.** Tres pruebas esperan que el pedido de Valeria vaya a Marco (`test/contrato/contrato.spec.ts:134-143, 253, 273`). Con el ADR-001 fallan. Si se libera al repartidor al cancelar (ADR-003) sin el ADR-001, falla también la de la línea 288. Es el riesgo R5 de 3.2. | Alta / medio | Cambiar esas pruebas en un commit aparte que cite el INC-09, sin cambiar la forma de la API. Aplicar el ADR-001 y el ADR-003 juntos. |
| **La flota no alcanza en el pico.** La propuesta evita la doble asignación, pero no crea repartidores. Si todos están ocupados, hoy el pedido se cobra igual con `repartidorId: null` (`src/pedidos/pedidos.service.ts:136-143`), y ningún ADR dice qué hacer. | Alta / alto | No cobrar si no hay repartidor: el pedido espera en una cola con un tiempo máximo, y el cliente ve la espera antes de pagar. Se mide la edad del pedido más antiguo en espera. |
| **La pasarela puede tardar sin límite.** El cliente de la pasarela no tiene tiempo máximo de espera (`src/pagos/pasarela-qr.client.ts:6`, R4 de 3.2). Un cobro puede llegar después de que el pedido `PENDIENTE_PAGO` se dio por perdido. | Alta / alto | Poner un tiempo máximo y conciliar con la lista de cobros de la pasarela usando el id del pedido en la glosa. Alerta por cualquier cobro sin pedido activo. |
| **Los estados nuevos confunden a otros actores.** `PENDIENTE_PAGO` y `REEMBOLSO_PENDIENTE` no están en la lista oficial (`src/pedidos/pedidos.service.ts:16`), y la app de repartidores es de otra empresa. Un restaurante podría cocinar un pedido aún no pagado. | Media / alto | El restaurante y el repartidor no reciben pedidos en esos estados. Se avisa antes a la empresa de la app. |
| **Reservar antes de cobrar aparta repartidores de clientes que no pagan.** Es el precio de guardar el pedido como `PENDIENTE_PAGO` (3.2). | Media / medio | La reserva vence a los pocos minutos. Si más del 5 % de las reservas vencen, se acorta el plazo. |
| **La línea recta engaña en La Paz y concentra el trabajo** (ADR-001). Dos puntos cercanos pueden estar separados por una ladera, y quien espera cerca de muchos restaurantes recibe casi todos los pedidos. | Media / medio | El percentil 90 de minutos hasta la recogida, que ya propone el ADR-001. Se compara además cuántas entregas hace cada repartidor por semana. |
| **La migración a PostgreSQL pierde datos o se atrasa** (ADR-002). Es la pieza más grande, y levantar el proyecto en clase será más pesado. | Media / alto | Migrar por módulo, comparar conteos y montos, ensayar con una copia y mantener los JSON para volver atrás. Lo pagado antes de la migración funciona sin ella. |
| **El aviso de cancelación puede no llegar a la cocina.** El ADR-003 ya avisa al restaurante y al repartidor, pero el POS no permite anular comandas (`simuladores/pos-legado.ts:7-12`): en los locales con POS todo depende de que Operaciones llame a tiempo. | Media / alto | El registro y la alerta de avisos no recibidos que propone el ADR-003. Operaciones marca en el pedido que hizo la llamada. |
| **La tabla de transiciones del ADR-003 puede tener huecos.** Hoy `cambiarEstado` acepta cualquier cambio (`src/pedidos/pedidos.service.ts:231-242`): comprobamos que un pedido `CANCELADO` pasa a `EN_PREPARACION` con respuesta 200. Además, la app de repartidores escribe estados por su cuenta (`src/repartidor/repartidor.controller.ts:35`). | Media / alto | Una prueba por cada transición prohibida, empezando por `CANCELADO → EN_PREPARACION`. Alerta si un pedido reembolsado cambia de estado. |
| **Corregir la comisión tiene costo.** Hay que devolver lo cobrado de más a Don Tito y Heladería Polar, y Pollos Copacabana verá subir su descuento. | Alta / medio | Gerencia decide si se cobra lo retroactivo a Copacabana. Se avisa a los restaurantes antes de la primera liquidación corregida. |
| **El total puede venir del cliente** (fuera de nuestra lente). Si la app antigua manda `total`, el servidor lo acepta (`src/pedidos/pedidos.service.ts:113-118`). Un reembolso calculado sobre ese total sería incorrecto. | Media / alto | Reembolsar como máximo lo que realmente cobró la pasarela. Corregir el cálculo corresponde al reto de seguridad. |
| **En 4 semanas el escenario del viernes todavía no se cumple del todo.** El plan deja PostgreSQL para las semanas 5 y 6 (3.4), así que se sigue con JSON y un solo servidor. | Alta / alto | Hasta la migración no se agrega un segundo servidor. La reserva sin `await` (semana 3) y el estado `PENDIENTE_PAGO` (semana 2) protegen las dos reglas del escenario, pero solo dentro de un proceso. |
| **Las pruebas de contrato no sirven tal cual para la migración** (ADR-002). La ayuda `leerDatos` lee los archivos JSON directamente (`test/ayudas/entorno.ts:105`), y el contrato la usa 3 veces. Cuando los datos pasen a PostgreSQL, esas pruebas ya no encuentran nada. | Alta / medio | Cambiar `leerDatos` para que consulte a través de los repositorios **antes** de migrar, y recién entonces usar las 39 pruebas como red, como pide el ADR-002. |


---

## 7. Fuentes

<!-- Responsable: Todos -->

Formato APA 7. En «Dónde se usa» va la sección del documento que se apoya en cada fuente.

**Material del curso y del proyecto**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-01 | Universidad Católica Boliviana. (2026). *Arquitectura de Software (Módulo 7): guías de sesión y diapositivas* [Material de curso]. | Todo el documento; Sesión 3 (cuándo escribir un ADR) en 3.4; Sesión 4 (cuadrante de deuda, métricas de acoplamiento) en 3.3 y 3.4 |
| F-02 | Universidad Católica Boliviana. (2026). *ComidaYa v0: código fuente, incidentes y plantilla de entrega del proyecto final* [Software y documentación del curso]. | Toda la evidencia `archivo:línea` de 1, 2, 3 y 6; incidentes INC-03, INC-09, INC-13 e INC-16 |

**Evaluación de arquitectura y atributos de calidad**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-03 | Kazman, R., Klein, M., & Clements, P. (2000). *ATAM: Method for architecture evaluation* (Technical Report CMU/SEI-2000-TR-004). Software Engineering Institute, Carnegie Mellon University. https://www.sei.cmu.edu/library/atam-method-for-architecture-evaluation | 3.2: escenario, árbol de utilidad, puntos de sensibilidad y de compromiso, riesgos y no riesgos |
| F-04 | Bass, L., Clements, P., & Kazman, R. (2021). *Software architecture in practice* (4th ed.). Addison-Wesley. | 3.2 (escenarios de atributos de calidad) y atributos de calidad de cada ADR |
| F-05 | International Organization for Standardization & International Electrotechnical Commission. (2023). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model* (ISO/IEC 25010:2023). https://www.iso.org/standard/78176.html | Vocabulario de atributos de calidad en 1, 3.2 y 4 |
| F-06 | Richards, M., & Ford, N. (2020). *Fundamentals of software architecture: An engineering approach*. O'Reilly Media. | Análisis de trade-offs en 3.2, 4 y 6 |

**Decisiones de arquitectura (ADR)**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-07 | Nygard, M. (2011, 15 de noviembre). *Documenting architecture decisions*. Cognitect. https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions | Formato de ADR-001 a ADR-003 (contexto, opciones, decisión, consecuencias) y registro `docs/adr/` en 3.4 |

**Deuda técnica**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-08 | Cunningham, W. (1992). The WyCash portfolio management system. En *Addendum to the Proceedings on Object-Oriented Programming Systems, Languages, and Applications (OOPSLA '92)* (pp. 29–30). ACM. https://doi.org/10.1145/157709.157715 | Concepto de deuda técnica e interés en 3.3 |
| F-09 | Fowler, M. (2009, 14 de octubre). *Technical debt quadrant*. martinfowler.com. https://martinfowler.com/bliki/TechnicalDebtQuadrant.html | Cuadrante deliberada / inadvertida, prudente / imprudente en 3.3 |
| F-10 | Kruchten, P., Nord, R. L., & Ozkaya, I. (2019). *Managing technical debt: Reducing friction in software development*. Addison-Wesley. | Inventario priorizado por interés y esfuerzo (3.3) y plan de pago (3.4) |

**Diseño, modularidad y datos**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-11 | Martin, R. C. (2017). *Clean architecture: A craftsman's guide to software structure and design*. Prentice Hall. | Principio de dependencias acíclicas y métricas Ca, Ce e I (D-09, D-10, D-12, D-17; 3.4; 5.3 sin ciclos) |
| F-12 | Hunt, A., & Thomas, D. (1999). *The pragmatic programmer: From journeyman to master*. Addison-Wesley. | Principio DRY (D-02, D-07) |
| F-13 | Fowler, M. (2002). *Patterns of enterprise application architecture*. Addison-Wesley. | Patrón Repository (ADR-002, módulo `persistencia` en 5.3, semana 4 de 3.4) |
| F-14 | Kleppmann, M. (2017). *Designing data-intensive applications: The big ideas behind reliable, scalable, and maintainable systems*. O'Reilly Media. | Transacciones y concurrencia en 3.2 (R1, R2) y ADR-002 |
| F-15 | Garcia-Molina, H., & Salem, K. (1987). Sagas. En *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data* (pp. 249–259). ACM. https://doi.org/10.1145/38713.38742 | Saga con compensaciones en ADR-003 (opción D) y 3.4 |

**Documentación técnica y herramientas**

| # | Referencia | Dónde se usa |
|---|---|---|
| F-16 | Brown, S. (s. f.). *The C4 model for visualising software architecture*. Recuperado el 18 de diciembre de 2026, de https://c4model.com/ | Sección 5 (niveles de contexto, contenedores y componentes) |
| F-17 | Mermaid. (s. f.). *C4 diagrams*. Recuperado el 18 de diciembre de 2026, de https://mermaid.js.org/syntax/c4.html | Sintaxis de los diagramas de la sección 5 |
| F-18 | NestJS. (s. f.). *Circular dependency*. Recuperado el 18 de diciembre de 2026, de https://docs.nestjs.com/fundamentals/circular-dependency | D-09 e INC-16 (error de dependencia circular al arrancar) |
| F-19 | NestJS. (s. f.). *Task scheduling*. Recuperado el 18 de diciembre de 2026, de https://docs.nestjs.com/techniques/task-scheduling | Proceso de reembolsos con `@nestjs/schedule` en 5.2 |
| F-20 | The PostgreSQL Global Development Group. (s. f.). *Explicit locking*. En *PostgreSQL documentation*. Recuperado el 18 de diciembre de 2026, de https://www.postgresql.org/docs/current/explicit-locking.html | Bloqueo por fila (`SELECT … FOR UPDATE`) en ADR-002 |
| F-21 | Verweij, S. (s. f.). *dependency-cruiser* [Software]. GitHub. Recuperado el 18 de diciembre de 2026, de https://github.com/sverweij/dependency-cruiser | Regla de ciclos en el build (3.4) |
| F-22 | pahen. (s. f.). *madge* [Software]. GitHub. Recuperado el 18 de diciembre de 2026, de https://github.com/pahen/madge | Regla de ciclos en el build (3.4) |

**Uso de IA.** Cada integrante revisó su sección y responde por su contenido. Abajo, cada uno declara para qué usó herramientas de IA y qué verificó por su cuenta.

- **Carlos (1, 2 y 3.1):** usó IA para organizar el diagnóstico (1), relacionar incidentes con causas (2) y redactar una primera versión de las decisiones implícitas. Se revisó manualmente las evidencias en el código, los datos y se confirmó los resultados de las pruebas y peticiones descritas.
- **Yitzhak (3.2, 4 y 7):** usó IA para redactar borradores del ATAM y de los ADR y para buscar las referencias de la sección 7. Verificó contra `comidaya-v0` las evidencias `archivo:línea` que citan 3.2 y 4, y que cada referencia de la sección 7 existe (autor, año y DOI o URL).
- **Hugo (3.4 y 5)** usó IA para analizar el código y sus tecnologías, para buscar las referencias correspondientes a la sección 5 y para realizar los diagramas para que estéticamente se vean bien.
- **Antonio (3.3, 6 y revisión):** usó IA para analizar el código, probar los incidentes en copias del proyecto y redactar borradores de 3.3 y 6. Verificó las evidencias `archivo:línea` de todo el documento contra `comidaya-v0` y la coherencia entre las secciones 3, 4, 5 y 6.