/* ==========================================================================
   IMPRENTA SANCHEZ — Dibujos de la marca (web y panel)
   --------------------------------------------------------------------------
   Uso en HTML:  <svg class="art"><use href="#a-libro"/></svg>
   Uso en JS:    art('libro')   ·   artFor('Tarjetas personales', 'tarjeta')
   Todos usan los colores del logo. Se insertan en la página para que también
   funcionen al abrir index.html con doble clic.
   ========================================================================== */

'use strict';

const ART = {
  printy: '<path d="M20 22V6h24v16" fill="#fff"/><path d="M26 11h5" stroke="#00aeef"/><path d="M34 11h4" stroke="#ec008c"/><path d="M26 16h12" stroke="#ffd400"/><path d="M8 34H4v8M56 34h4v-8" fill="none"/><rect x="8" y="20" width="48" height="30" rx="10" fill="#1583d0"/><rect x="14" y="25" width="36" height="16" rx="8" fill="#06294a"/><path d="M24 31v3M40 31v3" stroke="#7fe0ff" stroke-width="4"/><path d="M29 35q3 3 6 0" stroke="#7fe0ff" fill="none"/><path d="M18 46h28v12H18z" fill="#fff"/><path d="M23 52h10" stroke="#f0322f"/><circle cx="51" cy="45" r="1.6" fill="#ffd400" stroke="none"/>',
  impresora: '<path d="M18 24V8h28v16" fill="#fff"/><path d="M24 15h16" stroke="#00aeef"/><rect x="8" y="22" width="48" height="26" rx="7" fill="#1583d0"/><path d="M17 38h30v18H17z" fill="#fff"/><path d="M23 45h18" stroke="#f0322f"/><path d="M23 51h11"/><circle cx="48" cy="30" r="2.4" fill="#ffd400"/>',
  prensa: '<rect x="7" y="26" width="50" height="24" rx="7" fill="#1583d0"/><circle cx="21" cy="22" r="11" fill="#7fd4f7"/><circle cx="43" cy="22" r="11" fill="#f0322f"/><circle cx="21" cy="22" r="3.5" fill="#fff"/><circle cx="43" cy="22" r="3.5" fill="#fff"/><path d="M15 42h34v15H15z" fill="#fff"/><path d="M21 48h9" stroke="#ec008c"/><path d="M35 48h8" stroke="#00aeef"/><path d="M21 53h16" stroke="#ffd400"/>',
  volante: '<rect x="25" y="9" width="28" height="38" rx="4" transform="rotate(12 39 28)" fill="#ffd400"/><rect x="11" y="13" width="30" height="42" rx="4" transform="rotate(-7 26 34)" fill="#fff"/><path d="m15 20 21-3 1 12-21 3z" fill="#7fd4f7"/><path d="m18 39 19-2" stroke="#f0322f"/><path d="m19 46 12-1.500"/>',
  diseno: '<rect x="6" y="9" width="46" height="34" rx="6" fill="#1583d0"/><rect x="12" y="15" width="34" height="22" rx="2" fill="#fff"/><circle cx="21" cy="25" r="5" fill="#ec008c"/><path d="m28 33 6-12 7 12z" fill="#ffd400"/><path d="M29 43v9M19 54h20" fill="none"/><path d="m40 50 14-20 6 4-14 20-7 3z" fill="#f0322f"/>',
  talonario: '<path d="M18 14h36v44H18z" fill="#ffd400"/><rect x="10" y="8" width="36" height="46" rx="4" fill="#fff"/><path d="M10 12a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v8H10z" fill="#f0322f"/><path d="M17 29h22M17 36h22"/><path d="M17 45h9" stroke="#00aeef"/><path d="M34 45h5" stroke="#ec008c"/>',
  afiche: '<rect x="12" y="7" width="40" height="50" rx="5" fill="#7fd4f7"/><circle cx="41" cy="19" r="5" fill="#ffd400"/><path d="m12 42 12-17 8 10 6-7 14 14v10a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="#1583d0"/><path d="M20 49h24" stroke="#fff"/>',
  libro: '<path d="M14 10h32a6 6 0 0 1 6 6v36H18a6 6 0 0 1-6-6V12a2 2 0 0 1 2-2z" fill="#1583d0"/><path d="M52 44H18a6 6 0 0 0 0 12h34z" fill="#fff"/><path d="M20 50h26" stroke="#7fd4f7"/><path d="M36 10v18l5-4 5 4V10z" fill="#f0322f"/><path d="M20 20h9M20 27h9" stroke="#ffd400"/>',
  tarjeta: '<rect x="17" y="12" width="40" height="26" rx="5" transform="rotate(8 37 25)" fill="#f0322f"/><rect x="7" y="23" width="44" height="29" rx="5" fill="#fff"/><circle cx="18" cy="34" r="5.500" fill="#1583d0"/><path d="M29 32h15"/><path d="M29 39h9" stroke="#00aeef"/><path d="M14 46h7" stroke="#ec008c"/><path d="M25 46h7" stroke="#ffd400"/>',
  etiqueta: '<path d="M34 7a25 25 0 1 0 23 23z" fill="#ffd400"/><path d="M34 7c0 16 7 23 23 23z" fill="#fff"/><path d="m27 25 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#f0322f"/>',
  carpeta: '<path d="M7 18a5 5 0 0 1 5-5h13l6 7h21a5 5 0 0 1 5 5v25a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#1583d0"/><path d="M15 25h34v14H15z" fill="#fff"/><path d="M21 31h16" stroke="#ec008c"/><path d="M7 36h50v14a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#ffd400"/>',
  carta: '<path d="M14 7h26l11 11v39H14z" fill="#fff"/><path d="M40 7v11h11z" fill="#7fd4f7"/><circle cx="23" cy="19" r="4" fill="#f0322f"/><path d="M22 30h21M22 37h21M22 44h13"/><path d="M14 52h37v5H14z" fill="#1583d0"/>',
  calendario: '<rect x="8" y="12" width="48" height="44" rx="7" fill="#fff"/><path d="M8 19a7 7 0 0 1 7-7h34a7 7 0 0 1 7 7v7H8z" fill="#f0322f"/><path d="M20 7v10M44 7v10"/><path d="M18 35h4M30 35h4M42 35h4M18 46h4" stroke="#1583d0" stroke-width="5"/><path d="M30 46h4" stroke="#ffd400" stroke-width="5"/>',
  chat: '<path d="M10 9h32a6 6 0 0 1 6 6v17a6 6 0 0 1-6 6H24L13 47v-9h-3a6 6 0 0 1-6-6V15a6 6 0 0 1 6-6z" fill="#1583d0"/><path d="M16 24h.1M26 24h.1M36 24h.1" stroke="#fff" stroke-width="5"/><path d="M34 44h-4m18-20h6a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-1v8l-10-8h-7a6 6 0 0 1-6-6" fill="#ffd400"/>',
  detalles: '<path d="M12 8h29v40H12z" fill="#fff"/><path d="M19 17h15" stroke="#00aeef"/><path d="M19 25h15" stroke="#ec008c"/><path d="M6 44h40v13H6z" fill="#ffd400"/><path d="M14 44v5M22 44v7M30 44v5M38 44v7"/><path d="m42 36 11-24 7 3-11 24-7 5z" fill="#f0322f"/>',
  cotiza: '<path d="M12 7h27l11 11v37H12z" fill="#fff"/><path d="M39 7v11h11z" fill="#7fd4f7"/><path d="M20 24h20M20 32h16"/><path d="M20 40h9" stroke="#ec008c"/><circle cx="46" cy="46" r="12" fill="#1583d0"/><path d="m40 46 4 5 8-9" stroke="#fff" stroke-width="3.500" fill="none"/>',
  entrega: '<path d="m32 8 24 11v26L32 57 8 45V19z" fill="#ffd400"/><path d="m8 19 24 11 24-11L32 8z" fill="#fff"/><path d="M32 30v27"/><path d="m20 13.500 24 11V36l-6-3-5 2" fill="#f0322f"/>',
  medalla: '<path d="m20 6 9 20h-9L10 9zM44 6l-9 20h9L54 9z" fill="#1583d0"/><circle cx="32" cy="40" r="18" fill="#ffd400"/><path d="m32 29 3.400 7 7.600 1-5.500 5.300 1.300 7.700-6.800-3.600-6.800 3.600 1.300-7.700L21 37l7.600-1z" fill="#fff"/>',
  asesoria: '<path d="M10 57c1-12 9-18 22-18s21 6 22 18z" fill="#1583d0"/><path d="m26 40 6 8 6-8" fill="#fff"/><circle cx="32" cy="24" r="13" fill="#ffe0c2"/><path d="M19 22c0-9 5-14 13-14s13 5 13 14c-8 0-13-2-16-6-2 4-5 6-10 6z" fill="#06294a"/><path d="M17 27v-4a15 15 0 0 1 30 0v4" fill="none"/><rect x="13" y="22" width="7" height="11" rx="3.500" fill="#f0322f"/><rect x="44" y="22" width="7" height="11" rx="3.500" fill="#f0322f"/><path d="M28 30q4 3 8 0" fill="none"/>',
  precision: '<circle cx="32" cy="32" r="21" fill="#fff"/><path d="M32 11a21 21 0 0 1 21 21H32z" fill="#00aeef"/><path d="M53 32a21 21 0 0 1-21 21V32z" fill="#ffd400"/><path d="M32 53a21 21 0 0 1-21-21h21z" fill="#ec008c"/><circle cx="32" cy="32" r="8" fill="#fff"/><path d="M32 4v56M4 32h56"/>',
  reloj: '<circle cx="32" cy="34" r="23" fill="#7fd4f7"/><circle cx="32" cy="34" r="16" fill="#fff"/><path d="M32 24v10l7 5" stroke="#f0322f" stroke-width="3.500" fill="none"/><path d="M26 6h12M32 6v5M51 13l4 4"/>',
  corazon: '<path d="M32 55C16 44 7 35 7 24A12 12 0 0 1 32 18a12 12 0 0 1 25 6c0 11-9 20-25 31z" fill="#f0322f"/><path d="M16 24c0-4 2-6 5-7" stroke="#fff" stroke-width="3.500" fill="none"/>',
  estrella: '<path d="m32 6 8 17 18 2-13 13 3 19-16-9-16 9 3-19L6 25l18-2z" fill="#ffd400"/><path d="M26 32v2M38 32v2" stroke-width="3.500"/><path d="M27 40q5 4 10 0" fill="none"/>',
  pregunta: '<path d="M14 8h36a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H34L20 58V46h-6a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8z" fill="#ffd400"/><path d="M26 21a6.500 6.500 0 1 1 9 6c-2 1-3 2.500-3 4.500" stroke="#f0322f" stroke-width="4" fill="none"/><path d="M32 38h.1" stroke="#f0322f" stroke-width="5"/>',
  mapa: '<path d="m6 24 17-7 18 7 17-7v33l-17 7-18-7-17 7z" fill="#7fd4f7"/><path d="M23 17v33M41 24v33"/><path d="M32 42S19 30 19 20a13 13 0 0 1 26 0c0 10-13 22-13 22z" fill="#f0322f"/><circle cx="32" cy="20" r="5" fill="#fff"/>',
  correo: '<rect x="6" y="14" width="52" height="38" rx="7" fill="#fff"/><path d="m8 19 24 18 24-18" fill="#ffd400"/><circle cx="52" cy="15" r="7" fill="#f0322f"/>',
  galeria: '<rect x="16" y="8" width="42" height="34" rx="5" fill="#ffd400"/><rect x="6" y="18" width="44" height="37" rx="5" fill="#fff"/><path d="m11 49 11-14 8 8 5-5 10 11z" fill="#1583d0"/><circle cx="36" cy="28" r="4" fill="#f0322f"/>',
  tienda: '<path d="M11 28h42v28H11z" fill="#fff"/><path d="M8 28 13 9h38l5 19a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" fill="#f0322f"/><path d="M20 28 23 9h9v19a6 6 0 0 1-12 0zM44 28 41 9h10l5 19a6 6 0 0 1-12 0z" fill="#fff"/><path d="M34 40h12v16H34z" fill="#1583d0"/><path d="M17 40h11v9H17z" fill="#7fd4f7"/>',
  panel: '<rect x="7" y="9" width="23" height="27" rx="5" fill="#1583d0"/><rect x="35" y="9" width="22" height="17" rx="5" fill="#ffd400"/><rect x="35" y="31" width="22" height="25" rx="5" fill="#f0322f"/><rect x="7" y="41" width="23" height="15" rx="5" fill="#7fd4f7"/>',
  candado: '<path d="M20 30V19a12 12 0 0 1 24 0v11" fill="none" stroke-width="4"/><rect x="11" y="28" width="42" height="29" rx="8" fill="#ffd400"/><circle cx="32" cy="40" r="4" fill="#f0322f"/><path d="M32 44v6"/>',
  capas: '<path d="m32 31 25 12-25 13L7 43z" fill="#ec008c"/><path d="m32 20 25 12-25 13L7 32z" fill="#ffd400"/><path d="m32 8 25 12-25 13L7 20z" fill="#7fd4f7"/>',
  avion: '<path d="M6 30 58 8 44 54 28 40z" fill="#fff"/><path d="M58 8 28 40v15l7-9" fill="#7fd4f7"/>',
  empresa: '<path d="M37 26h18v31H37z" fill="#ffd400"/><path d="M10 9h28v48H10z" fill="#1583d0"/><path d="M18 18h4M27 18h4M18 27h4M27 27h4M18 36h4M27 36h4" stroke="#fff" stroke-width="4.500"/><path d="M20 45h9v12h-9z" fill="#f0322f"/><path d="M46 35h2M46 44h2" stroke-width="4"/><path d="M5 57h54"/>',
  camion: '<path d="M5 15h34v31H5z" fill="#1583d0"/><path d="M39 25h11l9 11v10H39z" fill="#ffd400"/><path d="M45 31h4l4 5h-8z" fill="#fff"/><path d="M13 25h15M13 33h9" stroke="#fff"/><circle cx="18" cy="48" r="6.500" fill="#fff"/><circle cx="47" cy="48" r="6.500" fill="#fff"/>',
  gotas: '<path d="M22 8s13 15 13 24a13 13 0 0 1-26 0C9 23 22 8 22 8z" fill="#00aeef"/><path d="M46 26s10 11 10 18a10 10 0 0 1-20 0c0-7 10-18 10-18z" fill="#ec008c"/><path d="M16 33a6 6 0 0 0 5 6" stroke="#fff" fill="none"/>'
};

