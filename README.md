# Imprenta Sanchez - sitio web + panel de administraci?n

Sitio web est?tico para Imprenta Sanchez (HTML/CSS/JS puro, sin frameworks) con panel de administraci?n.

- **Modo recomendado/publicado:** GitHub Pages + Supabase (el panel guarda en la nube).
- **Modo local (opcional):** `INICIAR.bat` levanta un backend local y guarda en `backend/data.json`.

## Links

- Web: https://dannysanchezanccori.github.io/imprenta-sanchez/
- Panel: https://dannysanchezanccori.github.io/imprenta-sanchez/admin/

## C?mo funciona (importante)

- La web p?blica (`index.html`) carga datos en este orden:
  1. **Supabase** (si `js/cloud-config.js` tiene `enabled: true` y credenciales v?lidas)
  2. **Servidor local** (`/api/site`, cuando usas `INICIAR.bat`)
  3. **Respaldo local** `js/data.js` (`window.SITE_DATA_DEFAULT`)
- El panel (`admin/`) en GitHub Pages usa **Supabase Auth** (correo/contrase?a) y escribe directamente en Supabase.
- `js/data.js` es una **copia de respaldo/exportaci?n** para que el sitio funcione aunque Supabase no est? disponible y para poder editar el contenido desde el repo. **No se actualiza solo** cuando guardas desde el panel: hay que ejecutar `exportar-datos`.

## Estructura del proyecto

- `index.html` ? Web p?blica (secciones, estructura y textos base).
- `admin/index.html` ? Panel de administraci?n.
- `css/styles.css` ? Estilos de la web p?blica.
- `css/admin.css` ? Estilos del panel.
- `js/site.js` ? L?gica de la web p?blica (render, carruseles, galer?a, video, FAQs, rese?as, WhatsApp).
- `js/admin.js` ? L?gica del panel (login, CRUD, subida de im?genes, guardado).
- `js/cloud.js` ? Adaptador Supabase (lectura/escritura con API REST + Auth + Storage).
- `js/cloud-config.js` ? Configuraci?n p?blica de Supabase (URL + clave anon/publishable). **No poner claves secretas.**
- `js/data.js` ? **Generado por `exportar-datos.py`**. Respaldo local de datos del sitio.
- `img/` ? Im?genes del repo (logos, fotos, etc.).
- `img/exported/` ? Im?genes descargadas desde Supabase por `exportar-datos.py`.
- `video/` ? Video del hero.
- `backend/server.py` ? Backend local en Python (modo local).
- `backend/server.js` ? Backend local en Node (modo local).
- `backend/data.json` ? Datos del modo local.
- `supabase/setup.sql` ? Estructura/tablas/pol?ticas RLS de Supabase.
- `supabase/seed.sql` ? Datos de ejemplo/semilla para Supabase.
- `exportar-datos.py` ? Exporta datos de Supabase al repo (`js/data.js` + descarga im?genes).
- `exportar-datos.bat` ? Atajo en Windows para ejecutar la exportaci?n.
- `INICIAR.bat` ? Inicia servidor local (prefiere Node, luego Python).
- `CAMBIOS.md` ? Historial resumido de cambios importantes.

## Qu? se edita a mano vs. qu? se genera

### Se puede editar a mano
- Dise?o/estructura: `index.html`, `admin/index.html`, `css/*.css`, `js/site.js`, `js/admin.js`.
- Configuraci?n de conexi?n p?blica: `js/cloud-config.js` (solo URL/anon key p?blica).
- Documentaci?n/SQL: `README.md`, `supabase/*.sql`, `CAMBIOS.md`.
- Im?genes del repo en `img/` (si las agregas manualmente).

### Se genera / se actualiza con herramientas
- `js/data.js` ? **generado por** `python exportar-datos.py` (o `exportar-datos.bat`).
- `img/exported/*` ? descargado por `exportar-datos.py`.
- `backend/data.json` ? lo actualiza el backend local cuando usas el panel en modo local.

## C?mo actualizar el repo despu?s de cambios en el panel (Supabase)

Cuando hagas cambios en https://dannysanchezanccori.github.io/imprenta-sanchez/admin/ (textos, servicios, productos, fotos, etc.), los cambios quedan en **Supabase**. Para que tambi?n queden respaldados en el repo (y para edici?n manual sin panel/Supabase):

1. Abre una terminal en la carpeta del proyecto.
2. Ejecuta:
   - Windows: doble clic en `exportar-datos.bat`
   - o manual: `python exportar-datos.py`
3. El script:
   - lee datos desde Supabase (`js/cloud-config.js`)
   - descarga im?genes referenciadas a `img/exported/`
   - regenera `js/data.js` con rutas locales
4. Revisa cambios (`git status` / diff) y haz commit + push a `main`.
5. GitHub Pages se actualiza en 1-2 minutos (recarga con Ctrl+F5).

## Publicar en GitHub Pages

1. El repo debe tener estos archivos en la rama `main` (ra?z del sitio).
2. En GitHub: **Settings > Pages > Build and deployment**.
3. Source: **Deploy from a branch**.
4. Branch: **main** / carpeta **/(root)**.
5. Guarda y espera a que se publique.

## Supabase (resumen)

- `js/cloud-config.js` usa la **clave p?blica** (`anon`/publishable). Es normal que est? en frontend.
- **Nunca** subir claves secretas (`service_role`, `sb_secret_...`).
- La seguridad real depende de RLS/policies en `supabase/setup.sql` y de usuarios de Supabase Auth.
- Tablas usadas:
  - `site_settings` (incluye filas `main`, `faqs`, `seasonal_products`, `gallery` dentro de `value` JSONB)
  - `services`
  - `products`
  - `reviews`
- Storage:
  - bucket p?blico `imagenes` (subidas desde panel)

## Modo local (opcional)

1. Ejecuta `INICIAR.bat`.
2. Abre `http://localhost:3000/` y `http://localhost:3000/admin`.
3. El backend local guarda en `backend/data.json` y genera `js/data.js`.

Nota: el modo publicado (GitHub Pages) usa Supabase, no el backend local.

## Notas de mantenimiento

- Si agregas una nueva secci?n administrable en Supabase, actualiza tambi?n:
  - `js/cloud.js` (load/save/normalizaci?n)
  - `js/admin.js` y `admin/index.html` (UI)
  - `js/site.js` y `index.html` (render p?blico)
  - `js/data.js` (v?a `exportar-datos.py`)
  - `backend/server.py` y `backend/server.js` (paridad modo local)
  - `supabase/setup.sql` / `README.md`
