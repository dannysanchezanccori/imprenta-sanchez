/* ==========================================================================
   IMPRENTA SANCHEZ — Lógica del panel de administración
   --------------------------------------------------------------------------
   Funciona con el servidor local (INICIAR.bat) o, al publicar en GitHub Pages,
   con Supabase configurado en js/cloud-config.js. En ambos casos la web pública
   muestra los mismos datos y el acceso sigue protegido.
   ========================================================================== */

'use strict';

const Admin = {
  token: sessionStorage.getItem('is_admin_token') || '',
  email: sessionStorage.getItem('is_admin_email') || '',
  data: null,
  baseline: null,
  filter: 'pending',
  saving: false,
  online: false
};

const ADMIN_THEME_KEY = 'is_admin_theme';
const ADMIN_LOGO = { light: '../img/emblema_paraclaro.png', dark: '../img/emblema_paraoscuro.png' };

let editorReturnFocus = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const PAGE_TEXT = {
  resumen: ['Resumen', 'Una vista rápida de tu imprenta'],
  negocio: ['Datos del negocio', 'La información se refleja en toda la web'],
  servicios: ['Servicios', 'Gestiona lo que ofrece tu imprenta'],
  productos: ['Productos', 'Administra el catálogo público'],
  galeria: ['Galería', 'Publica fotos de tus trabajos realizados'],
  empresas: ['Empresas', 'Muestra los logos de las empresas con las que trabajaste'],
  faqs: ['Preguntas frecuentes', 'Edita las dudas que se muestran en la web'],
  resenas: ['Reseñas', 'Aprueba o rechaza los comentarios recibidos'],
  seguridad: ['Seguridad', 'Protege el acceso a tu panel']
};

/* ------------------------------- Utilidades ------------------------------ */

function toast(message, kind = '') {
  const root = $('#adminToast');
  const item = document.createElement('div');
  item.className = 'toast' + (kind ? ' ' + kind : '');
  item.textContent = message;
  root.appendChild(item);
  setTimeout(() => item.remove(), 3500);
}

function formatDate(value) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? '' : date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (Admin.token) headers.Authorization = 'Bearer ' + Admin.token;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401) {
    logout('Tu sesión ha expirado. Vuelve a iniciar sesión.');
    throw new Error('Sesión expirada');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la acción.');
  return result;
}

// El aviso de desconexión solo debe aparecer si el backend realmente no responde.
async function checkServer() {
  if (Cloud.enabled) return Cloud.ping();
  try {
    const response = await fetch('/api/ping', { cache: 'no-store' });
    return response.ok;
  } catch (_) {
    return false;
  }
}

// En la nube el usuario es un correo de Supabase Auth, no "admin".
function initLoginMode() {
  if (!Cloud.enabled) return;
  const label = document.querySelector('label[for="loginUser"]');
  if (label) label.textContent = 'Correo electrónico';
  const user = $('#loginUser');
  user.type = 'email';
  user.placeholder = 'tu@correo.com';
  user.autocomplete = 'username';
  const hint = $('#loginView .login-hint');
  if (hint) hint.textContent = 'Acceso con el usuario creado en Supabase Auth. Puedes cambiar la contraseña en Seguridad.';
}

/* ------------------------------- Tema ------------------------------------ */

function initAdminTheme() {
  const button = $('#adminThemeToggle');
  let stored = 'light';
  try { stored = localStorage.getItem(ADMIN_THEME_KEY) || 'light'; } catch (_) { /* modo incógnito */ }

  const apply = theme => {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';

    $$('[data-admin-logo]').forEach(image => { image.src = ADMIN_LOGO[theme]; });
    const favicon = $('#adminFavicon');
    if (favicon) favicon.href = ADMIN_LOGO[theme];
    const meta = $('#adminThemeColor');
    if (meta) meta.content = dark ? '#0b1220' : '#0067B1';

    if (button) {
      const label = dark ? 'Activar modo claro' : 'Activar modo oscuro';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
      button.setAttribute('aria-pressed', String(dark));
      button.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z"/></svg>';
    }
  };

  apply(stored === 'dark' ? 'dark' : 'light');

  if (button) {
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(ADMIN_THEME_KEY, next); } catch (_) { /* modo incógnito */ }
      apply(next);
      toast(next === 'dark' ? 'Modo oscuro activado.' : 'Modo claro activado.', 'success');
    });
  }
}

/* ---------------------------- Inicialización ----------------------------- */

document.addEventListener('DOMContentLoaded', async () => {
  initAdminTheme();
  initLoginMode();
  bindEvents();

  // El contador de reseñas se actualiza aunque el panel permanezca abierto.
  setInterval(refreshPendingReviews, 15000);

  const online = await checkServer();
  Admin.online = online;
  $('#offlineBanner').hidden = online;

  if (!Admin.token) {
    showLogin();
    return;
  }
  const loaded = await loadAdmin();
  if (loaded) showDashboard();
  else showLogin();
});

