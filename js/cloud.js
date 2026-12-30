/* ==========================================================================
   IMPRENTA SANCHEZ ÔÇö Adaptador de Supabase (JavaScript puro)
   --------------------------------------------------------------------------
   Cuando cloud-config.js tiene enabled: true, la web y el panel usan la API
   REST de Supabase en lugar del servidor local. No hay dependencias ni claves
   secretas en el navegador: solo una clave p├║blica y pol├¡ticas RLS.
   ========================================================================== */
'use strict';
const Cloud = (() => {
  const cfg = window.CLOUD_CONFIG || {};
  const configured = !!(cfg.enabled && cfg.url && cfg.anonKey &&
    !String(cfg.anonKey).startsWith('TU_') && !String(cfg.url).includes('TU-PROYECTO'));
  const enabled = configured;
  const base = String(cfg.url || '').replace(/\/+$/, '');
  const anonKey = String(cfg.anonKey || '');
  const bucket = String(cfg.storageBucket || 'imagenes');
  const TOKEN_KEY = 'is_admin_token';
  const REFRESH_KEY = 'is_admin_refresh';
  const EXPIRES_KEY = 'is_admin_expires';
  const EMAIL_KEY = 'is_admin_email';
  const eq = value => 'eq.' + encodeURIComponent(String(value));
  function buildHeaders(token, extra) {
    const headers = { apikey: anonKey, ...(extra || {}) };
    if (token) headers.Authorization = 'Bearer ' + token;
    return headers;
  }
  async function request(path, options = {}) {
    const { method = 'GET', body, token = null, headers: extraHeaders = {}, prefer = '' } = options;
    const headers = buildHeaders(token, extraHeaders);
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.ok) {
      let message = '';
      try {
        const data = await response.json();
        message = data.message || data.error_description || data.error || data.msg || '';
      } catch (_) { /* respuesta sin JSON */ }
      const error = new Error(message || 'No se pudo completar la acci├│n (' + response.status + ').');
      error.status = response.status;
      throw error;
    }
    if (response.status === 204) return null;
    const type = response.headers.get('content-type') || '';
    const text = await response.text();
    return type.includes('json') ? (text ? JSON.parse(text) : null) : text;
  }
  function setSession(data) {
    if (!data || !data.access_token) return;
    sessionStorage.setItem(TOKEN_KEY, data.access_token);
    sessionStorage.setItem(REFRESH_KEY, data.refresh_token || sessionStorage.getItem(REFRESH_KEY) || '');
    const expires = data.expires_in
      ? Date.now() + (Number(data.expires_in) * 1000) - 60000
      : 0;
    sessionStorage.setItem(EXPIRES_KEY, String(expires));
    const email = (data.user && data.user.email) || sessionStorage.getItem(EMAIL_KEY) || '';
    if (email) sessionStorage.setItem(EMAIL_KEY, email);
  }
  async function signIn(email, password) {
    const data = await request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      token: null,
      body: { email, password }
    });
    setSession(data);
    return data;
  }
  async function refreshSession() {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    if (!refreshToken) return '';
    try {
      const data = await request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        token: null,
        body: { refresh_token: refreshToken }
      });
      setSession(data);
      return data.access_token || '';
    } catch (_) {
      return '';
    }
  }
  async function validAdminToken() {
    let token = sessionStorage.getItem(TOKEN_KEY) || '';
    if (!token) {
      const error = new Error('Inicia sesi├│n para continuar.');
      error.status = 401;
      throw error;
    }
    const expires = Number(sessionStorage.getItem(EXPIRES_KEY) || 0);
    if (expires && Date.now() >= expires) token = await refreshSession() || token;
    return token;
  }
  async function adminRequest(path, options = {}) {
    const token = await validAdminToken();
    try {
      return await request(path, { ...options, token });
    } catch (err) {
      if (err.status !== 401) throw err;
      const fresh = await refreshSession();
      if (fresh) return request(path, { ...options, token: fresh });
      const expired = new Error('Tu sesi├│n ha expirado. Vuelve a iniciar sesi├│n.');
      expired.status = 401;
      throw expired;
    }
  }
  /* Nombres anteriores de las fotos, reemplazadas por versiones WebP m├ís ligeras.
     Se traducen al leer para que los registros ya guardados en Supabase sigan
     mostrando la imagen correcta sin necesidad de volver a guardarlos. */
  const LEGACY_IMAGES = {
    'img/tajetas_servicios.png': 'img/tajetas_servicios.webp',
    'img/volante_servicios.png': 'img/volante_servicios.webp',
    'img/volante_2.jpeg': 'img/volante_2.webp',
    'img/formato_web.png': 'img/formato_web.webp'
  };
  function stripPosition(rows) {
    return (rows || []).map(row => {
      const clean = { ...row };
      delete clean.position;
      if (clean.image && LEGACY_IMAGES[clean.image]) clean.image = LEGACY_IMAGES[clean.image];
      return clean;
    });
  }
  function mergeSeasonalFlags(products, seasonalItems) {
    const list = Array.isArray(seasonalItems) ? seasonalItems : [];
    const base = Array.isArray(products) ? products.map(p => ({ ...p })) : [];
    const byId = new Map();
    list.forEach(item => { if (item && item.id) byId.set(String(item.id), item); });
    return base.map(p => {
      const s = byId.get(String(p.id)) || list.find(item => item && !item.id && String(item.name || '').trim().toLowerCase() === String(p.name || '').trim().toLowerCase());
      if (s) return { ...p, seasonal: true, seasonalLabel: (s.badge || p.seasonalLabel || 'Temporada') };
      return { ...p, seasonal: !!p.seasonal, seasonalLabel: p.seasonalLabel || 'Temporada' };
    });
  }
  const mergeSeasonalIntoProducts = mergeSeasonalFlags;

  /* Las preguntas frecuentes se guardan en la tabla site_settings con id "faqs"
     para no necesitar una tabla adicional. El valor puede ser una lista o un
     objeto { items: [...] }. Si la fila a├║n no existe se usan las preguntas
     incluidas en js/data.js. */
    /* Las preguntas frecuentes y productos de temporada se guardan en site_settings
     (ids "faqs" y "seasonal_products") para no requerir tablas nuevas. */
  function normalizeFaqs(value) {
    if (value == null) return null;
    const items = Array.isArray(value) ? value : value.items;
    if (!Array.isArray(items)) return [];
    return items
      .filter(item => item && item.question && item.answer)
      .map((item, index) => ({
        id: String(item.id || 'faq-' + (index + 1)),
        question: String(item.question),
        answer: String(item.answer)
      }));
  }
  function fallbackFaqs() {
    return normalizeFaqs((window.SITE_DATA_DEFAULT || {}).faqs) || [];
  }
  function normalizeSeasonalProducts(value) {
    if (value == null) return null;
    const items = Array.isArray(value) ? value : value.items;
    if (!Array.isArray(items)) return [];
    return items
      .filter(item => item && item.name)
      .map((item, index) => {
        const clean = {
          id: String(item.id || 'temp-' + (index + 1)),
          name: String(item.name),
          description: String(item.description || ''),
          image: String(item.image || ''),
          badge: String(item.badge || 'Temporada')
        };
        if (clean.image && LEGACY_IMAGES[clean.image]) clean.image = LEGACY_IMAGES[clean.image];
        return clean;
      });
  }
  function fallbackSeasonalProducts() {
    return normalizeSeasonalProducts((window.SITE_DATA_DEFAULT || {}).seasonalProducts);
  }

  function normalizeGallery(value) {
    const raw = (value && Array.isArray(value.items)) ? value.items : (Array.isArray(value) ? value : []);
    return raw
      .filter(item => item && (item.image || item.title || item.description))
      .map((item, index) => ({
        id: String(item.id || ('gal_' + Date.now() + '_' + index)),
        title: String(item.title || ''),
        description: String(item.description || ''),
        image: String(item.image || '')
      }));
  }

  function fallbackGallery() {
    const d = window.SITE_DATA_DEFAULT || {};
    return Array.isArray(d.gallery) ? normalizeGallery(d.gallery) : [];
  }

  async function ping() {
    if (!enabled) return false;
    try {
      await request('/rest/v1/site_settings?select=id&limit=1', { method: 'GET', token: null });
      return true;
    } catch (_) {
      return false;
    }
  }
  /* --------------------------- Web p├║blica --------------------------- */
  async function publicData() {
    const [settingsRows, faqRows, seasonalRows, galleryRows, clientRows, services, products, reviews] = await Promise.all([
      request('/rest/v1/site_settings?select=value&id=' + eq('main'), { token: null }),
      request('/rest/v1/site_settings?select=value&id=' + eq('faqs'), { token: null }),
      request('/rest/v1/site_settings?select=value&id=' + eq('seasonal_products'), { token: null }),
      request('/rest/v1/site_settings?select=value&id=' + eq('gallery'), { token: null }),
      request('/rest/v1/site_settings?select=value&id=' + eq('clients'), { token: null }),
      request('/rest/v1/services?select=id,title,description,icon,image,position&order=position.asc,id.asc', { token: null }),
      request('/rest/v1/products?select=id,name,description,image,badge,position&order=position.asc,id.asc', { token: null }),
      request('/rest/v1/reviews?select=id,name,text,rating,status,date&status=' + eq('approved') + '&order=date.desc', { token: null })
    ]);
    const settings = (settingsRows[0] && settingsRows[0].value) ||
      (window.SITE_DATA_DEFAULT || {}).settings || {};
    const seasonalProducts = normalizeSeasonalProducts(seasonalRows[0] && seasonalRows[0].value) || fallbackSeasonalProducts();
    return {
      settings,
      services: stripPosition(services),
      products: mergeSeasonalIntoProducts(stripPosition(products), seasonalProducts),
      reviews: reviews || [],
      faqs: normalizeFaqs(faqRows[0] && faqRows[0].value) || fallbackFaqs(),
      seasonalProducts,
      gallery: normalizeGallery(galleryRows[0] && galleryRows[0].value) || fallbackGallery(),
      // Los logos de empresas usan el mismo formato que la galería (título + imagen).
      clients: normalizeGallery(clientRows[0] && clientRows[0].value)
    };
  }

  async function insertReview(review) {
    return request('/rest/v1/reviews', {
      method: 'POST',
      token: null,
      body: {
        id: String(review.id),
        name: String(review.name),
        text: String(review.text),
        rating: Number(review.rating) || 5,
        status: 'pending',
        date: review.date
      },
      prefer: 'return=minimal'
    });
  }
  /* ----------------------------- Panel ------------------------------- */
  async function loadAdminData() {
    const [settingsRows, faqRows, seasonalRows, galleryRows, clientRows, services, products, reviews] = await Promise.all([
      adminRequest('/rest/v1/site_settings?select=value&id=' + eq('main')),
      adminRequest('/rest/v1/site_settings?select=value&id=' + eq('faqs')),
      adminRequest('/rest/v1/site_settings?select=value&id=' + eq('seasonal_products')),
      adminRequest('/rest/v1/site_settings?select=value&id=' + eq('gallery')),
      adminRequest('/rest/v1/site_settings?select=value&id=' + eq('clients')),
      adminRequest('/rest/v1/services?select=id,title,description,icon,image,position&order=position.asc,id.asc'),
      adminRequest('/rest/v1/products?select=id,name,description,image,badge,position&order=position.asc,id.asc'),
      adminRequest('/rest/v1/reviews?select=id,name,text,rating,status,date&order=date.desc')
    ]);
    const email = sessionStorage.getItem(EMAIL_KEY) || '';
    const seasonalProducts = normalizeSeasonalProducts(seasonalRows[0] && seasonalRows[0].value) || fallbackSeasonalProducts();
    return {
      settings: (settingsRows[0] && settingsRows[0].value) ||
        (window.SITE_DATA_DEFAULT || {}).settings || {},
      services: stripPosition(services),
      products: mergeSeasonalIntoProducts(stripPosition(products), seasonalProducts),
      reviews: reviews || [],
      faqs: normalizeFaqs(faqRows[0] && faqRows[0].value) || fallbackFaqs(),
      seasonalProducts,
      gallery: normalizeGallery(galleryRows[0] && galleryRows[0].value) || fallbackGallery(),
      // Los logos de empresas usan el mismo formato que la galería (título + imagen).
      clients: normalizeGallery(clientRows[0] && clientRows[0].value),
      admin: { username: email ? email.split('@')[0] : 'Administrador', email }
    };
  }
  async function syncTable(table, rows, previousRows, decorate) {
    const previous = Array.isArray(previousRows) ? previousRows : [];
    const currentIds = new Set((rows || []).map(row => String(row.id)));
    for (const old of previous) {
      if (!currentIds.has(String(old.id))) {
        await adminRequest('/rest/v1/' + table + '?id=' + eq(old.id), { method: 'DELETE' });
      }
    }
    // Solo se envían las filas nuevas o modificadas, para no pisar cambios
    // hechos desde otra pestaña o dispositivo.
    const prepare = (row, index) => decorate ? decorate(row, index) : row;
    const before = new Map(previous.map((row, index) => [String(row.id), JSON.stringify(prepare(row, index))]));
    const prepared = (rows || []).map(prepare)
      .filter(row => before.get(String(row.id)) !== JSON.stringify(row));
    if (!prepared.length) return;
    await adminRequest('/rest/v1/' + table, {
      method: 'POST',
      body: prepared,
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  }
  async function saveSetting(id, value, previous) {
    if (JSON.stringify(value) === JSON.stringify(previous)) return;
    await adminRequest('/rest/v1/site_settings', {
      method: 'POST',
      body: { id, value },
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  }
  async function saveState(payload, baseline) {
    const old = baseline || {};
    await saveSetting('main', payload.settings || {}, old.settings);
    await saveSetting('faqs', { items: payload.faqs || [] }, { items: old.faqs });
    await saveSetting('seasonal_products', { items: payload.seasonalProducts || [] }, { items: old.seasonalProducts });
    await saveSetting('gallery', { items: payload.gallery || [] }, { items: old.gallery });
    await saveSetting('clients', { items: payload.clients || [] }, { items: old.clients || [] });
    await syncTable('services', payload.services, baseline && baseline.services,
      (row, index) => ({ ...row, position: index }));
    await syncTable('products', (payload.products || []).map(p => ({
        id: p.id, name: p.name, description: p.description, image: p.image, badge: p.badge
      })), (baseline && baseline.products || []).map(p => ({
        id: p.id, name: p.name, description: p.description, image: p.image, badge: p.badge
      })),
      (row, index) => ({ id: row.id, name: row.name, description: row.description, image: row.image, badge: row.badge, position: index }));
    await syncTable('reviews', payload.reviews, baseline && baseline.reviews);
  }
  async function loadReviews() {
    return await adminRequest('/rest/v1/reviews?select=id,name,text,rating,status,date&order=date.desc') || [];
  }
  /* Indica si la cuenta está en la tabla admins (supabase/seguridad.sql). */
  async function isAdmin() {
    try {
      return await adminRequest('/rest/v1/rpc/is_admin', { method: 'POST', body: {} }) === true;
    } catch (err) {
      if (err.status === 404) return true; // seguridad.sql todavía no se ejecutó
      throw err;
    }
  }
  async function uploadImage(file) {
    const token = await validAdminToken();
    const extension = (String(file.name || '').split('.').pop() || 'bin')
      .replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
    const filename = Date.now() + '_' + Math.random().toString(36).slice(2, 9) + '.' + extension;
    const endpoint = base + '/storage/v1/object/' + bucket + '/' + encodeURIComponent(filename);
    const send = authToken => fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: 'Bearer ' + authToken,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: file
    });
    let response = await send(token);
    if (response.status === 401) {
      const fresh = await refreshSession();
      if (fresh) response = await send(fresh);
    }
    if (!response.ok) {
      let message = '';
      try {
        const data = await response.json();
        message = data.message || data.error || '';
      } catch (_) { /* respuesta sin JSON */ }
      throw new Error(message || 'No se pudo subir la imagen (' + response.status + ').');
    }
    return base + '/storage/v1/object/public/' + bucket + '/' + filename;
  }
  async function deleteImage(path) {
    const value = String(path || '').trim();
    const baseUrl = base + '/storage/v1/object/public/' + bucket + '/';
    if (!value.startsWith(baseUrl)) return false;
    const name = decodeURIComponent(value.slice(baseUrl.length));
    if (!name || name.includes('..')) return false;
    const token = await validAdminToken();
    const endpoint = base + '/storage/v1/object/' + bucket + '/' + encodeURIComponent(name);
    const send = authToken => fetch(endpoint, {
      method: 'DELETE',
      headers: { apikey: anonKey, Authorization: 'Bearer ' + authToken }
    });
    let response = await send(token);
    if (response.status === 401) {
      const fresh = await refreshSession();
      if (fresh) response = await send(fresh);
    }
    if (!response.ok && response.status !== 404) {
      let message = '';
      try {
        const data = await response.json();
        message = data.message || data.error || '';
      } catch (_) { /* respuesta sin JSON */ }
      throw new Error(message || 'No se pudo borrar la imagen (' + response.status + ').');
    }
    return true;
  }
  async function updatePassword(current, next) {
    const email = sessionStorage.getItem(EMAIL_KEY);
    if (!email) throw new Error('Vuelve a iniciar sesi├│n para cambiar la contrase├▒a.');
    try {
      await signIn(email, current);
    } catch (_) {
      throw new Error('La contrase├▒a actual no es correcta.');
    }
    await adminRequest('/auth/v1/user', { method: 'PUT', body: { password: next } });
  }
  async function signOut() {
    const token = sessionStorage.getItem(TOKEN_KEY) || '';
    if (!token) return;
    try { await request('/auth/v1/logout', { method: 'POST', token }); } catch (_) { /* sesi├│n ya cerrada */ }
  }
  return {
    enabled,
    ping,
    publicData,
    insertReview,
    loadAdminData,
    loadReviews,
    isAdmin,
    saveState,
    uploadImage,
    deleteImage,
    updatePassword,
    signIn,
    signOut
  };
})();
