/* ==========================================================
   La Kabaña — datos editables
   Cambia aquí el teléfono, la dirección o el horario y la web
   se actualiza sola: textos, enlaces de WhatsApp, mapa, horario
   y el aviso de "abierto ahora".

   Platos y precios: la web lee la carta de lakabana.github.io
   (restaurante/menu.json y polleria/menu.json), los mismos archivos
   que cambia el editor (admin.html). Así, un precio cambiado en el
   editor aparece aquí también. La carta escrita en index.html solo
   se ve si esos archivos no se pueden leer, por ejemplo al abrir
   index.html con doble clic.
   ========================================================== */
const CONFIG = {
  nombre: 'La Kabaña',
  whatsapp: '51992681294',   // código de país (51) + número, sin espacios ni "+"
  telefono: '992 681 294',   // como se muestra en pantalla
  direccion: 'Jr. Independencia 570',
  ciudad: 'Pucallpa, Ucayali',
  mapa: 'Jr. Independencia 570, Pucallpa, Ucayali, Perú', // lo que se busca en Google Maps

  // Horario por día: 0 = domingo, 1 = lunes … 6 = sábado.
  // Cada día es una lista de tramos ['apertura', 'cierre'] en formato 24 h. [] = cerrado.
  horario: {
    0: [['09:00', '22:00']],
    1: [['09:00', '22:00']],
    2: [],                     // martes cerrado
    3: [['09:00', '22:00']],
    4: [['09:00', '22:00']],
    5: [['09:00', '22:00']],
    6: [['09:00', '22:00']],
  },

  reservas: {
    maxPersonas: 15,
    minutosDeAnticipacion: 60,   // no se puede reservar para dentro de menos de 1 hora
    ultimaReservaAntesDeCerrar: 60, // última mesa 1 hora antes de cerrar
    diasHaciaAdelante: 60,
  },

  carta: {
    // Las cartas digitales y su editor viven en otra dirección: se leen de allá.
    archivos: [
      'https://lakabana.github.io/restaurante/menu.json',
      'https://lakabana.github.io/polleria/menu.json',
    ],
    // Secciones que van al final, después de la pollería (por su título).
    alFinal: ['Guarniciones', 'Bebidas', 'Bebidas fuertes'],
    // Notas cortas bajo el título de una sección (por su título).
    notas: {
      'Guarniciones': 'Para acompañar o sumar a tu plato.',
      'Bebidas fuertes': 'Solo para mayores de 18 años.',
    },
  },

  // Pega aquí los enlaces completos. Las que queden vacías no se muestran.
  redes: {
    Facebook: '',
    Instagram: 'https://www.instagram.com/pollerialakabana/',
    TikTok: '',
  },
};

