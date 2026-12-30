/* ==========================================================================
   IMPRENTA SANCHEZ — Lógica del sitio público (JavaScript puro)
   --------------------------------------------------------------------------
   Los datos se toman de Supabase en GitHub Pages, de la API local cuando
   corre el servidor, y de js/data.js al abrir index.html con doble clic.
   ========================================================================== */

'use strict';

const App = {
  data: window.SITE_DATA_DEFAULT || {},
  online: false,
  orderStep: 1,
  waMessage: ''
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const REVIEW_QUEUE_KEY = 'imprenta_sanchez_resenas_pendientes';
// Al abrir index.html con doble clic, las reseñas se envían al servidor local si está activo.
const LOCAL_SERVER = 'http://localhost:3000';
const THEME_KEY = 'is_theme';
const LOGO = { light: 'img/emblema_paraclaro.png', dark: 'img/emblema_paraoscuro.png' };

/* Iconos de redes sociales dibujados con SVG (se colorean desde CSS). */
const SOCIAL_ICONS = {
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-2.2 0-4 1.8-4 4v2H7v4h3v6h4v-6h3l1-4h-4V8c0-.6.4-1 1-1Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.2"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3c.4 2.6 2 4.2 4.5 4.5v3a7 7 0 0 1-4.5-1.6v6.6a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.6 2.6 0 1 0 1.7 2.4V3H14Z"/></svg>'
};

/* ------------------------------- Utilidades ------------------------------ */

function waUrl(number, message) {
  let digits = String(number || '').replace(/\D/g, '');
  // Los números de Perú tienen 9 dígitos; wa.me necesita el código de país.
  if (digits.length === 9) digits = '51' + digits;
  return 'https://wa.me/' + digits + (message ? '?text=' + encodeURIComponent(message) : '');
}

function toast(message, kind = '') {
  const root = $('#toastRoot');
  if (!root) return;
  const item = document.createElement('div');
  item.className = 'toast' + (kind ? ' ' + kind : '');
  item.textContent = message;
  root.appendChild(item);
  setTimeout(() => item.remove(), 3600);
}

function formatDate(value) {
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* La dirección se guarda sin ciudad: se completa para la web y el mapa. */
function fullAddress(settings) {
  const address = String((settings || {}).address || '').trim();
  if (!address) return 'Cusco, Perú';
  return /cu[sz]co/i.test(address) ? address : address + ', Cusco';
}

/* ------------------------------- Tema ------------------------------------ */

function initTheme() {
  const button = $('#themeToggle');

  const apply = theme => {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';

    // El logo cambia con el fondo: claro sobre superficies oscuras y viceversa.
    $$('[data-logo]').forEach(image => { image.src = LOGO[theme]; });
    const favicon = $('#siteFavicon');
    if (favicon) favicon.href = LOGO[theme];
    const meta = $('#themeColorMeta');
    if (meta) meta.content = dark ? '#0b1220' : '#0067B1';

    if (button) {
      const label = dark ? 'Activar modo claro' : 'Activar modo oscuro';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
      button.setAttribute('aria-pressed', String(dark));
    }
  };

  apply(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  if (button) {
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* modo incógnito */ }
      apply(next);
      toast(next === 'dark' ? 'Modo oscuro activado.' : 'Modo claro activado.');
    });
  }
}

function initVideo() {
  const video = $('#heroVideo');
  if (!video || typeof video.play !== 'function') return;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  // Optimización: en móvil/ahorro de datos no cargamos el video (evita lag). En desktop s? se reproduce.
  if (smallScreen || saveData) {
    try { video.pause(); } catch (_) {}
    video.removeAttribute('autoplay');
    video.preload = 'none';
    video.querySelectorAll('source').forEach(source => source.remove());
    video.removeAttribute('src');
    video.style.display = 'none';
    return;
  }
  video.style.display = '';
  const source = video.dataset.src || 'video/hero-compressed.mp4';
  if (!video.querySelector('source')) {
    const s = document.createElement('source');
    s.src = source;
    s.type = 'video/mp4';
    video.appendChild(s);
    video.load();
  }
  video.preload = 'metadata';
  const play = () => {
    const playing = video.play();
    if (playing && typeof playing.catch === 'function') playing.catch(() => {
      // Si el navegador bloquea la reproducción automática, se conserva el póster.
    });
  };
  if (video.readyState >= 2) play();
  else video.addEventListener('loadeddata', play, { once: true });
}

/* ----------------------------- Inicialización ---------------------------- */

document.addEventListener('DOMContentLoaded', async () => {
  $('#year').textContent = String(new Date().getFullYear());
  initTheme();
  initNav();
  await loadData();
  renderAll();
  initVideo();
  initOrder();
  initReviews();
  initChat();
  flushPendingReviews();
  initReveal();
});