function bindEvents() {
  $('#loginForm').addEventListener('submit', login);
  $('#logoutBtn').addEventListener('click', () => logout('Sesión cerrada correctamente.'));

  const sidebar = $('#sidebar');
  const backdrop = $('#sidebarBackdrop');
  const toggle = $('#sideToggle');
  const setSidebar = open => {
    sidebar.classList.toggle('is-open', open);
    backdrop.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  };
  toggle.addEventListener('click', () => setSidebar(!sidebar.classList.contains('is-open')));
  $('#sidebarClose').addEventListener('click', () => setSidebar(false));
  backdrop.addEventListener('click', () => setSidebar(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sidebar.classList.contains('is-open')) setSidebar(false);
  });
  window.addEventListener('resize', () => { if (window.innerWidth > 860) setSidebar(false); });

  $$('.side-link[data-tab]').forEach(button => button.addEventListener('click', () => {
    selectTab(button.dataset.tab);
    setSidebar(false);
  }));
  $$('[data-go]').forEach(button => button.addEventListener('click', () => {
    selectTab(button.dataset.go);
    if (button.dataset.new === 'product') openEditor('product');
    if (button.dataset.new === 'service') openEditor('service');
    if (button.dataset.new === 'faq') openEditor('faq');
    if (button.dataset.new === 'seasonal') openEditor('seasonal');
  }));

  $('#serviceAddBtn').addEventListener('click', () => openEditor('service'));
  $('#productAddBtn').addEventListener('click', () => openEditor('product'));
  const gAdd = $('#galleryAddBtn'); if (gAdd) gAdd.addEventListener('click', () => openEditor('gallery'));
  $('#clientAddBtn').addEventListener('click', () => openEditor('client'));
  $('#clientForm').addEventListener('submit', saveClient);
  $('#clientCancel').addEventListener('click', closeEditor);
  $('#clientList').addEventListener('click', handleClientAction);
  $('#clientFile').addEventListener('change', () => {
    const file = $('#clientFile').files[0];
    if (file) showClientPreview(URL.createObjectURL(file));
  });
  $('#faqAddBtn').addEventListener('click', () => openEditor('faq'));
  $('#editorClose').addEventListener('click', closeEditor);
  $('#editorBackdrop').addEventListener('click', closeEditor);
  $('#serviceIcon').addEventListener('change', updateServiceIconPreview);
  $('#serviceTitle').addEventListener('input', updateServiceIconPreview);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('#editorDrawer').classList.contains('is-open')) closeEditor();
  });

  $('#businessForm').addEventListener('submit', saveBusiness);
  HERO_PHOTOS.forEach(photo => {
    const input = $('#' + photo.file);
    if (!input) return;
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      const img = $('#' + photo.preview);
      if (file && img) img.src = URL.createObjectURL(file);
    });
  });
  $('#serviceForm').addEventListener('submit', saveService);
  $('#serviceCancel').addEventListener('click', closeEditor);
  $('#productForm').addEventListener('submit', saveProduct);
  $('#productCancel').addEventListener('click', closeEditor);
  $('#faqForm').addEventListener('submit', saveFaq);
  const gForm = $('#galleryForm'); if (gForm) gForm.addEventListener('submit', saveGallery);
  const gCancel = $('#galleryCancel'); if (gCancel) gCancel.addEventListener('click', closeEditor);
  $('#faqCancel').addEventListener('click', closeEditor);

  $('#passwordForm').addEventListener('submit', changePassword);

  $('#serviceList').addEventListener('click', handleServiceAction);
  $('#productList').addEventListener('click', handleProductAction);
  $('#productList').addEventListener('change', (event) => { handleProductAction(event); handleProductSeasonLabel(event); });
  $('#productList').addEventListener('focusout', (event) => {
    const input = event.target.closest('input[data-action="seasonal-label"]');
    if (input) handleProductSeasonLabel(event);
  });
  $('#faqList').addEventListener('click', handleFaqAction);
  const gList = $('#galleryList'); if (gList) gList.addEventListener('click', handleGalleryAction);
  $('#reviewList').addEventListener('click', handleReviewAction);
  $('#reviewFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    Admin.filter = button.dataset.filter;
    renderReviews();
  });
}

/* --------------------------- Editor lateral ----------------------------- */

function openEditor(kind, item = null) {
  const isProduct = kind === 'product';
  const isFaq = kind === 'faq';
  const isGallery = kind === 'gallery';
  const isClient = kind === 'client';
  const isService = !isProduct && !isFaq && !isGallery && !isClient;
  const drawer = $('#editorDrawer');
  const backdrop = $('#editorBackdrop');

  $('#productForm').hidden = !isProduct;
  $('#serviceForm').hidden = !isService;
  $('#faqForm').hidden = !isFaq;
  $('#clientForm').hidden = !isClient;
  const gForm = $('#galleryForm'); if (gForm) gForm.hidden = !isGallery;
  $('#editorKicker').textContent = isProduct ? 'Productos' : isFaq ? 'Preguntas frecuentes' : isGallery ? 'Galería' : isClient ? 'Empresas' : 'Servicios';
  const noun = isProduct ? 'producto' : isFaq ? 'pregunta frecuente' : isGallery ? 'foto' : isClient ? 'empresa' : 'servicio';
  const prefix = item ? 'Editar ' : (isFaq || isGallery || isClient ? 'Nueva ' : 'Nuevo ');
  $('#editorTitle').textContent = prefix + noun;

  if (isProduct) {
    if (item) fillProductForm(item);
    else resetProductForm();
  } else if (isFaq) {
    if (item) fillFaqForm(item);
    else resetFaqForm();
  } else if (isGallery) {
    if (item) fillGalleryForm(item);
    else resetGalleryForm();
  } else if (isClient) {
    fillClientForm(item);
  } else {
    if (item) fillServiceForm(item);
    else resetServiceForm();
  }

  backdrop.classList.add('is-open');
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  drawer.inert = false;
  requestAnimationFrame(() => {
    const first = drawer.querySelector('input:not([type="hidden"]):not([hidden]), select:not([hidden]), textarea:not([hidden])');
    if (first) first.focus({ preventScroll: true });
  });
}
function closeEditor() {
  const drawer = $('#editorDrawer');
  if (!drawer.classList.contains('is-open')) return;

  drawer.classList.remove('is-open');
  $('#editorBackdrop').classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.setAttribute('inert', '');
  const gf = $('#galleryForm'); if (gf) gf.hidden = true;
  $('#adminShell').removeAttribute('inert');
  document.body.classList.remove('drawer-open');

  const target = editorReturnFocus;
  editorReturnFocus = null;
  if (target && typeof target.focus === 'function') {
    setTimeout(() => target.focus(), 60);
  }
}

function updateServiceIconPreview() {
  const preview = $('#serviceIconPreview');
  if (!preview) return;
  preview.innerHTML = artFor($('#serviceTitle').value, $('#serviceIcon').value);
}

/* ------------------------------- Sesión ---------------------------------- */

async function login(event) {
  event.preventDefault();
  const error = $('#loginError');
  error.hidden = true;
  const button = $('#loginForm button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Verificando...';

  try {
    const password = $('#loginPass').value;
    if (Cloud.enabled) {
      const email = $('#loginUser').value.trim();
      if (!email || !password) throw new Error('Escribe tu correo y contraseña.');
      const session = await Cloud.signIn(email, password);
      if (!await Cloud.isAdmin()) {
        logout();
        throw new Error('Esta cuenta no tiene permiso para administrar la web.');
      }
      Admin.token = session.access_token;
      Admin.email = (session.user && session.user.email) || email;
      sessionStorage.setItem('is_admin_token', Admin.token);
      sessionStorage.setItem('is_admin_email', Admin.email);
    } else {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: $('#loginUser').value.trim(),
          password
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error || 'No se pudo iniciar sesión.');
      Admin.token = result.token;
      sessionStorage.setItem('is_admin_token', result.token);
    }
    $('#loginForm').reset();
    const loaded = await loadAdmin();
    if (!loaded) throw new Error('No se pudo cargar la información del panel.');
    $('#offlineBanner').hidden = true;
    showDashboard();
    await playLoginCurtain();
  } catch (err) {
    error.textContent = err.message;
    error.hidden = false;
    if (!Cloud.enabled && err instanceof TypeError) $('#offlineBanner').hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = 'Entrar al panel';
  }
}

const LOGIN_PHRASES = [
  name => 'Bienvenido, ' + name,
  name => '¡Hola de nuevo, ' + name + '!',
  name => '¿Qué tenemos de nuevo, ' + name + '?',
  name => '¡Qué gusto verte, ' + name + '!',
  name => '¿Qué vamos a crear hoy, ' + name + '?',
  name => 'Bienvenido de vuelta, ' + name
];

