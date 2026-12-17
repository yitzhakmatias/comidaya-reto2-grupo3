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

### 3.3 Inventario de deuda técnica priorizado

<!-- Responsable: Antonio -->

### 3.4 Plan de pago

<!-- Responsable: Hugo -->

---

## 4. Decisiones (ADR)

<!-- Responsable: Yitzhak -->

Las decisiones de arquitectura de su propuesta, con este formato. **La ficha de tu reto dice cuántos ADR como mínimo y sobre qué.**

### ADR-001 · Asignación de repartidores

- **Estado:** Propuesta
- **Atributos de calidad afectados:** …

**Contexto.** Qué pasa en ComidaYa y por qué hay que decidir (hechos, con referencia a D-xx o INC-xx).

**Opciones consideradas.**
1. **Opción A.** …
2. **Opción B.** …
3. **Opción C.** …

**Decisión.** "Usamos…", "No usamos…".

**Consecuencias.**
- **Gana:** …
- **Paga:** … (siempre hay algo)
- **Riesgos:** … y cómo se detectarían.

### ADR-002 · Persistencia: seguir con archivos JSON o cambiar

### ADR-003 · Pago y repartidor al cancelar un pedido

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