async function loadData() {
  if (Cloud.enabled) {
    // En GitHub Pages no hay servidor local: los datos vienen de Supabase.
    try {
      const data = await Cloud.publicData();
      if (data && data.settings) {
        App.data = data;
        App.online = true;
        return;
      }
    } catch (_) {
      // Si Supabase no responde, se mantiene la instantánea de js/data.js.
    }
    return;
  }
  try {
    // Con servidor, la API siempre tiene los últimos cambios del panel.
    const response = await fetch('api/site', { cache: 'no-store' });
    const type = response.headers.get('content-type') || '';
    if (response.ok && type.includes('application/json')) {
      const data = await response.json();
      if (data && data.settings) {
        App.data = data;
        App.online = true;
      }
    }
  } catch (_) {
    // Abriendo el archivo desde disco (file://) se usa la instantánea local.
  }
}

function renderAll() {
  applySettings();
  renderSeasonProducts();
  renderServices();
  renderProducts();
  renderGallery();
  renderClients();
  renderReviews();
  renderFaqs();
  fillOrderProducts();
}

/* ---------------------------- Datos del negocio -------------------------- */

function applySettings() {
  const s = App.data.settings || {};

  $$('[data-setting]').forEach(element => {
    const key = element.dataset.setting;
    const value = key === 'address' ? fullAddress(s) : s[key] || '';
    element.textContent = value || (element.dataset.setting === 'brand' ? 'Imprenta Sanchez' : 'Por definir');
  });

  const welcome = 'Hola, quisiera información sobre sus servicios.';
  ['heroWhatsapp', 'contactWhatsapp', 'footerWhatsapp', 'waFloat', 'faqWhatsapp'].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.href = waUrl(s.whatsapp, id === 'heroWhatsapp' ? welcome : '');
  });

  const number = String(s.whatsapp || '');
  ['contactWhatsapp', 'footerWhatsapp'].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = number || 'Consultar por WhatsApp';
  });

  ['contactAddress', 'footerAddress'].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = fullAddress(s);
  });
  ['contactHours', 'footerHours'].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = s.hours || 'Horarios por definir';
  });

  const footerEmail = $('#footerEmail');
  if (footerEmail) footerEmail.textContent = s.email || 'Correo por definir';
  const contactEmail = $('#contactEmail');
  if (contactEmail) {
    if (s.email) {
      contactEmail.textContent = s.email;
      contactEmail.href = 'mailto:' + s.email;
    } else {
      contactEmail.textContent = 'Correo por definir';
      contactEmail.removeAttribute('href');
    }
  }

  const map = $('#mapFrame');
  if (map) {
    map.src = 'https://www.google.com/maps?q=' + encodeURIComponent(fullAddress(s)) + '&output=embed';
  }

  const socials = $('#socialLinks');
  if (socials) {
    socials.innerHTML = ''; // Se reconstruye con los valores actuales del admin.
    [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']].forEach(([key, label]) => {
      const url = String(s[key] || '').trim();
      if (!url) return;
      const link = document.createElement('a');
      link.className = 'social-link';
      link.href = /^https?:\/\//i.test(url) ? url : 'https://' + url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = label;
      link.setAttribute('aria-label', label);
      link.innerHTML = SOCIAL_ICONS[key] || '';
      socials.appendChild(link);
    });
  }

  renderHeroPhotos(s);
}

/* Fotos del inicio (collage). Se administran desde el panel. */
function renderHeroPhotos(s) {
  const photos = [
    ['#heroPhotoMain', s.heroPhoto1, 'img/hero-poster.webp'],
    ['#heroPhotoA', s.heroPhoto2, 'img/volante_servicios.webp'],
    ['#heroPhotoB', s.heroPhoto3, 'img/formato_web.webp']
  ];
  photos.forEach(([selector, value, fallback]) => {
    const img = $(selector);
    if (!img) return;
    const source = String(value || '').trim() || fallback;
    if (img.getAttribute('src') !== source) img.src = source;
    img.onerror = () => { img.onerror = null; img.src = fallback; };
  });
}

/* ------------------------------ Servicios -------------------------------- */

function renderServices() {
  const grid = $('#servicesGrid');
  if (!grid) return;
  grid.innerHTML = '';
  (App.data.services || []).forEach(service => {
    const card = document.createElement('article');
    card.className = 'service-card';

    const media = document.createElement('div');
    media.className = 'service-media';
    if (service.image) {
      const image = document.createElement('img');
      image.src = service.image;
      image.alt = service.title || 'Servicio';
      image.loading = 'lazy';
      image.decoding = 'async';
      media.appendChild(image);
    } else {
      const icon = document.createElement('div');
      icon.className = 'service-media-icon';
      icon.innerHTML = artFor(service.title, service.icon);
      media.appendChild(icon);
    }

    const body = document.createElement('div');
    body.className = 'service-body';

    const badge = document.createElement('span');
    badge.className = 'tile service-tile';
    badge.innerHTML = artFor(service.title, service.icon);

    const title = document.createElement('h3');
    title.textContent = service.title || 'Servicio';

    const text = document.createElement('p');
    text.textContent = service.description || '';

    body.append(title, text);
    card.append(media, badge, body);
    grid.appendChild(card);
  });
}