const LOGIN_SUBTEXTS = [
  'Preparando tu panel...',
  'Cargando tus datos...',
  'Todo listo para trabajar...',
  'Un momento, estamos abriendo tu espacio...'
];

function welcomeUserName() {
  const raw = String((Admin.data && Admin.data.admin && Admin.data.admin.username) || Admin.email || 'administrador').trim();
  const name = raw.includes('@') ? raw.split('@')[0] : raw;
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Administrador';
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

async function playLoginCurtain() {
  const curtain = $('#loginCurtain');
  if (!curtain) return;
  const name = welcomeUserName();
  const title = $('#loginCurtainTitle');
  const text = $('#loginCurtainText');
  if (title) title.textContent = pickRandom(LOGIN_PHRASES)(name);
  if (text) text.textContent = pickRandom(LOGIN_SUBTEXTS);

  curtain.classList.remove('is-visible', 'is-leaving');
  curtain.hidden = false;
  // Reinicia la barra de progreso si se vuelve a iniciar sesión.
  const bar = curtain.querySelector('.login-curtain-progress span');
  if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
  requestAnimationFrame(() => curtain.classList.add('is-visible'));

  await new Promise(resolve => setTimeout(resolve, 2000));
  curtain.classList.add('is-leaving');
  await new Promise(resolve => setTimeout(resolve, 720));
  curtain.hidden = true;
  curtain.classList.remove('is-visible', 'is-leaving');
}

function logout(message) {
  closeEditor();
  if (Cloud.enabled) Cloud.signOut().catch(() => {});
  Admin.token = '';
  Admin.email = '';
  Admin.data = null;
  Admin.baseline = null;
  ['is_admin_token', 'is_admin_email', 'is_admin_refresh', 'is_admin_expires']
    .forEach(key => sessionStorage.removeItem(key));
  showLogin(message);
}

function showLogin(message) {
  $('#dashboardView').hidden = true;
  $('#loginView').hidden = false;
  $('#adminUserBadge').hidden = true;
  if (message) {
    $('#loginError').textContent = message;
    $('#loginError').hidden = false;
  }
}

function showDashboard() {
  $('#loginView').hidden = true;
  $('#dashboardView').hidden = false;
  $('#offlineBanner').hidden = true;
  $('#adminUserBadge').hidden = false;
  $('#adminUserBadge').textContent = Admin.data.admin.username || 'Administrador';
  $('#welcomeTitle').textContent = '¡Hola, ' + welcomeUserName() + '!';
  renderAll();
  selectTab('resumen');
}

async function loadAdmin() {
  if (Cloud.enabled) {
    try {
      const data = await Cloud.loadAdminData();
      if (!Array.isArray(data.faqs)) data.faqs = [];
      if (!Array.isArray(data.seasonalProducts)) data.seasonalProducts = [];
      if (!Array.isArray(data.gallery)) data.gallery = [];
      if (!Array.isArray(data.clients)) data.clients = [];
      mergeSeasonalFlags(data);
      Admin.data = data;
      Admin.baseline = JSON.parse(JSON.stringify(data));
      Admin.email = (data.admin && data.admin.email) || Admin.email;
      Admin.online = true;
      return true;
    } catch (err) {
      if (err.status === 401) {
        logout('Tu sesión ha expirado. Vuelve a iniciar sesión.');
        return false;
      }
      $('#offlineBanner').hidden = false;
      return false;
    }
  }
  try {
    const data = await api('/api/admin');
    if (!Array.isArray(data.faqs)) data.faqs = [];
    if (!Array.isArray(data.gallery)) data.gallery = [];
    if (!Array.isArray(data.clients)) data.clients = [];
    mergeSeasonalFlags(data);
    Admin.data = data;
    Admin.baseline = JSON.parse(JSON.stringify(data));
    Admin.online = true;
    return true;
  } catch (err) {
    if (err.message !== 'Sesión expirada') {
      $('#offlineBanner').hidden = false;
    }
    return false;
  }
}

function selectTab(name) {
  $$('.side-link[data-tab]').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
  $$('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== name; });
  const [title, subtitle] = PAGE_TEXT[name] || ['Panel', ''];
  $('#pageTitle').textContent = title;
  $('#pageSubtitle').textContent = subtitle;
  if (name === 'resenas') refreshPendingReviews();
}

/* ------------------------------ Render general --------------------------- */

function renderAll() {
  if (!Admin.data) return;
  renderSummary();
  renderPendingBadge();
  renderBusiness();
  renderServices();
  renderProducts();
  renderGallery();
  renderClients();
  renderFaqs();
  renderReviews();
}

async function saveState() {
  const seasonalProducts = (Admin.data.products || [])
    .filter(product => product && product.seasonal)
    .map(product => ({
      id: String(product.id || ''),
      name: String(product.name || ''),
      description: String(product.description || ''),
      image: String(product.image || ''),
      badge: String(product.seasonalLabel || 'Temporada')
    }))
    .filter(product => product.name);
  Admin.data.seasonalProducts = seasonalProducts;

  const payload = {
    settings: Admin.data.settings,
    services: Admin.data.services,
    products: Admin.data.products,
    seasonalProducts,
    reviews: Admin.data.reviews,
    faqs: Admin.data.faqs,
    gallery: Admin.data.gallery || [],
    clients: Admin.data.clients || []
  };
  Admin.saving = true;
  try {
    if (Cloud.enabled) await Cloud.saveState(payload, Admin.baseline);
    else await api('/api/save', { method: 'POST', body: JSON.stringify(payload) });
    await loadAdmin();
  } finally {
    Admin.saving = false;
  }
  renderAll();
  toast('Cambios guardados y publicados.', 'success');
}

function mergeSeasonalFlags(data) {
  if (!data || !Array.isArray(data.products)) return data;
  const seasonalItems = Array.isArray(data.seasonalProducts) ? data.seasonalProducts : [];
  const byId = new Map();
  seasonalItems.forEach(item => { if (item && item.id) byId.set(String(item.id), item); });
  data.products = data.products.map(product => {
    const match = byId.get(String(product.id)) || seasonalItems.find(item => item && !item.id && String(item.name || '').trim().toLowerCase() === String(product.name || '').trim().toLowerCase());
    if (match) {
      return { ...product, seasonal: true, seasonalLabel: match.badge || product.seasonalLabel || 'Temporada' };
    }
    return { ...product, seasonal: !!product.seasonal, seasonalLabel: product.seasonalLabel || 'Temporada' };
  });
  if (!Array.isArray(data.seasonalProducts)) data.seasonalProducts = [];
  return data;
}

function renderSummary() {
  const reviews = Admin.data.reviews || [];
  $('#statServices').textContent = String((Admin.data.services || []).length);
  $('#statProducts').textContent = String((Admin.data.products || []).length);
  $('#statPending').textContent = String(reviews.filter(r => r.status === 'pending').length);
  $('#statApproved').textContent = String(reviews.filter(r => r.status === 'approved').length);
}

function renderPendingBadge() {
  const badge = $('#pendingReviewsBadge');
  if (!badge) return;
  const pending = (Admin.data.reviews || []).filter(review => review.status === 'pending').length;
  badge.textContent = String(pending);
  badge.classList.toggle('has-pending', pending > 0);
  badge.title = pending === 1 ? '1 reseña pendiente de aprobación' : pending + ' reseñas pendientes de aprobación';
}

// Trae solo las reseñas para que el contador se actualice sin recargar el panel.
async function refreshPendingReviews() {
  if (!Admin.token || Admin.saving || $('#dashboardView').hidden) return;
  try {
    const reviews = Cloud.enabled ? await Cloud.loadReviews() : (await api('/api/admin')).reviews || [];
    if (Admin.saving || !Admin.data) return;
    Admin.data.reviews = reviews;
    // La base de comparación también se renueva: sin esto, una reseña recién
    // llegada no se borraba de la nube al eliminarla.
    Admin.baseline = { ...Admin.baseline, reviews: JSON.parse(JSON.stringify(reviews)) };
    renderSummary();
    renderPendingBadge();
    renderReviews();
  } catch (err) {
    if (err.status === 401) logout('Tu sesión ha expirado. Vuelve a iniciar sesión.');
    // Si falla la consulta, se mantiene el último estado visible.
  }
}

/* ---------------------------- Datos del negocio -------------------------- */

/* Fotos del collage del inicio: las 3 se pueden subir desde el panel. */
const HERO_PHOTOS = [
  { url: 'setHeroPhoto1', file: 'setHeroPhoto1File', preview: 'heroPhoto1Preview', key: 'heroPhoto1', fallback: 'img/hero-poster.webp' },
  { url: 'setHeroPhoto2', file: 'setHeroPhoto2File', preview: 'heroPhoto2Preview', key: 'heroPhoto2', fallback: 'img/volante_servicios.webp' },
  { url: 'setHeroPhoto3', file: 'setHeroPhoto3File', preview: 'heroPhoto3Preview', key: 'heroPhoto3', fallback: 'img/formato_web.webp' }
];

function previewImagePath(value, fallback) {
  const source = String(value || '').trim() || fallback;
  if (/^(https?:|data:|blob:)/i.test(source)) return source;
  return '../' + source.replace(/^\.\.\//, '');
}

function renderBusiness() {
  const s = Admin.data.settings || {};
  const fields = {
    setBrand: 'brand', setSlogan: 'slogan', setWhatsapp: 'whatsapp', setEmail: 'email',
    setAddress: 'address', setHours: 'hours', setFacebook: 'facebook',
    setInstagram: 'instagram', setTiktok: 'tiktok'
  };
  Object.entries(fields).forEach(([id, key]) => {
    const el = $('#' + id);
    if (el) el.value = s[key] || '';
  });
  HERO_PHOTOS.forEach(photo => {
    const input = $('#' + photo.url);
    if (input) input.value = s[photo.key] || '';
    const img = $('#' + photo.preview);
    if (img) img.src = previewImagePath(s[photo.key], photo.fallback);
  });
}

async function saveBusiness(event) {
  event.preventDefault();
  const submit = event.submitter || null;
  if (submit) { submit.disabled = true; }
  try {
    const val = (id) => {
      const el = $('#' + id);
      return el ? el.value : '';
    };
    const settings = {
      ...Admin.data.settings,
      brand: val('setBrand').trim(),
      slogan: val('setSlogan').trim(),
      whatsapp: val('setWhatsapp').replace(/\D/g, ''),
      email: val('setEmail').trim(),
      address: val('setAddress').trim(),
      hours: val('setHours').trim(),
      facebook: val('setFacebook').trim(),
      instagram: val('setInstagram').trim(),
      tiktok: val('setTiktok').trim()
    };

    for (const photo of HERO_PHOTOS) {
      const urlInput = $('#' + photo.url);
      let value = urlInput ? urlInput.value.trim() : String((Admin.data.settings || {})[photo.key] || '');
      const fileInput = $('#' + photo.file);
      const file = fileInput && fileInput.files && fileInput.files[0];
      if (file) {
        value = await uploadImage(file);
        if (urlInput) urlInput.value = value;
        fileInput.value = '';
        const img = $('#' + photo.preview);
        if (img) img.src = previewImagePath(value, photo.fallback);
      }
      settings[photo.key] = value;
    }

    Admin.data.settings = settings;
    await saveState();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    if (submit) { submit.disabled = false; }
  }
}

/* -------------------------------- Servicios ------------------------------ */

function renderServices() {
  const list = $('#serviceList');
  list.innerHTML = '';
  if (!(Admin.data.services || []).length) {
    list.innerHTML = '<div class="empty-state">' + art('prensa') + 'Todavía no hay servicios. Agrega el primero con el botón «Agregar servicio».</div>';
    return;
  }
  Admin.data.services.forEach(service => {
    const row = document.createElement('article');
    row.className = 'list-row';

    const icon = document.createElement('span');
    if (service.image) {
      icon.className = 'row-thumb';
      const thumb = document.createElement('img');
      const source = String(service.image || '');
      thumb.src = /^https:\/\//i.test(source) ? source : '../' + source.replace(/^\.\.\//, '');
      thumb.alt = '';
      thumb.loading = 'lazy';
      icon.appendChild(thumb);
    } else {
      icon.className = 'row-icon';
      icon.innerHTML = artFor(service.title, service.icon);
    }

    const main = document.createElement('div');
    main.className = 'row-main';
    const title = document.createElement('h3');
    title.textContent = service.title;
    const description = document.createElement('p');
    description.textContent = service.description || 'Sin descripción';
    main.append(title, description);

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      makeButton('Editar', 'ghost', 'edit', service.id),
      makeButton('Eliminar', 'danger', 'delete', service.id)
    );

    row.append(icon, main, actions);
    list.appendChild(row);
  });
}

function makeButton(label, style, action, id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn ' + style + ' small';
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function resetServiceForm() {
  $('#serviceForm').reset();
  $('#serviceId').value = '';
  $('#serviceIcon').value = 'digital';
  $('#serviceFile').value = '';
  updateServiceIconPreview();
  $('#serviceSubmit').textContent = 'Guardar servicio';
}

function fillServiceForm(service) {
  $('#serviceId').value = service.id;
  $('#serviceTitle').value = service.title || '';
  $('#serviceDescription').value = service.description || '';
  $('#serviceIcon').value = service.icon || 'digital';
  $('#serviceImage').value = service.image || '';
  $('#serviceFile').value = '';
  updateServiceIconPreview();
  $('#serviceSubmit').textContent = 'Guardar cambios';
}

async function saveService(event) {
  event.preventDefault();
  const submit = $('#serviceSubmit');
  submit.disabled = true;
  submit.textContent = 'Guardando...';
  try {
    const id = $('#serviceId').value;
    let image = $('#serviceImage').value.trim();
    const file = $('#serviceFile').files[0];
    if (file) {
      image = await uploadImage(file);
      $('#serviceImage').value = image;
      $('#serviceFile').value = '';
    }

    const item = {
      id: id || 'srv_' + Date.now(),
      title: $('#serviceTitle').value.trim(),
      description: $('#serviceDescription').value.trim(),
      icon: $('#serviceIcon').value,
      image
    };
    if (!item.title) { toast('Escribe el título del servicio.', 'error'); return; }

    const services = Admin.data.services || [];
    const previous = id ? services.find(service => service.id === id) : null;
    const previousImage = previous ? String(previous.image || '') : '';
    if (id) {
      const index = services.findIndex(service => service.id === id);
      if (index >= 0) services[index] = item;
    } else {
      services.push(item);
    }
    Admin.data.services = services;
    await saveState();

    if (previousImage && previousImage !== item.image) {
      try { await deleteImage(previousImage); }
      catch (cleanupErr) { toast('Servicio guardado, pero no se pudo borrar la imagen anterior: ' + cleanupErr.message, 'error'); }
    }

    // La ventana sigue abierta, ahora en modo edición del servicio guardado.
    $('#serviceId').value = item.id;
    $('#serviceImage').value = item.image || '';
    $('#serviceFile').value = '';
    $('#serviceSubmit').textContent = 'Guardar cambios';
    $('#editorTitle').textContent = 'Editar servicio';
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = $('#serviceId').value ? 'Guardar cambios' : 'Guardar servicio';
  }
}

function handleServiceAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const service = Admin.data.services.find(item => item.id === id);
  if (!service) return;

  if (button.dataset.action === 'edit') {
    openEditor('service', service);
  } else if (button.dataset.action === 'delete' && confirm('¿Eliminar el servicio "' + service.title + '"?')) {
    Admin.data.services = Admin.data.services.filter(item => item.id !== id);
    saveState()
      .then(() => deleteImage(service.image))
      .catch(err => toast(err.message, 'error'));
  }
}

/* -------------------------------- Productos ------------------------------ */

function renderProducts() {
  const list = $('#productList');
  list.innerHTML = '';
  if (!(Admin.data.products || []).length) {
    list.innerHTML = '<div class="empty-state">' + art('tarjeta') + 'Todavía no hay productos. Agrega el primero con el botón «Agregar producto».</div>';
    return;
  }
  Admin.data.products.forEach(product => {
    const card = document.createElement('article');
    card.className = 'product-admin-card';
    const image = document.createElement('img');
    const source = String(product.image || '');
    image.src = source
      ? (/^https:\/\//i.test(source) ? source : '../' + source.replace(/^\.\.\//, ''))
      : '../img/producto-tarjetas.svg';
    image.alt = product.name;
    image.loading = 'lazy';
    image.onerror = () => { image.onerror = null; image.src = '../img/producto-tarjetas.svg'; };

    const body = document.createElement('div');
    body.className = 'pac-body';
    const title = document.createElement('h3');
    title.textContent = product.name;
    const description = document.createElement('p');
    description.textContent = product.description || 'Sin descripción';
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      makeButton('Editar', 'ghost', 'edit', product.id),
      makeButton('Eliminar', 'danger', 'delete', product.id)
    );

    const seasonWrap = document.createElement('div');
    seasonWrap.className = 'product-seasonal-inline';
    const seasonLabel = document.createElement('label');
    seasonLabel.className = 'check-toggle check-toggle-compact';
    const seasonInput = document.createElement('input');
    seasonInput.type = 'checkbox';
    seasonInput.checked = !!product.seasonal;
    seasonInput.dataset.action = 'seasonal-toggle';
    seasonInput.dataset.id = product.id;
    seasonInput.setAttribute('aria-label', 'Producto de temporada');
    const seasonUi = document.createElement('span');
    seasonUi.className = 'check-toggle-ui';
    seasonUi.setAttribute('aria-hidden', 'true');
    const seasonText = document.createElement('span');
    seasonText.className = 'check-toggle-text check-toggle-text-inline';
    const seasonStrong = document.createElement('strong');
    seasonStrong.textContent = 'PRODUCTO DE TEMPORADA';
    seasonText.appendChild(seasonStrong);
    seasonLabel.append(seasonInput, seasonUi, seasonText);

    const seasonTagWrap = document.createElement('label');
    seasonTagWrap.className = 'seasonal-tag-inline';
    if (!product.seasonal) seasonTagWrap.hidden = true;
    const seasonTagLabel = document.createElement('span');
    seasonTagLabel.textContent = 'Etiqueta';
    const seasonTagInput = document.createElement('input');
    seasonTagInput.type = 'text';
    seasonTagInput.maxLength = 60;
    seasonTagInput.placeholder = 'Temporada';
    seasonTagInput.value = product.seasonalLabel || 'Temporada';
    seasonTagInput.dataset.action = 'seasonal-label';
    seasonTagInput.dataset.id = product.id;
    seasonTagWrap.append(seasonTagLabel, seasonTagInput);

    seasonWrap.append(seasonLabel, seasonTagWrap);
    body.append(title, description, actions, seasonWrap);
    card.append(image, body);
    list.appendChild(card);
  });
}

function resetProductForm() {
  $('#productForm').reset();
  $('#productId').value = '';
  $('#productFile').value = '';
  $('#productSubmit').textContent = 'Guardar producto';
}

function fillProductForm(product) {
  $('#productId').value = product.id;
  $('#productName').value = product.name || '';
  $('#productBadge').value = product.badge || '';
  $('#productDescription').value = product.description || '';
  $('#productImage').value = product.image || '';
  $('#productFile').value = '';
  $('#productSubmit').textContent = 'Guardar cambios';
}


function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la imagen para comprimirla.'));
    img.src = src;
  });
}

