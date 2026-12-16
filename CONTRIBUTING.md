# Cómo contribuir

## 1. Una vez

```bash
git clone https://github.com/yitzhakmatias/comidaya-reto2-grupo3.git
cd comidaya-reto2-grupo3
```

Si no sabes usar git, también puedes editar directo en GitHub: abre tu archivo en `secciones/`, pulsa el lápiz ✏️ y guarda con *Commit changes*.

## 2. Cada vez que trabajas

```bash
git pull                       # trae lo último
# edita SOLO tus archivos en secciones/
git add secciones/ evidencia/
git commit -m "Seccion 1: agrego D-05 a D-08"
git push
```

- Cada sección vive en su propio archivo, así no nos pisamos.
- **No cambies el título (`##` / `###`) con el que empieza tu archivo**: tiene que coincidir con la plantilla.
- Si quieres comentar la parte de otro, abre un *Issue* o déjale un comentario en el commit en vez de editar su archivo.

## 3. Evidencia

Todo lo que digamos necesita archivo y línea de ComidaYa (por ejemplo `src/pedidos/pedidos.service.ts:89-93`).
Las salidas de curl, capturas y logs van en `evidencia/`, con nombres como `INC-03-curl.txt` o `D-04-captura.png`.

## 4. Armar el entregable

```bash
node unir.mjs
```

Une `secciones/*.md` en orden y genera `entrega-grupo-3.md`. Lo corre Hugo al final; cualquiera puede correrlo para ver cómo va.

## 5. Revisión (Antonio)

Antes de entregar, Antonio revisa cada afirmación contra el código. Si no se puede señalar el archivo y la línea, se saca. También verifica que los números y títulos de sección coincidan con la plantilla y que se hayan borrado las notas en cursiva.