/* -------------------------------- Galería -------------------------------- */

function renderGallery() {
  const grid = $('#galleryGrid');
  if (!grid) return;
  const items = (App.data.gallery || []).filter(item => item && (item.image || item.title));
  grid.innerHTML = '';
  // Sin fotos, la sección y su enlace no se muestran.
  $('#galeria').hidden = !items.length;
  $$('[data-gallery-link]').forEach(link => { link.hidden = !items.length; });
  items.forEach((item) => {
    const figure = document.createElement('figure');
    figure.className = 'gallery-item';
    const img = document.createElement('img');
    img.src = item.image || 'img/hero-poster.webp';
    img.alt = item.title || 'Trabajo realizado';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onerror = () => { img.onerror = null; img.src = 'img/hero-poster.webp'; };
    const zoom = document.createElement('div');
    zoom.className = 'photo-zoom';
    zoom.appendChild(img);
    figure.appendChild(zoom);

    if (item.title || item.description) {
      const cap = document.createElement('figcaption');
      cap.className = 'gallery-cap';
      if (item.title) {
        const t = document.createElement('strong');
        t.textContent = item.title;
        cap.appendChild(t);
      }
      if (item.description) {
        const d = document.createElement('span');
        d.textContent = item.description;
        cap.appendChild(d);
      }
      figure.appendChild(cap);
    }
    grid.appendChild(figure);
  });
}

/* ------------------------- Empresas (logos) ------------------------------ */

function renderClients() {
  const view = $('#clientsView');
  if (!view) return;
  const clients = (App.data.clients || []).filter(item => item && item.image);
  view.innerHTML = '';
  $('#empresas').hidden = !clients.length;
  if (!clients.length) return;

  const buildRow = copy => {
    const row = document.createElement('ul');
    row.className = 'clients-row';
    if (copy) row.setAttribute('aria-hidden', 'true');
    clients.forEach(client => {
      const item = document.createElement('li');
      item.className = 'client-card';
      const image = document.createElement('img');
      image.src = client.image;
      image.alt = copy ? '' : (client.title || 'Empresa cliente');
      image.decoding = 'async';
      image.onerror = () => {
        const name = document.createElement('strong');
        name.textContent = client.title || '';
        image.replaceWith(name);
      };
      item.appendChild(image);
      row.appendChild(item);
    });
    return row;
  };

  // Con 6 o más logos la fila se desliza sola; con menos queda fija.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slide = clients.length >= 6 && !reduceMotion;
  view.classList.toggle('is-sliding', slide);
  view.appendChild(buildRow(false));
  if (slide) {
    view.style.setProperty('--time', clients.length * 5 + 's');
    view.appendChild(buildRow(true));
  } else if (clients.length < 6) {
    const invite = document.createElement('li');
    invite.className = 'client-card client-invite';
    invite.innerHTML = '<a href="#pedido"><strong>¿Y tu empresa?</strong><span>Solicita tu cotización</span></a>';
    view.firstChild.appendChild(invite);
  }
}

function renderProducts() {
  const track = $('#productsTrack');
  if (!track) return;
  track.innerHTML = '';
  const products = App.data.products || [];

  if (!products.length) {
    const empty = document.createElement('p');
    empty.className = 'form-note';
    empty.textContent = 'Próximamente publicaremos nuestro catálogo.';
    track.appendChild(empty);
    return;
  }

  products.forEach(product => {
    const card = document.createElement('article');
    card.className = 'product-card';

    const figure = document.createElement('div');
    figure.className = 'product-image';
    const image = document.createElement('img');
    image.src = product.image || 'img/producto-tarjetas.svg';
    image.alt = product.name || 'Producto de imprenta';
    image.loading = 'lazy';
    image.onerror = () => { image.onerror = null; image.src = 'img/producto-tarjetas.svg'; };
    const zoom = document.createElement('div');
    zoom.className = 'photo-zoom';
    zoom.appendChild(image);
    figure.appendChild(zoom);

    const body = document.createElement('div');
    body.className = 'product-body';
    if (product.badge) {
      const badge = document.createElement('span');
      badge.className = 'product-badge';
      badge.textContent = product.badge;
      body.appendChild(badge);
    }
    const title = document.createElement('h3');
    title.textContent = product.name || '';
    const badgeArt = document.createElement('span');
    badgeArt.className = 'tile product-tile';
    badgeArt.innerHTML = artFor(product.name);
    figure.appendChild(badgeArt);
    const description = document.createElement('p');
    description.textContent = product.description || '';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'product-btn';
    button.textContent = 'Cotizar';
    button.setAttribute('aria-label', 'Cotizar ' + (product.name || 'este producto'));
    button.addEventListener('click', () => {
      selectProduct(product.name);
      $('#pedido').scrollIntoView({ behavior: 'smooth', block: 'start' });
      goToStep(1);
    });
    body.append(title, description, button);

    card.append(figure, body);
    track.appendChild(card);
  });
}