/* ==========================================================
   A partir de aquí no hace falta tocar nada.
   ========================================================== */

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const soles = (n) => `S/ ${n.toFixed(2)}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const aMinutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const hora = (min) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
const alasHora = (min) => (Math.floor(min / 60) % 12 === 1 ? 'a la' : 'a las');
const hastaHora = (min) => (Math.floor(min / 60) % 12 === 1 ? 'hasta la' : 'hasta las');

/** Fecha y hora actuales en Pucallpa (America/Lima), sin importar la zona del visitante. */
function ahoraEnPucallpa() {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Lima',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const dia = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[partes.weekday];
  return {
    dia,
    min: (Number(partes.hour) % 24) * 60 + Number(partes.minute),
    fecha: `${partes.year}-${partes.month}-${partes.day}`,
  };
}

const tramosDe = (dia) => (CONFIG.horario[dia] || []).map(([a, c]) => [aMinutos(a), aMinutos(c)]);

function sumarDias(fechaISO, n) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return f.toISOString().slice(0, 10);
}
const diaDeFecha = (fechaISO) => { const [y, m, d] = fechaISO.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

function abrirWhatsApp(texto) {
  const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;
  const ventana = window.open(url, '_blank');
  if (ventana) ventana.opener = null;
  else window.location.href = url;
  return url;
}

const live = $('[data-live]');
function anunciar(texto) {
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = texto; });
}

function mostrarError(input, mensaje) {
  const error = document.getElementById(`${input.id}-error`);
  if (mensaje) {
    input.setAttribute('aria-invalid', 'true');
    if (error) { error.textContent = mensaje; error.hidden = false; }
  } else {
    input.removeAttribute('aria-invalid');
    if (error) { error.textContent = ''; error.hidden = true; }
  }
}

/* ---------- Datos de contacto en toda la página ---------- */

function aplicarConfig() {
  $$('[data-config]').forEach((el) => {
    const valor = CONFIG[el.dataset.config];
    if (typeof valor === 'string') el.textContent = valor;
  });
  $$('[data-wa]').forEach((a) => { a.href = `https://wa.me/${CONFIG.whatsapp}`; });
  $$('[data-tel]').forEach((a) => { a.href = `tel:+${CONFIG.whatsapp}`; });

  const q = encodeURIComponent(CONFIG.mapa);
  $$('[data-maps-link]').forEach((a) => { a.href = `https://www.google.com/maps/search/?api=1&query=${q}`; });
  const mapa = $('[data-map]');
  const src = `https://www.google.com/maps?q=${q}&z=17&output=embed`;
  if (mapa && mapa.getAttribute('src') !== src) mapa.src = src;

  const redes = Object.entries(CONFIG.redes).filter(([, url]) => url);
  if (redes.length) {
    $('[data-redes-list]').innerHTML = redes
      .map(([nombre, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(nombre)}</a></li>`)
      .join('');
    $('[data-redes]').hidden = false;
  }

  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
}

/* ---------- Horario y "abierto ahora" ---------- */

function textoTramos(dia) {
  const tramos = tramosDe(dia);
  if (!tramos.length) return 'Cerrado';
  return tramos.map(([a, c]) => `${hora(a)} – ${hora(c)}`).join(' y ');
}

/** Agrupa los días seguidos con el mismo horario, de lunes a domingo. */
function gruposHorario() {
  const grupos = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const t = textoTramos(d);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.t === t) ultimo.dias.push(d);
    else grupos.push({ t, dias: [d] });
  }
  // Si la semana termina como empieza, se unen: "Miércoles a lunes" en vez de "Lunes" + "Miércoles a domingo".
  if (grupos.length > 2 && grupos[0].t === grupos[grupos.length - 1].t) {
    const primero = grupos.shift();
    grupos[grupos.length - 1].dias.push(...primero.dias);
  }
  // Primero los días abiertos, al final los cerrados.
  return grupos.sort((a, b) => (a.t === 'Cerrado') - (b.t === 'Cerrado'));
}

const nombreGrupo = (g) => {
  if (g.dias.length === 7) return 'Todos los días';
  if (g.dias.length === 1) return cap(DIAS[g.dias[0]]);
  return `${cap(DIAS[g.dias[0]])} a ${DIAS[g.dias[g.dias.length - 1]]}`;
};

function renderHorario() {
  const grupos = gruposHorario();

  // Resumen de una línea (pie de página)
  const abiertos = grupos.filter((g) => g.t !== 'Cerrado');
  const cerrados = grupos.filter((g) => g.t === 'Cerrado').flatMap((g) => g.dias);
  if (abiertos.length === 1) {
    const resumen = `${nombreGrupo(abiertos[0])}, ${abiertos[0].t}`
      + (cerrados.length ? ` · ${cerrados.map((d) => DIAS[d]).join(' y ')} cerrado` : '');
    $$('[data-horario-resumen]').forEach((el) => { el.textContent = resumen; });
  }

  const cont = $('[data-horario]');
  if (!cont) return;
  const nombre = nombreGrupo;
  const hoy = ahoraEnPucallpa().dia;
  cont.innerHTML = `<dl class="horario">${grupos
    .map((g) => {
      const esHoy = g.dias.includes(hoy) && grupos.length > 1;
      return `<div class="horario__row${esHoy ? ' is-today' : ''}"><dt>${nombre(g)}${esHoy ? ' <span class="sr-only">(hoy)</span>' : ''}</dt><dd>${g.t}</dd></div>`;
    })
    .join('')}</dl>`;
}

function estadoActual() {
  const ahora = ahoraEnPucallpa();
  for (const [a, c] of tramosDe(ahora.dia)) {
    if (ahora.min >= a && ahora.min < c) {
      return { abierto: true, texto: `Abierto ahora · ${hastaHora(c)} ${hora(c)}` };
    }
  }
  for (let i = 0; i < 8; i++) {
    const d = (ahora.dia + i) % 7;
    for (const [a] of tramosDe(d)) {
      if (i === 0 && a <= ahora.min) continue;
      const cuando = i === 0 ? 'hoy' : i === 1 ? 'mañana' : `el ${DIAS[d]}`;
      const abre = `${cuando} ${alasHora(a)} ${hora(a)}`;
      return { abierto: false, abre, texto: `Cerrado ahora · abrimos ${abre}` };
    }
  }
  return { abierto: false, texto: 'Cerrado por ahora' };
}

function renderEstado() {
  const { abierto, texto, abre } = estadoActual();
  const el = $('[data-status]');
  if (el) {
    $('[data-status-text]', el).textContent = texto;
    el.classList.toggle('is-closed', !abierto);
  }
  // Aviso en el panel de pedido: se puede pedir igual, pero que sepan cuándo respondemos.
  const aviso = $('[data-aviso-cerrado]');
  if (aviso) {
    aviso.hidden = abierto;
    aviso.textContent = abre
      ? `Ahora estamos cerrados. Puedes enviar tu pedido y te respondemos cuando abramos, ${abre}` // ya termina en "a. m."/"p. m."
      : 'Ahora estamos cerrados. Puedes enviar tu pedido y te respondemos cuando abramos.';
  }
}

/* ---------- Cabecera y navegación ---------- */

function iniciarCabecera() {
  const header = $('[data-header]');
  const alHacerScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', alHacerScroll, { passive: true });
  alHacerScroll();

  const toggle = $('.nav__toggle');
  const lista = $('#nav-list');
  const cerrar = () => { toggle.setAttribute('aria-expanded', 'false'); lista.classList.remove('is-open'); };
  toggle.addEventListener('click', () => {
    const abierto = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!abierto));
    lista.classList.toggle('is-open', !abierto);
  });
  lista.addEventListener('click', (e) => { if (e.target.closest('a')) cerrar(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lista.classList.contains('is-open')) { cerrar(); toggle.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (lista.classList.contains('is-open') && !e.target.closest('.nav')) cerrar();
  });
}

function iniciarCategorias() {
  const nav = $('[data-cats]');
  if (!nav || !('IntersectionObserver' in window)) return;
  const enlaces = $$('a', nav);
  const porId = new Map(enlaces.map((a) => [a.hash.slice(1), a]));
  const marcar = (id) => {
    enlaces.forEach((a) => a.removeAttribute('aria-current'));
    const a = porId.get(id);
    if (!a) return;
    a.setAttribute('aria-current', 'true');
    nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
  };
  const obs = new IntersectionObserver(
    (entradas) => entradas.forEach((en) => { if (en.isIntersecting) marcar(en.target.id); }),
    { rootMargin: '-35% 0px -60% 0px' },
  );
  $$('.cat').forEach((s) => obs.observe(s));
}

/* ---------- Carta desde el editor (admin.html) ---------- */

const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\//g, '-').replace(/\+/g, ' ').replace(/[^a-z0-9.]+/g, '-').replace(/\./g, '').replace(/^-+|-+$/g, '');

// "Platos Regionales" → "Platos regionales", "OFERTÓN" → "Ofertón"
const tituloSeccion = (t) => {
  const s = String(t || '').trim().toLowerCase();
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/la kabaña/g, 'La Kabaña');
};

const precioTexto = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/**
 * Lee la carta de los archivos del editor y la pone en la página.
 * Devuelve false (y deja la carta de index.html) si no se pueden leer.
 */
async function cargarCarta() {
  const menu = $('.carta__menu');
  const nav = $('[data-cats]');
  if (!menu || !nav || location.protocol === 'file:') return false;

  const leer = (url) => fetch(url, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
  });
  let datos;
  try {
    const limite = new Promise((_, falla) => setTimeout(() => falla(new Error('tiempo')), 4000));
    datos = await Promise.race([Promise.all(CONFIG.carta.archivos.map(leer)), limite]);
  } catch {
    return false;
  }

  try {
    // Une las secciones de las dos cartas por título: "Bebidas" sale una vez, sin platos repetidos.
    const secciones = new Map();
    datos.forEach((d) => (d.secciones || []).forEach((s) => {
      // Una sección vacía no reserva lugar (el restaurante tiene "Pollos a la brasa" vacía en 3.er lugar).
      if (!(s.platos || []).length) return;
      const titulo = tituloSeccion(s.titulo);
      const clave = slug(titulo) || slug(s.id);
      if (!clave) return;
      if (!secciones.has(clave)) secciones.set(clave, { clave, titulo, platos: [], vistos: new Set() });
      const sec = secciones.get(clave);
      (s.platos || []).forEach((p) => {
        const k = slug(p && p.nombre);
        if (!k || sec.vistos.has(k)) return;
        sec.vistos.add(k);
        sec.platos.push(p);
      });
    }));

    const alFinal = CONFIG.carta.alFinal.map(slug);
    const ordenadas = [
      ...[...secciones.values()].filter((s) => !alFinal.includes(s.clave)),
      ...alFinal.map((k) => secciones.get(k)).filter(Boolean),
    ].filter((s) => s.platos.length);
    if (!ordenadas.length) return false;

    const notas = new Map(Object.entries(CONFIG.carta.notas).map(([t, n]) => [slug(t), n]));
    const usados = new Set();
    const htmlPlato = (p) => {
      const precio = Number(p.precio);
      const tienePrecio = p.precio !== '' && p.precio != null && Number.isFinite(precio);
      const pedible = tienePrecio && !p.agotado;
      const base = slug(p.nombre);
      let id = base;
      for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
      usados.add(id);
      const marcador = p.agotado
        ? '<span class="dish__soldout">Agotado</span>'
        : tienePrecio
          ? `<span class="dish__price"><span class="cur">S/</span>${precioTexto(precio)}</span>`
          : '<span class="dish__price dish__price--ask">Consultar</span>';
      const detalle = String(p.detalle || '').trim();
      return `<li class="dish${p.agotado ? ' is-soldout' : ''}"${pedible ? ` data-id="${esc(id)}" data-price="${precio}"` : ''}>`
        + '<div class="dish__body">'
        + `<div class="dish__line"><h4 class="dish__name">${esc(p.nombre)}</h4><span class="dish__dots" aria-hidden="true"></span>${marcador}</div>`
        + (detalle ? `<p class="dish__desc">${esc(/[.!?]$/.test(detalle) ? detalle : `${detalle}.`)}</p>` : '')
        + '</div></li>';
    };

    const html = ordenadas.map((s) => {
      const compacta = s.platos.every((p) => !String(p.detalle || '').trim());
      const nota = notas.get(s.clave);
      return `<section class="cat" id="cat-${s.clave}" aria-labelledby="t-${s.clave}">`
        + `<div class="cat__head"><h3 id="t-${s.clave}">${esc(s.titulo)}</h3>${nota ? `<p class="cat__note">${esc(nota)}</p>` : ''}</div>`
        + `<ul class="dishes${compacta ? ' dishes--compact' : ''}">${s.platos.map(htmlPlato).join('')}</ul>`
        + '</section>';
    }).join('');
    const chips = ordenadas.map((s) => `<a href="#cat-${s.clave}">${esc(s.titulo)}</a>`).join('');

    // Todo armado: recién ahora se reemplaza la carta de respaldo.
    $$('.cat', menu).forEach((el) => el.remove());
    menu.insertAdjacentHTML('beforeend', html);
    $$('a', nav).forEach((a) => a.remove());
    nav.insertAdjacentHTML('beforeend', chips);
    return true;
  } catch {
    return false;
  }
}

/* ---------- Buscador de la carta ---------- */

function iniciarBuscador() {
  const input = $('[data-buscar]');
  if (!input) return;
  const vacio = $('[data-buscar-vacio]');
  const termino = $('[data-buscar-termino]');
  const nav = $('[data-cats]');
  const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // "papas" encuentra "papa", "salchipapas" encuentra "salchipapa".
  const raiz = (w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);

  const secciones = $$('.cat').map((cat) => {
    const titulo = normalizar($('h3', cat).textContent);
    return {
      cat,
      chip: nav && $(`a[href="#${cat.id}"]`, nav),
      platos: $$('.dish', cat).map((li) => ({
        li,
        texto: `${titulo} ${normalizar($('.dish__name', li).textContent)} ${normalizar($('.dish__desc', li)?.textContent || '')}`,
      })),
    };
  });

  let aviso;
  function filtrar() {
    const palabras = normalizar(input.value.trim()).split(/\s+/).filter(Boolean).map(raiz);
    let total = 0;
    secciones.forEach((s) => {
      let visibles = 0;
      s.platos.forEach((p) => {
        const coincide = palabras.every((w) => p.texto.includes(w));
        p.li.hidden = !coincide;
        if (coincide) visibles += 1;
      });
      s.cat.hidden = visibles === 0;
      if (s.chip) s.chip.hidden = visibles === 0;
      total += visibles;
    });
    termino.textContent = input.value.trim();
    vacio.hidden = total > 0;

    clearTimeout(aviso);
    if (palabras.length) {
      aviso = setTimeout(() => anunciar(
        total ? `${total} ${total === 1 ? 'plato encontrado' : 'platos encontrados'}` : 'Ningún plato coincide con tu búsqueda',
      ), 500);
    }
  }

  const limpiar = () => { input.value = ''; filtrar(); input.focus(); };
  input.addEventListener('input', filtrar);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { e.preventDefault(); limpiar(); }
    if (e.key === 'Enter') input.blur(); // cierra el teclado del celular y deja ver los resultados
  });
  $('[data-buscar-limpiar]')?.addEventListener('click', limpiar);

  // La lupa de la barra fija lleva de vuelta al buscador desde cualquier parte de la carta.
  // Salto directo: desde el final de la carta un desplazamiento suave tardaría demasiado.
  $('[data-ir-buscar]')?.addEventListener('click', () => {
    input.scrollIntoView({ behavior: 'instant', block: 'start' });
    input.focus({ preventScroll: true });
  });

  if (input.value) filtrar(); // el navegador puede restaurar el texto al volver atrás
}

/* ---------- Pedido ---------- */

function iniciarPedido() {
  const CLAVE = 'lakabana-pedido';
  const VIGENCIA_MS = 6 * 60 * 60 * 1000; // un pedido guardado dura 6 horas

  const platos = new Map(
    $$('.dish[data-id]').map((li) => [li.dataset.id, { // los agotados o sin precio no se pueden pedir
      id: li.dataset.id,
      nombre: $('.dish__name', li).textContent.trim(),
      precio: Number(li.dataset.price),
      li,
    }]),
  );
  /** @type {Map<string, number>} */
  const carrito = new Map();

  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (guardado && Date.now() - guardado.t < VIGENCIA_MS) {
      guardado.items.forEach(([id, n]) => { if (platos.has(id) && n > 0) carrito.set(id, Math.min(n, 99)); });
    }
  } catch { /* sin almacenamiento: el pedido vive solo en esta visita */ }

  const guardar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), items: [...carrito] })); } catch { /* ignorar */ }
  };

  const panel = $('#pedido');
  const titulo = $('#pedido-title');
  const barra = $('[data-bar]');
  const pasos = $$('[data-step]', panel);
  const lineas = $('[data-lines]', panel);
  const form = $('[data-pedido-form]', panel);
  const grande = window.matchMedia('(min-width: 64rem)');
  let pasoActual = 1;
  let ultimoMensajeUrl = '';

  // Botón "+" en cada plato
  platos.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dish__add';
    btn.dataset.add = p.id;
    btn.setAttribute('aria-label', `Agregar ${p.nombre} al pedido`);
    btn.innerHTML = '<svg aria-hidden="true"><use href="#i-plus"/></svg><span class="dish__count" hidden></span>';
    p.li.append(btn);
    p.btn = btn;
  });

  const totales = () => {
    let cantidad = 0;
    let total = 0;
    carrito.forEach((n, id) => { cantidad += n; total += n * platos.get(id).precio; });
    return { cantidad, total };
  };

  function irAPaso(n, { enfocar = true } = {}) {
    pasoActual = n;
    pasos.forEach((el) => { el.hidden = Number(el.dataset.step) !== n; });
    panel.scrollTop = 0;
    if (!enfocar) return;
    if (n === 2) $('#p-nombre').focus();
    else titulo.focus({ preventScroll: !panel.matches(':modal') && grande.matches });
  }

  function render() {
    const { cantidad, total } = totales();
    const enfocado = document.activeElement;
    const foco = enfocado && enfocado.closest && enfocado.closest('[data-lines]')
      ? { accion: enfocado.dataset.inc ? 'inc' : 'dec', id: enfocado.dataset.inc || enfocado.dataset.dec }
      : null;

    lineas.innerHTML = [...carrito].map(([id, n]) => {
      const p = platos.get(id);
      return `<li class="line">
        <span class="line__name">${esc(p.nombre)}</span>
        <span class="line__sum">${soles(p.precio * n)}</span>
        <span class="stepper">
          <button type="button" data-dec="${esc(id)}" aria-label="Quitar un ${esc(p.nombre)}"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
          <output aria-label="Cantidad">${n}</output>
          <button type="button" data-inc="${esc(id)}" aria-label="Agregar otro ${esc(p.nombre)}"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
        </span>
        <span class="line__unit">${soles(p.precio)} c/u</span>
      </li>`;
    }).join('');

    const vacio = cantidad === 0;
    $('[data-empty]', panel).hidden = !vacio;
    $$('[data-total-row]', panel).forEach((el) => { el.hidden = vacio; });
    $('[data-next]', panel).hidden = vacio;
    $$('[data-subtotal]', panel).forEach((el) => { el.textContent = soles(total); });

    platos.forEach((p) => {
      const n = carrito.get(p.id) || 0;
      const badge = $('.dish__count', p.btn);
      badge.hidden = n === 0;
      badge.textContent = String(n);
      p.btn.setAttribute('aria-label', n ? `Agregar ${p.nombre} al pedido (llevas ${n})` : `Agregar ${p.nombre} al pedido`);
    });

    $('[data-bar-count]').textContent = String(cantidad);
    $('[data-bar-total]').textContent = soles(total);
    barra.setAttribute('aria-label', `Ver mi pedido: ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'}, ${soles(total)}`);
    const mostrarBarra = !vacio && !grande.matches;
    barra.hidden = !mostrarBarra;
    document.body.classList.toggle('has-bar', mostrarBarra);

    if (vacio && pasoActual === 2) irAPaso(1, { enfocar: false });

    if (foco) {
      const destino = $(`[data-${foco.accion}="${CSS.escape(foco.id)}"]`, lineas)
        || $(`[data-inc="${CSS.escape(foco.id)}"]`, lineas)
        || titulo;
      destino.focus();
    }
    guardar();
  }

  function cambiar(id, delta) {
    const n = Math.max(0, Math.min(99, (carrito.get(id) || 0) + delta));
    if (n === 0) carrito.delete(id);
    else carrito.set(id, n);
    if (pasoActual === 3) irAPaso(1, { enfocar: false });
    render();
    const { cantidad } = totales();
    const nombre = platos.get(id).nombre;
    anunciar(delta > 0
      ? `${nombre} agregado. Llevas ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'}.`
      : n === 0 ? `${nombre} quitado del pedido.` : `Quitaste un ${nombre}. Quedan ${n}.`);
  }

  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      cambiar(add.dataset.add, 1);
      add.classList.remove('is-pop');
      void add.offsetWidth;
      add.classList.add('is-pop');
      if (!barra.hidden) {
        barra.classList.remove('is-bump');
        void barra.offsetWidth;
        barra.classList.add('is-bump');
      }
      return;
    }
    const inc = e.target.closest('[data-inc]');
    if (inc) { cambiar(inc.dataset.inc, 1); return; }
    const dec = e.target.closest('[data-dec]');
    if (dec) cambiar(dec.dataset.dec, -1);
  });

  // Panel lateral (pantallas grandes) u hoja inferior (celular)
  function sincronizarPanel() {
    if (grande.matches) {
      if (panel.open && panel.matches(':modal')) panel.close();
      // Abrir sin mover el foco ni el scroll de la página
      if (!panel.open) panel.setAttribute('open', '');
    } else if (panel.open && !panel.matches(':modal')) {
      panel.close();
    }
    render();
  }
  grande.addEventListener('change', sincronizarPanel);

  barra.addEventListener('click', () => {
    panel.showModal();
    titulo.focus();
  });
  $('[data-close]', panel).addEventListener('click', () => panel.close());
  panel.addEventListener('click', (e) => { if (e.target === panel && panel.matches(':modal')) panel.close(); });
  panel.addEventListener('close', () => { if (!grande.matches && !barra.hidden) barra.focus(); });

  $('[data-next]', panel).addEventListener('click', () => irAPaso(2));
  $('[data-back]', panel).addEventListener('click', () => irAPaso(1));
  $('[data-reset]', panel).addEventListener('click', () => {
    carrito.clear();
    form.reset();
    actualizarCampos();
    irAPaso(1);
    render();
    anunciar('Pedido vacío. Puedes empezar uno nuevo.');
  });

  // Campos que dependen de otras respuestas
  const camposDelivery = $('[data-delivery-fields]', form);
  const notaRecojo = $('[data-recojo-note]', form);
  const campoVuelto = $('[data-vuelto]', form);
  function actualizarCampos() {
    const delivery = form.entrega.value === 'delivery';
    camposDelivery.hidden = !delivery;
    notaRecojo.hidden = delivery;
    campoVuelto.hidden = form.pago.value !== 'Efectivo';
    if (!delivery) mostrarError(form.direccion, '');
  }
  form.addEventListener('change', actualizarCampos);
  form.addEventListener('input', (e) => { if (e.target.matches('[aria-invalid]')) mostrarError(e.target, ''); });
  actualizarCampos();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = form.nombre.value.trim();
    const delivery = form.entrega.value === 'delivery';
    const direccion = form.direccion.value.trim();
    let primerError = null;

    if (!nombre) { mostrarError(form.nombre, 'Escribe tu nombre para saber a quién entregar.'); primerError ??= form.nombre; }
    if (delivery && direccion.length < 4) { mostrarError(form.direccion, 'Escribe la calle y el número donde lo llevamos.'); primerError ??= form.direccion; }
    if (primerError) { primerError.focus(); return; }

    const { total } = totales();
    const referencia = form.referencia.value.trim();
    const vuelto = form.vuelto.value.trim().replace(',', '.');
    const nota = form.nota.value.trim();
    const pago = form.pago.value;

    const texto = [
      `Hola, ${CONFIG.nombre}. Quiero hacer un pedido:`,
      '',
      ...[...carrito].map(([id, n]) => { const p = platos.get(id); return `• ${n} × ${p.nombre} — ${soles(p.precio * n)}`; }),
      '',
      `Subtotal: ${soles(total)}${delivery ? ' (+ delivery)' : ''}`,
      delivery ? `Entrega: delivery a ${direccion}${referencia ? ` (ref.: ${referencia})` : ''}` : 'Entrega: recojo en el local',
      `Pago: ${pago}${pago === 'Efectivo' && vuelto ? ` (pago con S/ ${vuelto})` : ''}`,
      `Nombre: ${nombre}`,
      nota ? `Indicaciones: ${nota}` : null,
    ].filter((l) => l !== null).join('\n');

    ultimoMensajeUrl = abrirWhatsApp(texto);
    $('[data-wa-retry]', panel).href = ultimoMensajeUrl;
    irAPaso(3);
  });

  sincronizarPanel();
}