async function compressImageFile(file, options = {}) {
  const maxSize = Math.max(1, Number(options.maxSize) || 1600);
  const quality = Math.min(1, Math.max(0.1, Number(options.quality) || 0.85));
  const mime = /^image\/(png|jpeg|webp)$/i.test(file.type) ? file.type : 'image/jpeg';
  const ext = mime === 'image/png' ? 'png' : (mime === 'image/webp' ? 'webp' : 'jpg');

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) throw new Error('La imagen no tiene un tamaño válido.');

  const scale = Math.min(1, maxSize / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar la imagen.');
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
  if (!blob) throw new Error('No se pudo comprimir la imagen.');

  const baseName = String(file.name || 'imagen').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'imagen';
  const name = baseName + '.' + ext;
  return new File([blob], name, { type: mime, lastModified: Date.now() });
}

function isManagedImage(path) {
  const value = String(path || '').trim();
  if (!value) return false;
  if (Cloud.enabled) {
    const base = String((window.CLOUD_CONFIG && window.CLOUD_CONFIG.url) || '').replace(/\/+$/, '');
    const bucket = String((window.CLOUD_CONFIG && window.CLOUD_CONFIG.storageBucket) || 'imagenes');
    return !!base && value.startsWith(base + '/storage/v1/object/public/' + bucket + '/');
  }
  return /^img\/uploads\/[a-zA-Z0-9._-]+$/i.test(value);
}