/* ------------------------------- Reseñas --------------------------------- */

function renderReviews() {
  const track = $('#reviewsTrack');
  if (!track) return;
  track.innerHTML = '';
  const approved = (App.data.reviews || []).filter(review => review.status === 'approved');

  track.hidden = !approved.length;
  if (!approved.length) {
    return;
  }

  approved.forEach(review => {
    const card = document.createElement('article');
    card.className = 'review-card';

    const stars = document.createElement('div');
    stars.className = 'review-stars';
    stars.setAttribute('aria-label', review.rating + ' de 5 estrellas');
    stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

    const text = document.createElement('p');
    text.textContent = '“' + (review.text || '') + '”';

    const author = document.createElement('div');
    author.className = 'review-author';
    const avatar = document.createElement('span');
    avatar.className = 'review-avatar';
    avatar.textContent = (review.name || 'C').charAt(0).toUpperCase();
    const meta = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = review.name || 'Cliente';
    const date = document.createElement('small');
    date.textContent = formatDate(review.date);
    meta.append(name, date);
    author.append(avatar, meta);

    card.append(stars, text, author);
    track.appendChild(card);
  });
}

/* ------------------------ Productos de temporada ------------------------- */

function renderSeasonProducts() {
  const grid = $('#seasonGrid');
  if (!grid) return;

  const explicit = (App.data.seasonalProducts || []).filter(item => item && item.name);
  const fromProducts = (App.data.products || [])
    .filter(item => item && item.name && item.seasonal)
    .map(item => ({
      id: item.id,
      name: item.name,
      description: item.description || '',
      image: item.image || '',
      badge: item.seasonalLabel || item.badge || 'Temporada'
    }));
  const source = fromProducts.length ? fromProducts : explicit;
  // Evitar duplicados si vienen de ambas fuentes.
  const seen = new Set();
  const items = source.filter(item => {
    const key = String(item.id || item.name).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  grid.innerHTML = '';
  $('#temporada').hidden = !items.length;
  if (!items.length) return;

  items.forEach(item => {
    const card = document.createElement('article');
    card.className = 'season-card';

    const media = document.createElement('div');
    media.className = 'season-media';
    if (item.image) {
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.name || 'Producto de temporada';
      image.loading = 'lazy';
      image.decoding = 'async';
      media.appendChild(image);
    } else {
      const icon = document.createElement('div');
      icon.className = 'season-icon';
      icon.innerHTML = artFor(item.name);
      media.appendChild(icon);
    }

    const tag = document.createElement('span');
    tag.className = 'season-tag';
    tag.textContent = item.badge || 'Temporada';
    media.appendChild(tag);

    const body = document.createElement('div');
    body.className = 'season-body';

    const title = document.createElement('h3');
    title.textContent = item.name;

    const description = document.createElement('p');
    description.textContent = item.description || 'Consulta por disponibilidad y personalización.';

    const action = document.createElement('a');
    action.className = 'btn btn-ghost season-cta';
    action.href = waUrl((App.data.settings || {}).whatsapp, 'Hola, quisiera consultar por el producto de temporada: ' + (item.name || '') + '.');
    action.target = '_blank';
    action.rel = 'noopener noreferrer';
    action.textContent = 'Consultar por WhatsApp';

    body.append(title, description, action);
    card.append(media, body);
    grid.appendChild(card);
  });
}

/* -------------------------- Preguntas frecuentes ------------------------- */

function renderFaqs() {
  const list = $('#faqList');
  const section = $('#preguntas');
  if (!list) return;

  const faqs = (App.data.faqs || [])
    .filter(faq => faq && faq.question && faq.answer);

  list.innerHTML = '';
  if (!faqs.length) {
    if (section) section.hidden = true;
    const oldData = document.getElementById('faqStructuredData');
    if (oldData) oldData.remove();
    return;
  }
  if (section) section.hidden = false;

  faqs.forEach((faq, index) => {
    const item = document.createElement('details');
    item.className = 'faq-item';
    // La primera queda abierta para mostrar de inmediato cómo funciona.
    if (index === 0) item.open = true;

    const summary = document.createElement('summary');
    summary.className = 'faq-question';
    const question = document.createElement('span');
    question.textContent = faq.question;
    const icon = document.createElement('span');
    icon.className = 'faq-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '+';
    summary.append(question, icon);

    const answer = document.createElement('div');
    answer.className = 'faq-answer';
    const paragraph = document.createElement('p');
    // Respuestas guardadas antes de que la sección cambiara de nombre.
    paragraph.textContent = faq.answer.replace('«Arma tu pedido»', '«Solicita tu cotización»');
    answer.appendChild(paragraph);

    item.append(summary, answer);
    list.appendChild(item);
  });

  renderFaqStructuredData(faqs);
}

function renderFaqStructuredData(faqs) {
  const previous = document.getElementById('faqStructuredData');
  if (previous) previous.remove();
  if (!faqs.length) return;

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = 'faqStructuredData';
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer }
    }))
  }).replace(/</g, '\\u003c');
  document.head.appendChild(script);
}