(function insertArt() {
  const holder = document.createElement('div');
  holder.hidden = true;
  holder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg">' + Object.keys(ART).map(name =>
    '<symbol id="a-' + name + '" viewBox="0 0 64 64"><g stroke="var(--art-line, #06294a)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' + ART[name] + '</g></symbol>').join('') + '</svg>';
  document.body.prepend(holder);
})();

function art(name) {
  return '<svg class="art" viewBox="0 0 64 64" aria-hidden="true"><use href="#a-' + (ART[name] ? name : 'impresora') + '"/></svg>';
}

/* Elige el dibujo según el nombre; si no lo reconoce, usa el icono elegido. */
function artFor(name, icon) {
  const text = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const rules = [
    [/disen/, 'diseno'], [/tarjeta/, 'tarjeta'], [/volante|flyer|triptico|diptico/, 'volante'],
    [/afiche|poster/, 'afiche'], [/talonario|comprobante|recibo|boleta|factura/, 'talonario'],
    [/libro|empast|revista|catalogo|tesis|anillad/, 'libro'], [/sticker|etiqueta|adhesiv/, 'etiqueta'],
    [/folder|carpeta/, 'carpeta'], [/membret|sobre|hoja/, 'carta'], [/almanaque|calendario|agenda/, 'calendario'],
    [/offset/, 'prensa']
  ];
  const match = rules.find(rule => rule[0].test(text));
  const byIcon = { digital: 'impresora', offset: 'prensa', tarjeta: 'tarjeta', volante: 'volante', etiqueta: 'etiqueta', afiche: 'afiche', laminado: 'capas' };
  return art(match ? match[1] : byIcon[icon] || 'impresora');
}
