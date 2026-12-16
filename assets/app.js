/* Vitrina estática — adaptada de src/templates/slideshow.html (misma lógica;
   los datos salen de ./data/*.json en vez de la API de la app). */
  // Sitio estático: las hojas y los datos se leen de ./data/*.json (los escribe
  // scripts/web_ruido_feed.py en el repo DB-ruido; ver PLAN-WEB-RUIDO.md).
  let SLIDES = [];
  const SECS = Math.min(120, Math.max(5,
    parseInt(new URLSearchParams(location.search).get('secs'), 10) || 60));
  // En la vitrina pública arranca sola (en la app interna arranca pausada, por desarrollo).
  const AUTOPLAY = true;
  let idx = 0, timer = null, jugando = AUTOPLAY, cargando = false;

  const $ = id => document.getElementById(id);
  const AXIS = { gridcolor: '#E4E8E8', zeroline: false };
  const PLOT_CFG = { displayModeBar: false, responsive: true };
  const TEAL = '#00928C';

  function layout48() {
    return {
      height: 210, margin: { t: 8, r: 12, b: 34, l: 46 },
      paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff', font: { color: '#212529', size: 11 },
      xaxis: Object.assign({ type: 'date', tickformat: '%d/%m %H:%M' }, AXIS),
      yaxis: Object.assign({ range: [30, 80], title: { text: 'dBA', font: { size: 10 } } }, AXIS),
      showlegend: false,
    };
  }

  function layoutWeek() {
    return {
      height: 210, margin: { t: 8, r: 12, b: 46, l: 46 },
      paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff', font: { color: '#212529', size: 11 },
      xaxis: Object.assign({ range: [0, 24], dtick: 4, title: { text: 'Hora', font: { size: 10 } } }, AXIS),
      yaxis: Object.assign({ range: [30, 80], title: { text: 'dBA', font: { size: 10 } } }, AXIS),
      legend: { orientation: 'h', y: -0.26, font: { size: 10 } },
    };
  }

  function reiniciarProgreso() {
    const bar = $('sl-progress-bar');
    bar.classList.remove('anim');
    void bar.offsetWidth;
    if (jugando) bar.classList.add('anim');
  }

  function programar() {
    clearTimeout(timer);
    if (jugando) timer = setTimeout(next, SECS * 1000);
  }

  function verHoja(cual) {
    $('sl-site-view').style.display = cual === 'sitio' ? '' : 'none';
    $('sl-region-view').style.display = cual === 'region' ? '' : 'none';
    $('sl-estado-view').style.display = cual === 'estado' ? 'flex' : 'none';
  }

  async function mostrar(i, primer) {
    if (cargando || !SLIDES.length) return;
    cargando = true;
    const wrap = $('sl-wrap');
    if (!primer) {                       // fade-out antes de cambiar de hoja
      wrap.style.opacity = 0;
      await new Promise(r => setTimeout(r, 260));
    }
    idx = (i + SLIDES.length) % SLIDES.length;
    $('sl-counter').textContent = (idx + 1) + ' / ' + SLIDES.length;
    $('sl-select').selectedIndex = idx;
    const slide = SLIDES[idx];
    try {
      if (slide.t === 'estado') {
        const r = await fetch('./data/estado.json?v=' + Date.now());
        pintarEstado(await r.json());
      } else if (slide.t === 'region') {
        const r = await fetch('./data/region-' + slide.i + '.json?v=' + Date.now());
        pintarRegion(await r.json());
      } else {
        const r = await fetch('./data/site-' + slide.id + '.json?v=' + Date.now());
        pintarFicha(await r.json());
      }
    } catch (e) {
      $('sl-title').textContent = 'Error al cargar';
      console.error(e);
    } finally {
      cargando = false;
      wrap.style.opacity = 1;            // fade-in con el contenido nuevo
      reiniciarProgreso();
      programar();
    }
  }

  /* ---------------- Mapas (MapLibre + estilo minimal sin textos) ---------------- */

  let mapaFicha = null, mapaRegion = null, pinsRegion = [];

  function mapaNuevo(idDiva, centro, zoom) {
    return new maplibregl.Map({
      container: idDiva,
      style: 'assets/estilo_mapa.json',
      center: centro, zoom: zoom,
      attributionControl: true, maxZoom: 15,
    });
  }

  // Igual que conPlotly: el CDN de MapLibre puede tardar o no llegar; se espera y se
  // reintenta su carga antes de rendirse (si no, el mapa queda vacío en silencio).
  function conMapLibre(cb, intentos = 60) {
    if (typeof maplibregl !== 'undefined') return cb();
    const original = document.querySelector('script[src*="maplibre"]');
    if (intentos === 60 && original && !document.getElementById('maplibre-retry')) {
      const s = document.createElement('script');
      s.id = 'maplibre-retry';
      s.src = original.src;
      document.head.appendChild(s);
    }
    if (intentos <= 0) return;
    setTimeout(() => conMapLibre(cb, intentos - 1), 150);
  }

  function pin(color, texto, onClick) {
    const el = document.createElement('div');
    el.className = 'sl-pin';
    el.style.background = color;
    el.textContent = texto;
    if (onClick) el.addEventListener('click', onClick);
    return el;
  }

  function indiceDeSitio(siteId) {
    return SLIDES.findIndex(s => s.t === 'site' && s.id === siteId);
  }

  /* ---------------- Hoja de sitio ---------------- */

  function pintarFicha(d) {
    if (!d.ok) throw new Error(d.error || 'error');
    verHoja('sitio');
    const s = d.site;

    $('sl-photo').innerHTML = s.photo_url
      ? '<img src="' + s.photo_url + '" alt="' + s.name.replace(/"/g, '&quot;') + '">'
      : '<div class="sl-photo-empty">Sin foto del sitio</div>';

    const titulo = $('sl-title');
    titulo.textContent = '';
    titulo.appendChild(document.createTextNode(s.station_id ? 'Estación ' : 'Sin estación asignada'));
    if (s.station_id) {
      const nombre = document.createElement('span');
      nombre.className = 'sl-station';
      nombre.textContent = s.name || s.station_id;
      titulo.appendChild(nombre);
    }
    $('sl-desc').innerHTML = s.description || '';
    $('sl-desc').style.display = s.description ? '' : 'none';

    const meta = [];
    if (s.comuna) meta.push('<strong>' + s.comuna + '</strong>');
    if (s.region) meta.push(s.region);
    if (s.station_id) meta.push('Est. ' + s.station_id);
    meta.push(d.last
      ? 'último dato ' + d.last.hour + ' · hace ' + d.last.age_str + ' · ' +
        String(d.last.laeq).replace('.', ',') + ' dBA' +
        (d.last.nivel ? ' (' + d.last.nivel + ')' : '')
      : 'sin datos en las últimas 48 h');
    $('sl-meta').innerHTML = meta.join(' · ');

    // mapa: un solo marcador
    if (s.lat && s.lon) {
      conMapLibre(() => {
        if (!mapaFicha) {
          mapaFicha = mapaNuevo('sl-map', [s.lon, s.lat], 13);
        } else {
          mapaFicha.jumpTo({ center: [s.lon, s.lat], zoom: 13 });
        }
        if (window.__pinFicha) window.__pinFicha.remove();
        const texto = d.last && d.last.laeq !== null ? String(Math.round(d.last.laeq)) : '–';
        window.__pinFicha = new maplibregl.Marker({
          element: pin(d.last ? d.last.color : '#9ca3af', texto), anchor: 'center',
        }).setLngLat([s.lon, s.lat]).addTo(mapaFicha);
        setTimeout(() => mapaFicha && mapaFicha.resize(), 60);
      });
    }

    $('sl-week-day').textContent = d.weekly.day || '';
    // El CDN de Plotly puede tardar: se espera en vez de asumir que ya cargó.
    conPlotly(() => {
      Plotly.newPlot('sl-chart', [{
        x: d.chart48.x, y: d.chart48.y, type: 'scatter', mode: 'lines',
        line: { color: TEAL, width: 1.6 },
        fill: 'tozeroy', fillcolor: 'rgba(0,146,140,0.12)',
        hovertemplate: '%{x|%d/%m %H:%M}<br>%{y:.1f} dBA<extra></extra>',
      }], layout48(), PLOT_CFG);

      Plotly.newPlot('sl-week', (d.weekly.traces || []).map(t => ({
        x: t.x, y: t.y, type: 'scatter', mode: 'lines+markers', name: t.name,
        line: { width: 1.4, color: t.name === 'Hoy' ? TEAL : '#9ca3af' },
        marker: { size: 4, color: t.name === 'Hoy' ? TEAL : '#9ca3af' },
        hovertemplate: t.name + ' · %{x:.1f} h<br>%{y:.1f} dBA<extra></extra>',
      })), layoutWeek(), PLOT_CFG);
    });
  }

  /* ---------------- Hoja de región ---------------- */

  function pintarRegion(d) {
    if (!d.ok) throw new Error(d.error || 'error');
    verHoja('region');
    const st = d.stations || [];

    $('sl-region-nombre').textContent = d.region;
    $('sl-region-n').textContent = st.length + ' ' + (st.length === 1 ? 'sitio' : 'sitios') +
      ' · escala ' + d.escala.toLowerCase();

    // leyenda de la escala vigente
    const nombres = ['Bajo', 'Moderado', 'Medio', 'Alto'];
    const colores = ['#22AF65', '#E06E10', '#BF1919', '#6712B2'];
    const c = d.cortes || [];
    const rangos = [
      '&lt; ' + c[0], c[0] + '–' + c[1], c[1] + '–' + c[2], '&gt; ' + c[2],
    ];
    $('sl-leyenda').innerHTML = '<strong>Nivel (dBA):</strong> ' + nombres.map((n, i) =>
      '<span class="sl-item"><span class="sl-dot" style="background:' + colores[i] + '"></span>' +
      n + ' ' + rangos[i] + '</span>').join('') +
      '<span class="sl-item" style="margin-left:auto">' + d.escala + '</span>';

    // tarjetas
    $('sl-region-cards').innerHTML = st.map(s =>
      '<div class="sl-rcard" style="border-left-color:' + s.color + '" onclick="irA(' +
        indiceDeSitio(s.site_id) + ')">' +
        '<div><div class="sl-rcard-nombre">' + s.name + '</div>' +
        '<div class="sl-rcard-hora">' + (s.hour || 'sin datos') + '</div></div>' +
        '<div class="sl-rcard-val" style="color:' + s.color + '">' +
          (s.laeq !== null ? String(s.laeq).replace('.', ',') : '–') +
          '<small> dBA</small></div>' +
      '</div>').join('');

    // mapa con un pin por estación
    conMapLibre(() => {
      if (!mapaRegion) {
        mapaRegion = mapaNuevo('sl-region-map', [st.length ? st[0].lon : -70.65, st.length ? st[0].lat : -33.44], 11);
      }
      pinsRegion.forEach(p => p.remove());
      pinsRegion = [];
      const bounds = new maplibregl.LngLatBounds();
      st.forEach(s => {
        if (!s.lat || !s.lon) return;
        const texto = s.laeq !== null ? String(Math.round(s.laeq)) : '–';
        const el = pin(s.color, texto, () => irA(indiceDeSitio(s.site_id)));
        pinsRegion.push(new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([s.lon, s.lat]).addTo(mapaRegion));
        bounds.extend([s.lon, s.lat]);
      });
      setTimeout(() => {
        mapaRegion.resize();
        if (!bounds.isEmpty()) mapaRegion.fitBounds(bounds, { padding: 70, maxZoom: 12.5, duration: 0 });
      }, 80);
    });
  }

  /* ---------------- Hoja de Estado Red ---------------- */

  function pintarEstado(d) {
    verHoja('estado');
    const st = d.stations || [];
    $('sl-estado-info').textContent = st.length + ' estaciones · actualizado ' + (d.generated_at || '—').replace('T', ' ');
    // agrupadas por región (el endpoint ya las entrega ordenadas así)
    const grupos = [];
    const porRegion = {};
    st.forEach(s => {
      const r = s.region || 'Sin región';
      if (!porRegion[r]) { porRegion[r] = []; grupos.push(r); }
      porRegion[r].push(s);
    });
    $('sl-estado-grid').innerHTML = grupos.map(r =>
      '<div class="er-region">' +
        '<div class="er-region-titulo">' + r + '<br><span>' + porRegion[r].length +
          (porRegion[r].length === 1 ? ' estación' : ' estaciones') + '</span></div>' +
        '<div class="er-grid">' +
          porRegion[r].map(s =>
            '<div class="er-card er-card-' + s.css_class + '">' +
              '<div class="er-site">' + (s.site_name || '—') + '<br>' +
                '<span class="er-st" title="' + (s.raw_datetime || '') + '">(' + s.station_id + ')</span></div>' +
              '<div class="er-age er-age-' + s.css_class + '">' + s.age_str + '</div>' +
            '</div>').join('') +
        '</div>' +
      '</div>'
    ).join('');
    const dk = d.disk;
    $('sl-estado-disk').innerHTML = dk
      ? '<div class="er-disk-bar"><div class="er-disk-used er-disk-' + dk.css_class +
        '" style="width:' + dk.used_pct + '%"></div></div>' +
        '<div class="er-disk-text"><strong>' + dk.free_str + '</strong> disponibles de <strong>' +
        dk.total_str + '</strong> <span class="er-disk-dim">· ' + dk.used_str + ' usados (' +
        dk.used_pct_str + ' %)</span></div>'
      : '';
  }

  function conPlotly(cb, intentos = 60) {
    if (typeof Plotly !== 'undefined') return cb();
    // Si el <script> del head no alcanzó a cargar (CDN lento o caído), se reintenta
    // una vez reusando su misma URL, en vez de rendirse con «Plotly no disponible».
    const original = document.querySelector('script[src*="plotly"]');
    if (intentos === 60 && original && !document.getElementById('plotly-retry')) {
      const s = document.createElement('script');
      s.id = 'plotly-retry';
      s.src = original.src;
      document.head.appendChild(s);
    }
    if (intentos <= 0) {
      $('sl-chart').textContent = 'Plotly no disponible';
      $('sl-week').textContent = 'Plotly no disponible';
      return;
    }
    setTimeout(() => conPlotly(cb, intentos - 1), 150);
  }

  function irA(i) { mostrar(i); }
  function next() { mostrar(idx + 1); }
  function prev() { mostrar(idx - 1); }

  function togglePlay() {
    jugando = !jugando;
    $('sl-play').textContent = jugando ? '⏸' : '▶';
    reiniciarProgreso();
    programar();
  }

  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  // Kiosco: por URL (?kiosk=1) o mientras el navegador esté en pantalla completa.
  const KIOSK_URL = true;   // vitrina pública: siempre en modo kiosco
  document.addEventListener('fullscreenchange', () => {
    document.body.classList.toggle('kiosk', KIOSK_URL || !!document.fullscreenElement);
  });

  function tickReloj() {
    const d = new Date();
    const fecha = d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const hora = d.toLocaleTimeString('es-CL', { hour12: false });
    $('sl-clock').textContent = fecha + ' · ' + hora;
  }
  setInterval(tickReloj, 1000);
  tickReloj();

  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  });

  /* --- Arranque: se leen las hojas publicadas (data/slides.json) desde el repo --- */
  (async () => {
    try {
      const r = await fetch('./data/slides.json?v=' + Date.now());
      SLIDES = (await r.json()).slides || [];
    } catch (e) { SLIDES = []; }
    $('sl-select').innerHTML = SLIDES.map(
      (s, i) => '<option value="' + i + '">' + s.label + '</option>').join('');
    const nSites = SLIDES.filter(s => s.t === 'site').length;
    document.querySelector('.sl-head-info').textContent =
      nSites + ' sitios · ' + SLIDES.length + ' hojas · rota cada ' + SECS + ' s';
    $('sl-wrap').style.setProperty('--secs', SECS + 's');
    $('sl-play').textContent = jugando ? '⏸' : '▶';
    if (!SLIDES.length) { $('sl-title').textContent = 'Sin datos publicados'; return; }
    mostrar(0, true);
  })();