/* ---------- Reservas ---------- */

function iniciarReservas() {
  const form = $('[data-reserva-form]');
  if (!form) return;
  const { maxPersonas, minutosDeAnticipacion, ultimaReservaAntesDeCerrar, diasHaciaAdelante } = CONFIG.reservas;
  const fecha = form.fecha;
  const horaSel = form.hora;
  const pista = $('#r-hora-hint');
  const personas = form.personas;
  personas.max = String(maxPersonas);

  function horariosPara(fechaISO) {
    const ahora = ahoraEnPucallpa();
    const esHoy = fechaISO === ahora.fecha;
    const tramos = tramosDe(diaDeFecha(fechaISO));
    const lista = [];
    for (const [a, c] of tramos) {
      for (let t = Math.ceil(a / 30) * 30; t <= c - ultimaReservaAntesDeCerrar; t += 30) {
        if (esHoy && t < ahora.min + minutosDeAnticipacion) continue;
        lista.push(t);
      }
    }
    return { lista, cerrado: tramos.length === 0, esHoy };
  }

  function renderHoras() {
    const previo = horaSel.value;
    if (!fecha.value) {
      horaSel.innerHTML = '<option value="">Primero elige la fecha</option>';
      horaSel.disabled = true;
      pista.hidden = true;
      return;
    }
    const { lista, cerrado, esHoy } = horariosPara(fecha.value);
    if (!lista.length) {
      horaSel.innerHTML = '<option value="">Sin horarios disponibles</option>';
      horaSel.disabled = true;
      pista.textContent = cerrado ? 'Ese día no atendemos. Elige otra fecha.' : esHoy ? 'Ya no quedan horarios para hoy. Elige otra fecha.' : 'No hay horarios ese día. Elige otra fecha.';
      pista.hidden = false;
      return;
    }
    horaSel.disabled = false;
    pista.hidden = true;
    horaSel.innerHTML = '<option value="">Elige una hora</option>'
      + lista.map((t) => `<option value="${t}">${hora(t)}</option>`).join('');
    if (lista.includes(Number(previo))) horaSel.value = previo;
  }

  const hoy = ahoraEnPucallpa().fecha;
  fecha.min = hoy;
  fecha.max = sumarDias(hoy, diasHaciaAdelante);
  // Fecha inicial: hoy si aún hay horarios; si no, el próximo día que atendemos (el martes se salta).
  let inicial = hoy;
  for (let i = 0; i < 8 && !horariosPara(inicial).lista.length; i++) inicial = sumarDias(hoy, i + 1);
  fecha.value = inicial;
  renderHoras();

  fecha.addEventListener('change', () => { mostrarError(fecha, ''); mostrarError(horaSel, ''); renderHoras(); });
  horaSel.addEventListener('change', () => mostrarError(horaSel, ''));
  form.addEventListener('input', (e) => { if (e.target.matches('[aria-invalid]')) mostrarError(e.target, ''); });

  form.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-personas]');
    if (!btn) return;
    const n = Math.max(1, Math.min(maxPersonas, (Number(personas.value) || 0) + Number(btn.dataset.stepPersonas)));
    personas.value = String(n);
    mostrarError(personas, '');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = form.nombre.value.trim();
    const n = Number(personas.value);
    let primerError = null;

    if (!nombre) { mostrarError(form.nombre, 'Escribe a nombre de quién va la reserva.'); primerError ??= form.nombre; }
    if (!Number.isInteger(n) || n < 1 || n > maxPersonas) {
      mostrarError(personas, `Pueden ser de 1 a ${maxPersonas} personas. Para grupos más grandes, escríbenos directo.`);
      primerError ??= personas;
    }
    if (!fecha.value || fecha.value < fecha.min || fecha.value > fecha.max) {
      mostrarError(fecha, 'Elige una fecha desde hoy y dentro de los próximos dos meses.');
      primerError ??= fecha;
    } else if (!horaSel.value) {
      mostrarError(horaSel, horaSel.disabled ? 'Ese día no hay horarios. Cambia la fecha.' : 'Elige a qué hora llegan.');
      primerError ??= horaSel.disabled ? fecha : horaSel;
    }
    if (primerError) { primerError.focus(); return; }
    $$('[aria-invalid]', form).forEach((el) => mostrarError(el, ''));

    const [y, m, d] = fecha.value.split('-').map(Number);
    const fechaTexto = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
    const ocasion = form.ocasion.value;
    const nota = form.nota.value.trim();

    const texto = [
      `Hola, ${CONFIG.nombre}. Quiero reservar una mesa:`,
      '',
      `• A nombre de: ${nombre}`,
      `• Personas: ${n}`,
      `• Día: ${fechaTexto}`,
      `• Hora: ${hora(Number(horaSel.value))}`,
      ocasion ? `• Ocasión: ${ocasion}` : null,
      nota ? `• Nota: ${nota}` : null,
      '',
      '¿Me confirman, por favor?',
    ].filter((l) => l !== null).join('\n');

    const url = abrirWhatsApp(texto);
    const aviso = $('[data-reserva-ok]');
    aviso.innerHTML = `Se abrió WhatsApp con tu reserva. Envía el mensaje y te confirmamos. <a href="${esc(url)}" target="_blank" rel="noopener">¿No se abrió?</a>`;
    aviso.hidden = false;
  });
}

