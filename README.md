# CoffeeMap3D – Reporte de fertilización

Página que genera el **reporte PDF** de la app de Google Earth Engine *CoffeeMap3D*.
La app envía los datos de la parcela en la URL (`#...`). La página arma el reporte y descarga el PDF en el navegador del usuario.

Proyecto: *CoffeeMap3D: Desarrollo de una Plataforma Avanzada de Mapeo 3D de Suelos Cafetaleros en Amazonas…*
Contrato N.° PE501093902-2024-PROCIENCIA-BM · UNTRM – INDES-CES.

## Contenido

| Archivo | Uso |
|---|---|
| `reporte_cafe.html` | Página del reporte (la que abre la app) |
| `index.html` | Portada del repositorio, con enlace al ejemplo |
| `assets/logos/` | Logos institucionales |
| `gee/CoffeeMap3D_app.js` | Script de la app GEE, ya apuntando a este repositorio |

## Publicar en GitHub Pages (cuenta `barbozars`)

1. Entra a <https://github.com/new>, crea el repositorio **`coffeemap3d`** como **Public** y deja las demás opciones como están.
2. En el repositorio nuevo, elige **Add file → Upload files** y arrastra todo el contenido de esta carpeta: `reporte_cafe.html`, `index.html`, `README.md`, `assets/` y `gee/`. Luego pulsa **Commit changes**.
3. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)**, y pulsa **Save**.
4. Espera 1–2 minutos y abre el ejemplo:
   <https://barbozars.github.io/coffeemap3d/reporte_cafe.html?demo>
5. En el Code Editor de GEE, reemplaza el script de la app por `gee/CoffeeMap3D_app.js` y vuelve a publicar la app (**Apps → Manage Apps → actualizar**).

La URL que usa la app es:

```js
var REPORTE_URL = 'https://barbozars.github.io/coffeemap3d/reporte_cafe.html';
```

## Datos que recibe el reporte

Los campos marcados con † son nuevos. Si la app no los envía, el reporte funciona igual sin ellos.

```text
fecha, productor, dni, area_ha, perimetro_m, profundidad, rendimiento,
estadisticas {encabezados, filas}, porProfundidad {…}, balance {…}, texto,
mapas [{grupo: 'dosis'|'suelo', titulo, url, min, max, unidades, paleta}],
suelo {pH, Al, MO, cic, satBases, cal_kg} †,
centroide {lon, lat} †, mapaUbicacion (URL de miniatura) †, ubicacion (texto) †
```

## Notas

- **Privacidad:** el nombre y el DNI van en el fragmento `#` de la URL. El navegador no envía esa parte a GitHub, así que no quedan en ningún servidor.
- **Vigencia de los mapas:** las miniaturas de Earth Engine caducan en unas horas. Conviene generar el PDF apenas se crea el enlace. El botón *Descargar HTML* guarda una copia con las imágenes incrustadas.
- **Ajustes:** para cambiar textos, logos o la descarga automática, edita el bloque `CONFIG` al inicio del script de `reporte_cafe.html`.