async function deleteImage(path) {
  const value = String(path || '').trim();
  if (!isManagedImage(value)) return false;
  if (Cloud.enabled) return Cloud.deleteImage(value);
  await api('/api/upload/delete', { method: 'POST', body: JSON.stringify({ path: value }) });
  return true;
}

async function uploadImage(file) {
  const prepared = await compressImageFile(file, { maxSize: 1600, quality: 0.85 });
  if (Cloud.enabled) return Cloud.uploadImage(prepared);
  const dataUrl = await readFileAsDataUrl(prepared);
  const uploaded = await api('/api/upload', {
    method: 'POST', body: JSON.stringify({ dataUrl, filename: prepared.name })
  });
  return uploaded.path;
}

async function saveProduct(event) {
  event.preventDefault();
  const submit = $('#productSubmit');
  submit.disabled = true;
  submit.textContent = 'Guardando...';
  try {
    const id = $('#productId').value;
    let image = $('#productImage').value.trim();
    const file = $('#productFile').files[0];
    if (file) {
      image = await uploadImage(file);
      $('#productImage').value = image;
      $('#productFile').value = '';
    }

    const products = Admin.data.products || [];
    const previous = id ? products.find(product => product.id === id) : null;

    const item = {
      id: id || 'prod_' + Date.now(),
      name: $('#productName').value.trim(),
      description: $('#productDescription').value.trim(),
      image: image || 'img/producto-tarjetas.svg',
      badge: $('#productBadge').value.trim(),
      seasonal: !!(previous && previous.seasonal),
      seasonalLabel: (previous && previous.seasonalLabel) || 'Temporada'
    };
    if (!item.name) { toast('Escribe el nombre del producto.', 'error'); return; }

    const previousImage = previous ? String(previous.image || '') : '';
    if (id) {
      const index = products.findIndex(product => product.id === id);
      if (index >= 0) products[index] = item;
    } else {
      products.push(item);
    }
    Admin.data.products = products;
    await saveState();

    if (previousImage && previousImage !== item.image) {
      try { await deleteImage(previousImage); }
      catch (cleanupErr) { toast('Producto guardado, pero no se pudo borrar la imagen anterior: ' + cleanupErr.message, 'error'); }
    }

    // La ventana sigue abierta, ahora en modo edición del producto guardado.
    $('#productId').value = item.id;
    $('#productImage').value = item.image;
    $('#productFile').value = '';
    $('#productSubmit').textContent = 'Guardar cambios';
    $('#editorTitle').textContent = 'Editar producto';
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = $('#productId').value ? 'Guardar cambios' : 'Guardar producto';
  }
}

