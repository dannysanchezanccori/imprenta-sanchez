-- Datos iniciales de Imprenta Sanchez para Supabase.
-- Se ejecuta después de setup.sql. on conflict do nothing: no sobrescribe cambios posteriores.

insert into public.site_settings (id, value) values
  ('main', '{"brand": "Imprenta Sanchez", "slogan": "Tu idea, impresa con excelencia.", "whatsapp": "984508211", "email": "imprentasannchez@gmail.com", "address": "Tres Cruces de Oro 486 – Centro Comercial La Frontera, Int. 104", "hours": "Lunes a viernes, 9:00 a.m. – 7:00 p.m. · Sábados, 9:00 a.m. – 1:00 p.m.", "facebook": "", "instagram": "", "tiktok": ""}'::jsonb)
on conflict (id) do nothing;

-- Preguntas frecuentes: se guardan en site_settings para no necesitar otra tabla.
-- Si la fila no existe, la web usa las preguntas incluidas en js/data.js.
insert into public.site_settings (id, value) values
  ('faqs', '{"items": [{"id": "faq-pedido", "question": "¿Cómo puedo hacer un pedido?", "answer": "Elige el producto en «Arma tu pedido», indica la cantidad y los detalles, y envía el resumen por WhatsApp. También puedes escribirnos directamente y te ayudamos a cotizar."}, {"id": "faq-archivo", "question": "¿Qué archivo debo enviar para imprimir?", "answer": "Lo ideal es un PDF, JPG o PNG en alta resolución (300 dpi) y con los márgenes de seguridad incluidos. Si tu diseño está en otro formato, escríbenos y lo revisamos antes de imprimir."}, {"id": "faq-cantidad", "question": "¿Trabajan cantidades pequeñas?", "answer": "Sí. En impresión digital podemos hacer tirajes cortos. Para offset y trabajos de gran formato, el mínimo depende del producto y del acabado; consúltanos y te damos la opción que más te convenga."}, {"id": "faq-tiempo", "question": "¿Cuánto tarda un pedido?", "answer": "Depende del producto, la cantidad y los acabados. Los trabajos digitales suelen estar listos en pocos días hábiles; los de gran formato y offset se coordinan al confirmar el pedido."}, {"id": "faq-recojo", "question": "¿Puedo recoger mi pedido en el local?", "answer": "Sí. Coordinamos el recojo en nuestro local. Si necesitas envío o delivery, escríbenos por WhatsApp con tu ubicación y revisamos la mejor opción."}, {"id": "faq-cotizacion", "question": "¿Cómo pido una cotización?", "answer": "Completa el configurador de pedido o escríbenos por WhatsApp con el producto, la cantidad, las medidas, el material y la fecha en que lo necesitas. La cotización no tiene ningún compromiso."}]}'::jsonb)
on conflict (id) do nothing;

insert into public.services (id, title, description, icon, image, position) values
  ('srv-digital', 'Impresión digital', 'Pedidos rápidos, colores nítidos y acabados profesionales para cantidades pequeñas y medianas.', 'digital', 'img/volante_2.webp', 0),
  ('srv-offset', 'Impresión offset', 'Máxima calidad y rendimiento para tirajes grandes con tonos consistentes en cada hoja.', 'offset', '', 1),
  ('srv-tarjetas', 'Tarjetas de presentación', 'Diseños con laminado, mate o brillo que dejan una impresión duradera.', 'tarjeta', 'img/tajetas_servicios.webp', 2),
  ('srv-volantes', 'Volantes y flyers', 'Difunde tus promociones con piezas livianas, coloridas y listas para repartir.', 'volante', 'img/volante_servicios.webp', 3),
  ('srv-banners', 'Banners y afiches', 'Formatos grandes para ferias, locales y campañas que se ven desde lejos.', 'banner', '', 4),
  ('srv-sellos', 'Sellos y etiquetas', 'Identidad, empaque y presentación con sellos personalizados y etiquetas adhesivas.', 'sello', '', 5)
on conflict (id) do nothing;

insert into public.products (id, name, description, image, badge, position) values
  ('prod-tarjetas', 'Tarjetas de presentación', 'Couché 300 g con laminado mate o brillo. El detalle que eleva tu marca.', 'img/tajetas_servicios.webp', 'Más vendido', 0),
  ('prod-volantes', 'Volantes promocionales', 'A todo color, papel bond o couché, en los tamaños que tu campaña necesita.', 'img/volante_servicios.webp', 'A todo color', 1),
  ('prod-banner', 'Banners de gran formato', 'Lonas y lonas frontón resistentes para interior y exterior.', 'img/producto-banner.svg', 'Gran formato', 2),
  ('prod-sello', 'Sellos personalizados', 'Sellos de madera o automáticos con tu logo, nombre o mensaje.', 'img/producto-sello.svg', 'Personalizado', 3),
  ('prod-etiquetas', 'Etiquetas adhesivas', 'Rollos o láminas troqueladas para empaques, productos y eventos.', 'img/producto-etiquetas.svg', 'Nuevo', 4),
  ('prod-afiche', 'Afiches y pósters', 'Alta definición y acabados que hacen destacar cada aviso.', 'img/producto-afiche.svg', 'Alta definición', 5)
on conflict (id) do nothing;

insert into public.reviews (id, name, text, rating, status, date) values
  ('demo-1', 'María R.', 'El acabado de las tarjetas quedó increíble y el tiempo de entrega fue muy puntual. Volveremos a pedir.', 5, 'approved', '2026-09-12T10:00:00.000Z'::timestamptz),
  ('demo-2', 'Carlos M.', 'Buena atención, colores muy fieles al diseño y precios justos. Recomiendo la imprenta.', 5, 'approved', '2026-10-03T15:30:00.000Z'::timestamptz)
on conflict (id) do nothing;

-- No se copia la credencial local: el acceso en la nube se crea en Supabase Auth.
