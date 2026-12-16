# Red de Monitoreo de Ruido Ambiental — Vitrina

Sitio estático (GitHub Pages) con la vitrina de la Red de Monitoreo de Ruido Ambiental del
Ministerio del Medio Ambiente de Chile: nivel de ruido por sitio, perfil semanal, ubicación de las
estaciones por región y estado de la red.

## Contenido

| Ruta | Qué es |
|---|---|
| `index.html` | la vitrina: rota sola entre hojas (región -> sus sitios -> ... -> estado de la red) |
| `assets/app.js` | lógica de la vitrina (lee `data/*.json`, nada más) |
| `assets/vitrina.css`, `assets/style.css` | estilos de la vitrina y base |
| `assets/estilo_mapa.json` | estilo de mapa minimalista (sin etiquetas de calles) |
| `data/` | **los datos publicados**: `slides.json`, `region-<i>.json`, `site-<id>.json`, `estado.json` |
| `img/` | logo institucional y la foto de cada sitio (`img/sites/<site_id>.jpg`) |

## Cómo se actualiza

No hay backend: el sitio es de solo lectura. Cada hora, desde la base de datos interna, se
regeneran los `data/*.json` (y las fotos si cambió alguna) y se hace `git push`; GitHub Pages
publica la nueva versión en uno o dos minutos. La hora de generación está en `data/slides.json`
(`generado`) y en `data/estado.json` (`generated_at`).

`data/slides.json` manda el orden de las hojas; cada hoja apunta a su archivo de datos. Un sitio
sin datos recientes muestra su ficha con el aviso correspondiente, no desaparece.

## Detalles de uso

- La vitrina arranca sola y muestra cada hoja ~60 s. `?secs=N` (5-120) cambia el ritmo.
- Teclado: `<-`/`->` cambian de hoja, espacio pausa, `⛶` pantalla completa.
- El selector de la barra inferior salta a cualquier hoja.

## Créditos y licencias

- Mapas: [MapLibre GL JS](https://maplibre.org) + [OpenFreeMap](https://openfreemap.org) ©
  OpenMapTiles, © OpenStreetMap contributors.
- Gráficos: Plotly.js (MIT). Tipografía: Comfortaa (SIL Open Font License).
- Datos y fotografías: Ministerio del Medio Ambiente de Chile.
