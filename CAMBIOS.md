# CAMBIOS

Historial resumido de cambios importantes del proyecto (web p?blica + panel + datos).

## 2026-04-10
- Se cre? `exportar-datos.py` y `exportar-datos.bat` para exportar datos desde Supabase al repo.
- `js/data.js` se regener? como respaldo completo y v?lido desde Supabase (settings, services, products, reviews, faqs, seasonalProducts, gallery).
- Las im?genes referenciadas por los datos se descargaron a `img/exported/` y `js/data.js` pas? a usar rutas locales del repo.
- Se actualiz? `README.md` con la estructura real del proyecto, flujo de edici?n y publicaci?n en GitHub Pages.
- Se actualiz? `supabase/setup.sql` con notas de las filas usadas en `site_settings` (`main`, `faqs`, `seasonal_products`, `gallery`).
- Se corrigi? `backend/server.js` para soportar `gallery` (paridad con `backend/server.py` y `js/cloud.js`).
- Revisi?n de seguridad: no se encontraron claves `service_role` ni `sb_secret_...` en el repo; se mantiene solo la clave p?blica en `js/cloud-config.js`.

## 2026-04-09
- Ajustes de UI en la secci?n Nosotros/valores (iconos grandes, sin cuadros, distribuci?n responsive).
- Correcciones de texto/codificaci?n (mojibake) en p?ginas y panel.

## 2026-04-08
- Restauraci?n/optimizaci?n del video del hero en desktop (sin cargarlo en m?vil/ahorro de datos/reduced motion).
- Unificaci?n de ?Nosotros? + ?Ubicaci?n? en una sola secci?n.
- Se agreg? secci?n ?Galer?a de trabajos? (web p?blica + panel admin + almacenamiento en settings/cloud/local).
- Se agregaron decoraciones visuales de imprenta y ajustes de layout.

## Cambios previos (resumen)
- Productos de temporada administrables desde panel (toggle + etiqueta) y visibles en web.
- FAQs editables desde panel (`site_settings`/fallback local).
- Carruseles con autoavance (2.5s) y pausa por interacci?n.
- Hero con collage administrable (3 fotos).
- Ajustes de branding, contacto, WhatsApp y contenido general del sitio.