async function handleProductAction(event) {
  const seasonToggle = event.target.closest('input[data-action="seasonal-toggle"]');
  if (seasonToggle) {
    if (event.type === 'click') return; // change handler se encarga
    const product = (Admin.data.products || []).find(item => item.id === seasonToggle.dataset.id);
    if (!product) return;
    const prev = !!product.seasonal;
    product.seasonal = !!seasonToggle.checked;
    if (product.seasonal && !product.seasonalLabel) product.seasonalLabel = 'Temporada';
    const wrap = seasonToggle.closest('.product-seasonal-inline');
    const labelWrap = wrap ? wrap.querySelector('.seasonal-tag-inline') : null;
    if (labelWrap) labelWrap.hidden = !product.seasonal;
    try {
      await saveState();
    } catch (err) {
      product.seasonal = prev;
      seasonToggle.checked = prev;
      if (labelWrap) labelWrap.hidden = !prev;
      toast(err.message, 'error');
    }
    return;
  }

  if (event.target.closest('input[data-action="seasonal-label"]')) return;

  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const product = (Admin.data.products || []).find(item => item.id === id);
  if (!product) return;

  if (button.dataset.action === 'edit') {
    openEditor('product', product);
  } else if (button.dataset.action === 'delete' && confirm('¿Eliminar el producto "' + product.name + '"?')) {
    Admin.data.products = Admin.data.products.filter(item => item.id !== id);
    saveState()
      .then(() => deleteImage(product.image))
      .catch(err => toast(err.message, 'error'));
  }
}

async function handleProductSeasonLabel(event) {
  const input = event.target.closest('input[data-action="seasonal-label"]');
  if (!input) return;
  const product = (Admin.data.products || []).find(item => item.id === input.dataset.id);
  if (!product) return;
  const next = input.value.trim() || 'Temporada';
  if ((product.seasonalLabel || 'Temporada') === next) {
    input.value = next;
    return;
  }
  const previous = product.seasonalLabel || 'Temporada';
  product.seasonalLabel = next;
  input.value = next;
  try {
    await saveState();
  } catch (err) {
    product.seasonalLabel = previous;
    input.value = previous;
    toast(err.message, 'error');
  }
}

/* -------------------------------- Galería -------------------------------- */

function renderGallery() {
  const list = $('#galleryList');
  if (!list) return;
  list.innerHTML = '';
  if (!(Admin.data.gallery || []).length) {
    list.innerHTML = '<div class="empty-state">' + art('galeria') + 'Todavía no hay fotos en la galería. Agrega la primera con el botón «Agregar foto».</div>';
    return;
  }
  Admin.data.gallery.forEach(item => {
    const card = document.createElement('article');
    card.className = 'product-admin-card';
    const image = document.createElement('img');
    const source = String(item.image || '');
    image.src = source ? (/^https?:\/\//i.test(source) ? source : '../' + source.replace(/^\.\.\//, '')) : '../img/hero-poster.webp';
    image.alt = item.title || 'Trabajo realizado';
    image.loading = 'lazy';
    image.onerror = () => { image.onerror = null; image.src = '../img/hero-poster.webp'; };

    const body = document.createElement('div');
    body.className = 'pac-body';
    const title = document.createElement('h3');
    title.textContent = item.title || 'Trabajo realizado';
    const description = document.createElement('p');
    description.textContent = item.description || 'Sin descripción';
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      makeButton('Editar', 'ghost', 'edit', item.id),
      makeButton('Eliminar', 'danger', 'delete', item.id)
    );
    body.append(title, description, actions);
    card.append(image, body);
    list.appendChild(card);
  });
}

function handleGalleryAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const item = (Admin.data.gallery || []).find(x => x.id === id);
  if (!item) return;

  if (button.dataset.action === 'edit') {
    openEditor('gallery', item);
  } else if (button.dataset.action === 'delete' && confirm('¿Eliminar esta foto de la galería?')) {
    Admin.data.gallery = (Admin.data.gallery || []).filter(x => x.id !== id);
    saveState()
      .then(() => deleteImage(item.image))
      .catch(err => toast(err.message, 'error'));
  }
}

function resetGalleryForm() {
  $('#galleryForm').reset();
  $('#galleryId').value = '';
  $('#galleryFile').value = '';
  $('#gallerySubmit').textContent = 'Guardar foto';
}

function fillGalleryForm(item) {
  $('#galleryId').value = item.id;
  $('#galleryTitle').value = item.title || '';
  $('#galleryDescription').value = item.description || '';
  $('#galleryImage').value = item.image || '';
  $('#galleryFile').value = '';
  $('#gallerySubmit').textContent = 'Guardar cambios';
}

async function saveGallery(event) {
  event.preventDefault();
  const submit = $('#gallerySubmit');
  submit.disabled = true;
  submit.textContent = 'Guardando...';
  try {
    const id = $('#galleryId').value;
    let image = $('#galleryImage').value.trim();
    const file = $('#galleryFile').files[0];
    if (file) {
      image = await uploadImage(file);
      $('#galleryImage').value = image;
      $('#galleryFile').value = '';
    }
    if (!image) { toast('Sube o pega la imagen del trabajo.', 'error'); return; }

    const item = {
      id: id || 'gal_' + Date.now(),
      title: $('#galleryTitle').value.trim(),
      description: $('#galleryDescription').value.trim(),
      image
    };

    const gallery = Admin.data.gallery || [];
    const previous = id ? gallery.find(x => x.id === id) : null;
    const previousImage = previous ? String(previous.image || '') : '';
    if (id) {
      const index = gallery.findIndex(x => x.id === id);
      if (index >= 0) gallery[index] = item;
    } else {
      gallery.push(item);
    }
    Admin.data.gallery = gallery;
    await saveState();

    if (previousImage && previousImage !== item.image) {
      try { await deleteImage(previousImage); }
      catch (cleanupErr) { toast('Foto guardada, pero no se pudo borrar la imagen anterior: ' + cleanupErr.message, 'error'); }
    }

    $('#galleryId').value = item.id;
    $('#galleryImage').value = item.image;
    $('#gallerySubmit').textContent = 'Guardar cambios';
    $('#editorTitle').textContent = 'Editar foto';
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    submit.disabled = false;
    if (submit.textContent === 'Guardando...') submit.textContent = 'Guardar foto';
  }
}

/* -------------------------------- Empresas ------------------------------- */

function clientImageUrl(path) {
  const source = String(path || '');
  return !source || /^(https?:|blob:)/i.test(source) ? source : '../' + source.replace(/^\.\.\//, '');
}

function showClientPreview(source) {
  $('#clientPreviewBox').hidden = !source;
  if (source) $('#clientPreview').src = source;
  else $('#clientPreview').removeAttribute('src');
}

function renderClients() {
  const list = $('#clientList');
  const clients = Admin.data.clients || [];
  list.innerHTML = '';
  if (!clients.length) {
    list.innerHTML = '<div class="empty-state">' + art('empresa') + 'Todavía no hay empresas. Agrega el primer logo con el botón «Agregar empresa».</div>';
    return;
  }
  clients.forEach((client, index) => {
    const card = document.createElement('article');
    card.className = 'product-admin-card client-admin-card';
    const image = document.createElement('img');
    image.src = clientImageUrl(client.image);
    image.alt = 'Logo de ' + (client.title || 'la empresa');
    image.loading = 'lazy';
    const body = document.createElement('div');
    body.className = 'pac-body';
    const title = document.createElement('h3');
    title.textContent = client.title || 'Empresa';
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const before = makeButton('←', 'ghost', 'before', client.id);
    before.setAttribute('aria-label', 'Mover antes a ' + client.title);
    before.disabled = index === 0;
    const after = makeButton('→', 'ghost', 'after', client.id);
    after.setAttribute('aria-label', 'Mover después a ' + client.title);
    after.disabled = index === clients.length - 1;
    actions.append(before, after,
      makeButton('Editar', 'ghost', 'edit', client.id),
      makeButton('Eliminar', 'danger', 'delete', client.id));
    body.append(title, actions);
    card.append(image, body);
    list.appendChild(card);
  });
}

function fillClientForm(client) {
  $('#clientForm').reset();
  $('#clientId').value = client ? client.id : '';
  $('#clientName').value = client ? client.title : '';
  $('#clientSubmit').textContent = client ? 'Guardar cambios' : 'Guardar empresa';
  showClientPreview(client ? clientImageUrl(client.image) : '');
}

// Guarda la lista nueva; si falla, el panel vuelve a mostrar la anterior.
async function saveClients(clients) {
  const previous = Admin.data.clients;
  Admin.data.clients = clients;
  try {
    await saveState();
  } catch (err) {
    Admin.data.clients = previous;
    renderClients();
    throw err;
  }
}

function handleClientAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || Admin.saving) return;
  const clients = (Admin.data.clients || []).slice();
  const index = clients.findIndex(x => x.id === button.dataset.id);
  if (index < 0) return;
  const client = clients[index];
  const action = button.dataset.action;

  if (action === 'edit') {
    openEditor('client', client);
  } else if (action === 'before' || action === 'after') {
    clients.splice(index, 1);
    clients.splice(index + (action === 'before' ? -1 : 1), 0, client);
    saveClients(clients).catch(err => toast(err.message, 'error'));
  } else if (action === 'delete' && confirm('¿Eliminar a ' + client.title + ' de la web?')) {
    clients.splice(index, 1);
    saveClients(clients)
      .then(() => deleteImage(client.image))
      .catch(err => toast(err.message, 'error'));
  }
}