/* --------------------------- Configurador pedido ------------------------- */

function fillOrderProducts() {
  const select = $('#orderProduct');
  if (!select) return;
  const previous = select.value;
  select.innerHTML = '<option value="">Selecciona una opción</option>';
  (App.data.products || []).forEach(product => {
    const option = document.createElement('option');
    option.value = product.name;
    option.textContent = product.name;
    select.appendChild(option);
  });
  if (previous) select.value = previous;
}

function selectProduct(name) {
  const select = $('#orderProduct');
  if (!select || !name) return;
  const option = Array.from(select.options).find(item => item.value === name);
  if (option) select.value = name;
}

function showOrderError(message) {
  const error = $('#orderError');
  error.textContent = message;
  error.hidden = false;
}

function clearOrderError() {
  const error = $('#orderError');
  error.hidden = true;
  error.textContent = '';
}

function validateStep(step) {
  clearOrderError();
  const value = id => ($(id) || {}).value || '';
  if (step === 1 && !value('#orderProduct')) {
    showOrderError('Elige el producto para continuar.'); return false;
  }
  if (step === 2 && Number(value('#orderQty')) < 1) {
    showOrderError('Ingresa una cantidad válida.'); return false;
  }
  if (step === 4 && value('#orderName').trim().length < 2) {
    showOrderError('Escribe tu nombre.'); return false;
  }
  return true;
}

function goToStep(step) {
  App.orderStep = step;
  clearOrderError();
  $$('.order-step').forEach(section => { section.hidden = Number(section.dataset.step) !== step; });
  $('#stepCurrent').textContent = String(step);
  $('#progressBar').style.width = (step * 25) + '%';
  $('#stepPrev').hidden = step === 1;
  $('#stepNext').hidden = step === 4;
  $('#stepSubmit').hidden = step !== 4;
  $$('[data-step-dot]').forEach(dot => {
    const number = Number(dot.dataset.stepDot);
    dot.classList.toggle('active', number === step);
    dot.classList.toggle('done', number < step);
  });
  if (step === 4) renderOrderSummary();
}

function orderValues() {
  const value = id => String(($(id) || {}).value || '').trim();
  return {
    product: value('#orderProduct'),
    quantity: value('#orderQty'),
    comments: value('#orderComments'),
    name: value('#orderName'),
    phone: value('#orderPhone'),
    email: value('#orderEmail')
  };
}

function renderOrderSummary() {
  const values = orderValues();
  const rows = [
    ['Producto', values.product],
    ['Cantidad', values.quantity],
    ['Comentarios', values.comments || 'Sin comentarios'],
    ['Contacto', values.name + (values.phone ? ' · ' + values.phone : '') + (values.email ? ' · ' + values.email : '')]
  ];
  const box = $('#orderSummary');
  box.innerHTML = '<h3>Resumen de tu solicitud</h3>';
  const list = document.createElement('dl');
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value || '—';
    list.append(dt, dd);
  });
  box.appendChild(list);
}

function buildOrderMessage() {
  const v = orderValues();
  return [
    '¡Hola! 👋 Quiero solicitar una cotización de impresión.',
    '',
    '🖨️ Producto: ' + v.product,
    '🔢 Cantidad: ' + v.quantity,
    '💬 Comentarios: ' + (v.comments || 'Sin comentarios'),
    '',
    '👤 Nombre: ' + v.name,
    '📱 Celular: ' + (v.phone || 'No indicado'),
    '✉️ Correo: ' + (v.email || 'No indicado')
  ].join('\n');
}

function resetOrder() {
  const form = $('#orderForm');
  if (form) form.reset();
  App.orderStep = 1;
  App.waMessage = '';
  const success = $('#orderSuccess');
  if (success) success.hidden = true;
  const actions = $('#orderActions');
  if (actions) actions.hidden = false;
  clearOrderError();
  goToStep(1);
}