/* ---------- Datos estructurados para Google ---------- */

function datosEstructurados() {
  const nombresDia = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const porTramo = new Map();
  Object.entries(CONFIG.horario).forEach(([dia, tramos]) => {
    tramos.forEach(([a, c]) => {
      const clave = `${a}-${c}`;
      if (!porTramo.has(clave)) porTramo.set(clave, { '@type': 'OpeningHoursSpecification', dayOfWeek: [], opens: a, closes: c });
      porTramo.get(clave).dayOfWeek.push(nombresDia[dia]);
    });
  });
  const precios = $$('.dish[data-price]').map((li) => Number(li.dataset.price));
  const datos = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: CONFIG.nombre,
    servesCuisine: ['Amazónica', 'Peruana', 'Pollo a la brasa'],
    telephone: `+${CONFIG.whatsapp}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONFIG.direccion,
      addressLocality: 'Pucallpa',
      addressRegion: 'Ucayali',
      addressCountry: 'PE',
    },
    openingHoursSpecification: [...porTramo.values()],
    acceptsReservations: true,
    priceRange: `S/ ${Math.min(...precios)} – S/ ${Math.max(...precios)}`,
    hasMenu: `${location.href.split('#')[0]}#carta`,
  };
  const s = document.createElement('script');
  s.type = 'application/ld+json';
  s.textContent = JSON.stringify(datos);
  document.head.append(s);
}

/* ---------- Inicio ---------- */

aplicarConfig();
renderHorario();
renderEstado();
setInterval(renderEstado, 60 * 1000);
iniciarCabecera();
iniciarReservas();
// Lo que depende de los platos espera a la carta del editor (o se queda con la de index.html).
cargarCarta().finally(() => {
  iniciarCategorias();
  iniciarBuscador();
  iniciarPedido();
  datosEstructurados();
});