async function saveClient(event) {
  event.preventDefault();
  const id = $('#clientId').value;
  const title = $('#clientName').value.trim();
  const file = $('#clientFile').files[0];
  const clients = (Admin.data.clients || []).slice();
  const index = clients.findIndex(x => x.id === id);
  if (!title) { toast('Escribe el nombre de la empresa.', 'error'); return; }
  if (!file && index < 0) { toast('Sube el logo de la empresa.', 'error'); return; }
  if (file && !/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('El logo debe ser PNG, JPG o WebP.', 'error'); return; }

  const submit = $('#clientSubmit');
  const label = submit.textContent;
  submit.disabled = true;
  submit.textContent = 'Guardando...';
  try {
    const oldImage = index >= 0 ? clients[index].image : '';
    const image = file ? await uploadImage(file) : oldImage;
    const client = { id: index >= 0 ? id : 'emp_' + Date.now(), title, description: '', image };
    if (index >= 0) clients[index] = client;
    else clients.push(client);
    await saveClients(clients);
    closeEditor();
    if (oldImage && oldImage !== image) await deleteImage(oldImage).catch(() => {});
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = label;
  }
}

/* --------------------------- Preguntas frecuentes ------------------------ */

function renderFaqs() {
  const list = $('#faqList');
  list.innerHTML = '';
  if (!(Admin.data.faqs || []).length) {
    list.innerHTML = '<div class="empty-state">' + art('pregunta') + 'Todavía no hay preguntas frecuentes. Agrega la primera con el botón «Agregar pregunta».</div>';
    return;
  }

  Admin.data.faqs.forEach(faq => {
    const row = document.createElement('article');
    row.className = 'list-row';

    const icon = document.createElement('span');
    icon.className = 'row-icon';
    icon.innerHTML = art('pregunta');

    const main = document.createElement('div');
    main.className = 'row-main';
    const question = document.createElement('h3');
    question.textContent = faq.question;
    const answer = document.createElement('p');
    answer.textContent = faq.answer;
    main.append(question, answer);

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      makeButton('Editar', 'ghost', 'edit', faq.id),
      makeButton('Eliminar', 'danger', 'delete', faq.id)
    );

    row.append(icon, main, actions);
    list.appendChild(row);
  });
}

function resetFaqForm() {
  $('#faqForm').reset();
  $('#faqId').value = '';
  $('#faqSubmit').textContent = 'Guardar pregunta';
}

function fillFaqForm(faq) {
  $('#faqId').value = faq.id;
  $('#faqQuestion').value = faq.question || '';
  $('#faqAnswer').value = faq.answer || '';
  $('#faqSubmit').textContent = 'Guardar cambios';
}

async function saveFaq(event) {
  event.preventDefault();
  const submit = $('#faqSubmit');
  submit.disabled = true;
  submit.textContent = 'Guardando...';
  try {
    const id = $('#faqId').value;
    const item = {
      id: id || 'faq_' + Date.now(),
      question: $('#faqQuestion').value.trim(),
      answer: $('#faqAnswer').value.trim()
    };
    if (!item.question || !item.answer) {
      toast('Completa la pregunta y la respuesta.', 'error');
      return;
    }

    const faqs = Admin.data.faqs || [];
    if (id) {
      const index = faqs.findIndex(faq => faq.id === id);
      if (index >= 0) faqs[index] = item;
    } else {
      faqs.push(item);
    }
    Admin.data.faqs = faqs;
    await saveState();

    // La ventana sigue abierta, ahora en modo edición de la pregunta guardada.
    $('#faqId').value = item.id;
    $('#faqSubmit').textContent = 'Guardar cambios';
    $('#editorTitle').textContent = 'Editar pregunta frecuente';
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = $('#faqId').value ? 'Guardar cambios' : 'Guardar pregunta';
  }
}

function handleFaqAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const faq = (Admin.data.faqs || []).find(item => item.id === id);
  if (!faq) return;

  if (button.dataset.action === 'edit') {
    openEditor('faq', faq);
  } else if (button.dataset.action === 'delete' && confirm('¿Eliminar la pregunta "' + faq.question + '"?')) {
    Admin.data.faqs = Admin.data.faqs.filter(item => item.id !== id);
    saveState().catch(err => toast(err.message, 'error'));
  }
}

/* -------------------------------- Reseñas --------------------------------- */

function renderReviews() {
  $$('#reviewFilters .filter').forEach(button => button.classList.toggle('active', button.dataset.filter === Admin.filter));
  const list = $('#reviewList');
  list.innerHTML = '';
  let reviews = Admin.data.reviews || [];
  if (Admin.filter !== 'all') reviews = reviews.filter(review => review.status === Admin.filter);
  if (!reviews.length) {
    list.innerHTML = '<div class="empty-state">' + art('estrella') + 'No hay reseñas en esta categoría.</div>';
    return;
  }

  reviews.forEach(review => {
    const row = document.createElement('article');
    row.className = 'list-row';

    const icon = document.createElement('span');
    icon.className = 'row-icon';
    icon.innerHTML = art('estrella');

    const main = document.createElement('div');
    main.className = 'row-main';
    const badge = document.createElement('span');
    badge.className = 'badge ' + review.status;
    badge.textContent = review.status === 'pending' ? 'Pendiente' : review.status === 'approved' ? 'Publicada' : 'Rechazada';
    const title = document.createElement('h3');
    title.textContent = review.name;
    const stars = document.createElement('span');
    stars.className = 'review-stars-admin';
    stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    const date = document.createElement('span');
    date.className = 'review-date';
    date.textContent = formatDate(review.date);
    const text = document.createElement('p');
    text.textContent = '“' + review.text + '”';
    main.append(badge, title, stars, date, text);

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    if (review.status !== 'approved') actions.append(makeButton('Aprobar', 'success', 'approve', review.id));
    if (review.status !== 'rejected') actions.append(makeButton('Rechazar', 'ghost', 'reject', review.id));
    actions.append(makeButton('Eliminar', 'danger', 'delete', review.id));

    row.append(icon, main, actions);
    list.appendChild(row);
  });
}

function handleReviewAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const review = Admin.data.reviews.find(item => item.id === id);
  if (!review) return;
  const action = button.dataset.action;

  if (action === 'delete') {
    if (!confirm('¿Eliminar la reseña de ' + review.name + '?')) return;
    Admin.data.reviews = Admin.data.reviews.filter(item => item.id !== id);
  } else {
    review.status = action === 'approve' ? 'approved' : 'rejected';
  }
  saveState().catch(err => toast(err.message, 'error'));
}

/* ------------------------------- Seguridad ------------------------------- */

async function changePassword(event) {
  event.preventDefault();
  const current = $('#currentPassword').value;
  const next = $('#newPassword').value;
  const confirmation = $('#confirmPassword').value;
  if (next !== confirmation) { toast('Las contraseñas nuevas no coinciden.', 'error'); return; }
  if (next.length < 8) { toast('La contraseña debe tener al menos 8 caracteres.', 'error'); return; }

  try {
    if (Cloud.enabled) await Cloud.updatePassword(current, next);
    else await api('/api/password', { method: 'POST', body: JSON.stringify({ current, next }) });
    $('#passwordForm').reset();
    toast('Contraseña actualizada correctamente.', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}