function initOrder() {
  $('#stepNext').addEventListener('click', () => {
    if (validateStep(App.orderStep)) goToStep(App.orderStep + 1);
  });
  $('#stepPrev').addEventListener('click', () => goToStep(App.orderStep - 1));

  ['#orderProduct', '#orderQty', '#orderComments', '#orderName', '#orderPhone', '#orderEmail'].forEach(id => {
    $(id).addEventListener('input', () => {
      if (App.orderStep === 4) renderOrderSummary();
    });
  });

  $('#newOrderBtn').addEventListener('click', () => {
    resetOrder();
    $('#orderForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Listo para otra solicitud.', 'success');
  });

  $('#orderForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!validateStep(4)) return;
    App.waMessage = buildOrderMessage();
    const link = waUrl((App.data.settings || {}).whatsapp, App.waMessage);
    $('#orderSuccess').hidden = false;
    $('#orderActions').hidden = true;
    $$('.order-step').forEach(section => { section.hidden = true; });
    $('#orderSuccess').scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.open(link, '_blank', 'noopener');
    toast('Mensaje listo. Revisa la ventana de WhatsApp.', 'success');
  });

  goToStep(1);
}

/* --------------------------- Reseñas de clientes ------------------------- */

function initReviews() {
  let rating = 5;
  const stars = $$('#reviewStars .star');
  const paintStars = () => stars.forEach(star => star.classList.toggle('active', Number(star.dataset.value) <= rating));
  paintStars();
  stars.forEach(star => star.addEventListener('click', () => {
    rating = Number(star.dataset.value);
    $('#reviewRating').value = String(rating);
    paintStars();
  }));

  $('#reviewForm').addEventListener('submit', async event => {
    event.preventDefault();
    const status = $('#reviewStatus');
    const name = $('#reviewName').value.trim();
    const text = $('#reviewText').value.trim();

    if (name.length < 2 || text.length < 8) {
      status.textContent = 'Escribe tu nombre y un comentario de al menos 8 caracteres.';
      status.classList.remove('ok');
      return;
    }

    const review = {
      id: 'rev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name, text, rating, status: 'pending', date: new Date().toISOString()
    };

    status.textContent = 'Enviando reseña...';
    try {
      await postReview(review);
      status.textContent = '¡Gracias! Tu reseña quedó pendiente de aprobación.';
      status.classList.add('ok');
      toast('Reseña enviada. Gracias por compartir.', 'success');
    } catch (_) {
      const queue = JSON.parse(localStorage.getItem(REVIEW_QUEUE_KEY) || '[]');
      queue.push(review);
      localStorage.setItem(REVIEW_QUEUE_KEY, JSON.stringify(queue));
      status.textContent = Cloud.enabled
        ? 'Gracias. Tu reseña se enviará en cuanto vuelva la conexión.'
        : 'Gracias. Tu reseña se enviará en cuanto el sitio se abra con el servidor activo.';
      status.classList.add('ok');
      toast(Cloud.enabled ? 'Reseña guardada; se enviará al reconectar.' : 'Reseña guardada localmente.', 'success');
    }
    $('#reviewForm').reset();
    rating = 5;
    $('#reviewRating').value = '5';
    paintStars();
  });
}

async function postReview(review) {
  if (Cloud.enabled) return Cloud.insertReview(review);
  const endpoint = location.protocol === 'file:' ? LOCAL_SERVER + '/api/reviews' : 'api/reviews';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review)
  });
  if (!response.ok) throw new Error('No se pudo enviar');
}

async function flushPendingReviews() {
  let queue = [];
  try { queue = JSON.parse(localStorage.getItem(REVIEW_QUEUE_KEY) || '[]'); } catch (_) { queue = []; }
  if (!queue.length) return;
  const pending = [];
  for (const review of queue) {
    try { await postReview(review); } catch (_) { pending.push(review); }
  }
  localStorage.setItem(REVIEW_QUEUE_KEY, JSON.stringify(pending));
  if (queue.length !== pending.length) renderReviews();
}

// Si el servidor se inicia después, la cola se envía al volver a la pestaña.
window.addEventListener('focus', flushPendingReviews);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) flushPendingReviews();
});

/* -------------------------------- Chatbot -------------------------------- */

function initChat() {
  const panel = $('#chatPanel');
  const toggle = $('#chatToggle');
  const settings = App.data.settings || {};

  const open = () => {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    $('#chatInput').focus();
  };
  const close = () => {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  };

  toggle.addEventListener('click', () => panel.hidden ? open() : close());
  $('#chatClose').addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) close(); });

  addBotMessage('¡Hola! 👋 Soy Printy, tu asistente en ' + (settings.brand || 'la imprenta') +
    '. Puedo ayudarte con servicios, horarios, ubicación, envíos y pedidos. ¿Qué necesitas?');

  const quick = $('#chatQuick');
  const quickPrev = $('#chatQuickPrev');
  const quickNext = $('#chatQuickNext');

  const updateQuickNav = () => {
    const max = quick.scrollWidth - quick.clientWidth;
    quickPrev.hidden = quick.scrollLeft <= 4;
    quickNext.hidden = max <= 4 || quick.scrollLeft >= max - 4;
  };
  quickPrev.addEventListener('click', () => quick.scrollBy({ left: -160, behavior: 'smooth' }));
  quickNext.addEventListener('click', () => quick.scrollBy({ left: 160, behavior: 'smooth' }));
  quick.addEventListener('scroll', updateQuickNav, { passive: true });
  window.addEventListener('resize', updateQuickNav);

  // Arrastre con el mouse (y con el dedo) sobre los botones rápidos.
  let quickDrag = null;
  let suppressQuickClick = false;
  quick.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppressQuickClick = false;
    quickDrag = { id: event.pointerId, x: event.clientX, left: quick.scrollLeft, moved: false };
    quick.style.scrollBehavior = 'auto';
  });
  quick.addEventListener('pointermove', event => {
    if (!quickDrag || event.pointerId !== quickDrag.id) return;
    const dx = event.clientX - quickDrag.x;
    if (Math.abs(dx) > 5) quickDrag.moved = true;
    if (!quickDrag.moved) return;
    // Capturamos el puntero solo cuando ya es un arrastre. Si lo hacíamos al
    // presionar, el navegador enviaba el clic al contenedor y no al botón.
    if (!quick.hasPointerCapture || !quick.hasPointerCapture(event.pointerId)) {
      try { quick.setPointerCapture(event.pointerId); } catch (_) { /* navegador sin captura */ }
    }
    quick.scrollLeft = quickDrag.left - dx;
    suppressQuickClick = true;
    event.preventDefault();
  });
  const endQuickDrag = event => {
    if (!quickDrag || (event && event.pointerId !== quickDrag.id)) return;
    const moved = quickDrag.moved;
    try { quick.releasePointerCapture(quickDrag.id); } catch (_) { /* navegador sin captura */ }
    quickDrag = null;
    quick.style.scrollBehavior = '';
    if (moved) setTimeout(() => { suppressQuickClick = false; }, 120);
  };
  quick.addEventListener('pointerup', endQuickDrag);
  quick.addEventListener('pointercancel', endQuickDrag);

  ['Servicios', 'Horarios', 'Ubicación', 'Envíos', 'Cotización', 'Cómo pedir'].forEach(label => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = label;
    chip.addEventListener('click', () => {
      if (suppressQuickClick) { suppressQuickClick = false; return; }
      sendChatMessage(label);
    });
    quick.appendChild(chip);
  });
  updateQuickNav();
  requestAnimationFrame(updateQuickNav);

  $('#chatForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendChatMessage(text);
  });
}

function sendChatMessage(text) {
  addChatMessage(text, 'user');
  const typing = document.createElement('div');
  typing.className = 'chat-typing';
  typing.innerHTML = '<i></i><i></i><i></i>';
  $('#chatMessages').appendChild(typing);
  scrollChat();

  // Pequeña pausa para que la respuesta se sienta natural (no brusca).
  setTimeout(() => {
    typing.remove();
    const answer = botAnswer(text);
    addChatMessage(answer.text, 'bot', answer.link);
  }, 480);
}

function addChatMessage(text, who, link) {
  const bubble = document.createElement('div');
  bubble.className = 'chat-msg ' + who;
  bubble.textContent = text;
  if (link) {
    const anchor = document.createElement('a');
    anchor.textContent = '\n' + link.label;
    anchor.href = link.href;
    if (link.external) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    if (link.close) {
      anchor.addEventListener('click', () => { $('#chatPanel').hidden = true; $('#chatToggle').setAttribute('aria-expanded', 'false'); });
    }
    bubble.appendChild(anchor);
  }
  $('#chatMessages').appendChild(bubble);
  scrollChat();
}

function addBotMessage(text, link) {
  addChatMessage(text, 'bot', link);
}

function scrollChat() {
  const container = $('#chatMessages');
  container.scrollTop = container.scrollHeight;
}

function botAnswer(rawText) {
  const text = rawText.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const s = App.data.settings || {};
  const number = String(s.whatsapp || '');
  const wa = { label: '→ Abrir WhatsApp', href: waUrl(number, 'Hola, tengo una consulta.'), external: true };
  const orderLink = { label: '→ Solicitar cotización', href: '#pedido', close: true };

  if (/como te llamas|quien eres|tu nombre/.test(text)) {
    return { text: 'Soy Printy, el asistente virtual de ' + (s.brand || 'Imprenta Sanchez') + '. Estoy aquí para ayudarte con tus consultas de impresión. 😊' };
  }
  if (/tarda|demora|cuanto tiempo|plazo|cuando (esta|entrega)/.test(text)) {
    const plain = value => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const faq = (App.data.faqs || []).find(item => /tarda|demora|plazo/.test(plain(item.question)));
    return { text: faq ? faq.answer : 'El plazo depende del producto, la cantidad y los acabados. Escríbenos y te lo confirmamos.', link: wa };
  }
  if (/\benvios?\b|\benvian\b|delivery|a domicilio|provincia/.test(text)) {
    return { text: 'Sí, hacemos envíos a todo Cusco y provincias. 🚚 Escríbenos con tu ubicación y lo que necesitas, y lo coordinamos contigo.', link: wa };
  }
  if (/cotiza|precio|cuanto|costo|presupuesto|valor|tarifa/.test(text)) {
    return {
      text: 'Cada trabajo se cotiza según el producto, la cantidad, las medidas, el material y el acabado. Escríbenos y te cotizamos sin compromiso.',
      link: orderLink
    };
  }
  if (/\b(horarios?|horas?|atienden|abiertos?|abren|cierran)\b|dias? de atencion/.test(text)) {
    return { text: 'Nuestros horarios son:\n' + (s.hours || 'Consúltanos por WhatsApp para conocer los horarios.'), link: wa };
  }
  if (/ubicacion|direccion|donde|\blocal\b|llegar|mapa|domicilio/.test(text)) {
    return { text: 'Estamos en:\n' + fullAddress(s), link: { label: '→ Ver en el mapa', href: '#ubicacion', close: true } };
  }
  if (/pedido|como pedir|\barma|hacer|solicitar|pedir|comprar/.test(text)) {
    return {
      text: 'Es sencillo: elige el producto, indica la cantidad, añade tus comentarios y deja tus datos. Se abrirá WhatsApp con el mensaje listo y ahí definimos medidas, material y acabado, sin compromiso.',
      link: orderLink
    };
  }
  if (/correo|email/.test(text)) {
    return s.email
      ? { text: 'Puedes escribirnos a ' + s.email }
      : { text: 'Todavía no tenemos un correo registrado. Escríbenos por WhatsApp y te atendemos.', link: wa };
  }
  if (/whatsapp|celular|telefono|contacto/.test(text)) {
    return { text: 'Nuestro WhatsApp es ' + (number || 'el que aparece en la web') + '.', link: wa };
  }
  if (/servicio|que hacen|ofrecen|imprimen|producto|catalogo/.test(text)) {
    const names = (App.data.services || []).slice(0, 6).map(item => '• ' + item.title).join('\n');
    return {
      text: 'Trabajamos con:\n' + (names || 'impresión offset y digital') +
        '\n\nTambién puedes ver el catálogo completo en la sección Productos.'
    };
  }
  if (/gracias|genial|perfecto/.test(text)) {
    return { text: '¡Con gusto! Si tienes otra duda, aquí estoy. 😊' };
  }
  if (/hola|buenas|buen dia|hello|hey/.test(text)) {
    return { text: '¡Hola! Encantados de ayudarte. Puedo contarte sobre nuestros servicios, horarios, ubicación o cómo hacer un pedido.' };
  }
  return {
    text: 'No estoy seguro de cómo responder eso. Te invito a escribirnos directamente por WhatsApp y te atenderemos personalmente.',
    link: wa
  };
}

/* --------------------------- Aparición suave ----------------------------- */

/* Los bloques entran con suavidad al llegar a ellos. Sin JavaScript, el
   contenido se ve desde el principio. */
function initReveal() {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-in');
    observer.unobserve(entry.target);
  }), { rootMargin: '0px 0px -6% 0px' });
  $$('.section-head, .service-card, .product-card, .season-card, .process-list li, .order-aside, .order-form, .about-copy, .values > div, .gallery-item, .clients-view, .review-card, .review-form-wrap, .faq-item, .contact-list li, .map-frame').forEach(element => {
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    const position = Array.prototype.indexOf.call(element.parentElement.children, element);
    element.style.setProperty('--delay', (position % 4) * 70 + 'ms');
    element.classList.add('reveal');
    observer.observe(element);
  });
}

/* ------------------------------- Navegación ------------------------------ */

function initNav() {
  const toggle = $('#navToggle');
  const nav = $('#mainNav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  $$('#mainNav a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }));
  window.addEventListener('scroll', () => {
    $('#siteHeader').classList.toggle('is-scrolled', window.scrollY > 12);
    $('#chatToggle').parentElement.classList.toggle('is-compact', window.scrollY > 240);
  }, { passive: true });
}
