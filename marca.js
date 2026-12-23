/* Identidad de Mis Quincenas. Todo se dibuja con código, solo para esta app.
   Idea: el papel de seguridad. Las tramas de líneas de los billetes y títulos valor (guilloché)
   se calculan aquí y cambian con cada quincena; el isotipo es un calendario partido en dos quincenas con el signo pesos. */
const Marca = (() => {
  const n2 = n => Math.round(n * 10) / 10;
  const semilla = t => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; }; };
  const memo = {};

  /* Roseta: curvas cerradas entrelazadas. La semilla decide pétalos y profundidad. */
  function curvasDe(clave, r, curvas) {
    const k = clave + '|' + r + '|' + curvas; if (memo[k]) return memo[k];
    const az = semilla(clave), p = 7 + Math.floor(az() * 6), q = p * 2 + 1 + Math.floor(az() * 4), a = .2 + az() * .1, b = .07 + az() * .05, giro = az() * Math.PI, out = [];
    for (const [radio, cs] of [[r, curvas], [r * .46, Math.round(curvas * .6)]]) for (let c = 0; c < cs; c++) {
      const f = c / cs * Math.PI * 2; let s = '';
      for (let i = 0; i <= 200; i++) { const t = i / 200 * Math.PI * 2, x = radio * (1 - a - b + a * Math.sin(p * t + f) + b * Math.cos(q * t - f)); s += (i ? 'L' : 'M') + n2(x * Math.cos(t + giro)) + ' ' + n2(x * Math.sin(t + giro)); }
      out.push(s + 'Z');
    }
    return memo[k] = out;
  }
  const trazo = (d, op) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width=".55" vector-effect="non-scaling-stroke"${op ? ` opacity="${op}"` : ''}/>`;
  const roseta = (clave, r = 100, curvas = 12) => trazo(curvasDe(clave, r, curvas).join(''));
  /* Roseta que se llena de abajo hacia arriba con lo ahorrado (avance de 0 a 1) */
  let nClip = 0;
  const rosetaAvance = (clave, r, avance) => { const d = curvasDe(clave, r, 16).join(''), a = Math.max(0, Math.min(avance, 1)), id = 'rav' + (++nClip), y = n2(r - 2 * r * a);
    return `<clipPath id="${id}"><rect x="${-r - 2}" y="${y}" width="${2 * r + 4}" height="${2 * r + 4}"/></clipPath>${trazo(d, .22)}<g clip-path="url(#${id})">${trazo(d).replace('stroke-width=".55"', 'stroke-width="1.15"')}</g>${a > 0 && a < 1 ? `<path d="M${-r} ${y}H${r}" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}`; };
  /* Cenefa: ondas entrelazadas a lo largo */
  function cenefa(clave, w, h, curvas = 9) {
    const az = semilla(clave), f1 = 5 + Math.floor(az() * 4); let d = '';
    for (let c = 0; c < curvas; c++) { const f = c / curvas * Math.PI * 2; for (let i = 0; i <= 160; i++) { const t = i / 160; d += (i ? 'L' : 'M') + n2(t * w) + ' ' + n2(h / 2 + h * .46 * Math.sin(f1 * Math.PI * 2 * t + f) * Math.cos(Math.PI * 2 * t * 2 + f / 2)); } }
    return `<path d="${d}" fill="none" stroke="currentColor" stroke-width=".6"/>`;
  }
  /* Isotipo: un calendario partido en dos quincenas. El espacio entre las dos hojas es la barra del signo pesos. */
  const ESE = 'M63.8 47.5C63.3 40.8 58.2 37.5 50 37.5C41.5 37.5 36.3 41.2 36.3 47.2C36.3 53.7 42.8 55.3 50 57C57.2 58.7 63.7 60.3 63.7 66.8C63.7 72.8 58.5 76.5 50 76.5C41.8 76.5 36.7 73.2 36.2 66.5';
  let nIso = 0;
  const isotipo = (a, b) => { const id = 'iso' + (++nIso); return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><path d="${ESE}" fill="none" stroke="#000" stroke-width="8.2"/><rect x="25.5" y="5" width="13" height="23" rx="6.5" fill="#000"/><rect x="61.5" y="5" width="13" height="23" rx="6.5" fill="#000"/></mask><g mask="url(#${id})"><path d="M47.4 16V94H24a11 11 0 0 1-11-11V27a11 11 0 0 1 11-11z" fill="${a}"/><path d="M52.6 16H76a11 11 0 0 1 11 11V83a11 11 0 0 1-11 11H52.6z" fill="${b}"/></g><rect x="28.5" y="7" width="7" height="17.5" rx="3.5" fill="${a}"/><rect x="64.5" y="7" width="7" height="17.5" rx="3.5" fill="${b}"/>`; };
  const logo = `<svg viewBox="0 0 100 100" aria-hidden="true">${isotipo('var(--jade)', 'currentColor')}</svg>`;

  /* Íconos propios: trazo de tinta y un bloque de color (.f) */
  const I = {
    casa: '<path class="f" d="M10 14h4v6h-4z"/><path d="M4 11.2 12 5l8 6.2V20H4z"/>',
    rayo: '<path class="f" d="M13 3 6 13h5l-1 8 8-11h-5.5z"/><path d="M13 3 6 13h5l-1 8 8-11h-5.5z"/>',
    wifi: '<circle class="f" cx="12" cy="17.6" r="2.4"/><path d="M4 10.2a11.6 11.6 0 0 1 16 0M7.2 13.8a7 7 0 0 1 9.6 0"/><circle cx="12" cy="17.6" r="1"/>',
    canasta: '<path class="f" d="M4 10h16l-1.6 9.5H5.6z"/><path d="M4 10h16l-1.6 9.5H5.6zM8 10l3-5.5M16 10l-3-5.5M12 13v3.5"/>',
    bus: '<path class="f" d="M5 4.5h14V11H5z"/><path d="M6.5 4.5h11A1.5 1.5 0 0 1 19 6v11.5H5V6a1.5 1.5 0 0 1 1.5-1.5zM5 11h14M7.5 17.5V20M16.5 17.5V20M8 14.3h1.5M14.5 14.3H16"/>',
    boleta: '<path class="f" d="M14 7h6v3.4a1.7 1.7 0 0 0 0 3.2V17h-6z"/><path d="M4 7h16v3.4a1.7 1.7 0 0 0 0 3.2V17H4v-3.4a1.7 1.7 0 0 0 0-3.2zM14 9.5v1.2M14 13.3v1.2"/>',
    cruz: '<path class="f" d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/><path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>',
    documento: '<path class="f" d="M6 14h12v7H6z"/><path d="M6 3h8.5L18 6.5V21H6zM9 9.5h6M9 13h6M9 16.5h3.5"/>',
    paraguas: '<path class="f" d="M3.5 12.5a8.5 8.5 0 0 1 17 0z"/><path d="M3.5 12.5a8.5 8.5 0 0 1 17 0zM12 12.5V18a2.2 2.2 0 0 0 4.4 0M12 2.8V4"/>',
    maleta: '<path class="f" d="M9 8h6v12H9z"/><path d="M5.5 8h13A1.5 1.5 0 0 1 20 9.5V18.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5V9.5A1.5 1.5 0 0 1 5.5 8zM9 20V5h6v15"/>',
    llave: '<circle class="f" cx="8" cy="12" r="4.2"/><circle cx="8" cy="12" r="4.2"/><path d="M12.2 12H20.5v3.5M16.8 12v2.5"/>',
    carro: '<path class="f" d="M4 12h16v5H4z"/><path d="M4 17v-5l2.2-5h11.6L20 12v5zM4 12h16M6.5 17v2M17.5 17v2M7.3 14.6h1.2M15.5 14.6h1.2"/>',
    billete: '<circle class="f" cx="12" cy="12" r="3"/><path d="M3 6.5h18v11H3zM6 9.5v5M18 9.5v5"/><circle cx="12" cy="12" r="3"/>',
    escudo: '<path class="f" d="M12 3v18c-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/>',
    personas: '<path class="f" d="M3 19.5c0-3.3 2.5-5.5 5.7-5.5s5.7 2.2 5.7 5.5z"/><circle cx="8.7" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.5-5.5 5.7-5.5s5.7 2.2 5.7 5.5zM14.8 5.3a3 3 0 0 1 0 5.6M16.5 14.4c2.6.5 4.5 2.4 4.5 5.1"/>',
    persona: '<path class="f" d="M4.5 20.5c0-3.9 3.3-6.5 7.5-6.5s7.5 2.6 7.5 6.5z"/><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c0-3.9 3.3-6.5 7.5-6.5s7.5 2.6 7.5 6.5z"/>',
    libro: '<path class="f" d="M5 4h4v16H5z"/><path d="M5 4h14v16H5zM9 4v16M12.5 8.5h3.5"/>',
    etiqueta: '<path class="f" d="M12.5 4 20 11.5 11.5 20 4 12.5z"/><path d="M4 4h8.5L20 11.5 11.5 20 4 12.5z"/><circle cx="8.3" cy="8.3" r="1.2"/>',
    bandera: '<path class="f" d="M6 4h12.5l-3 4 3 4H6z"/><path d="M6 21V4h12.5l-3 4 3 4H6"/>',
    barras: '<path class="f" d="M10 4.5h4V20h-4z"/><path d="M4 12h4v8H4zM10 4.5h4V20h-4zM16 9h4v11h-4z"/>',
    lista: '<path class="f" d="M4 4h16v5H4z"/><path d="M4 4h16v16H4zM4 9h16M8 13h8M8 16.5h5"/>',
    telefono: '<path class="f" d="M7 3h10v11H7z"/><path d="M8.5 3h7A1.5 1.5 0 0 1 17 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5v-15A1.5 1.5 0 0 1 8.5 3zM7 14h10M11 17.7h2"/>',
    archivo: '<path class="f" d="M3 4h18v4H3z"/><path d="M3 4h18v4H3zM4.5 8v12h15V8M10 12h4"/>',
    check: '<path d="M5.5 12.5 10 17l8.5-9.5"/>',
    entra: '<path class="f" d="M4 14h16v6H4z"/><path d="M4 14v6h16v-6M12 3.5V15M7.5 10.5 12 15l4.5-4.5"/>',
    sale: '<path class="f" d="M4 14h16v6H4z"/><path d="M4 14v6h16v-6M12 15V3.5M7.5 8 12 3.5 16.5 8"/>',
    mensaje: '<path class="f" d="M4 5h16v5H4z"/><path d="M4 5h16v11h-8l-4.5 4v-4H4zM8 9h8M8 12.3h5"/>',
    presta: '<path class="f" d="M3 14h5v7H3z"/><path d="M3 14h5v7H3zM8 15.5h4.5c1.5 0 2.5 1 2.5 2.3H11M15 17.5l4-2c1.2-.5 2.5.8 1.6 1.9L15.5 21H8M14 3.5h6v6M20 3.5l-7.5 7.5"/>',
    balanza: '<path class="f" d="M2.5 13h7a3.5 3.5 0 0 1-7 0zM14.5 13h7a3.5 3.5 0 0 1-7 0z"/><path d="M12 4v16M8 20h8M5 7h14M6 7l-3.5 6h7zM18 7l-3.5 6h7zM2.5 13a3.5 3.5 0 0 0 7 0M14.5 13a3.5 3.5 0 0 0 7 0"/>',
    bolsa: '<path class="f" d="M5 14h14l.6 6.5H4.4z"/><path d="M6 8h12l1.6 12.5H4.4zM9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    camara: '<path class="f" d="M12 9.8a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.4"/>'
  };
  const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k] || I.etiqueta}</svg>`;
  const ficha = (k, tono) => `<span class="ficha t-${tono || 'gasto'}">${ic(k)}</span>`;

  const NOMBRES = [[/impuesto|reserva|dian|segur(o|idad)/, 'escudo'], [/emergencia|colchon|imprevist/, 'paraguas'], [/arriend|alquiler|administracion|hogar/, 'casa'], [/casa|vivienda|apart|cuota inicial/, 'llave'], [/internet|celular|telefon|wifi|plan de datos/, 'wifi'], [/servicio|energia|luz|agua|gas\b/, 'rayo'], [/mercado|comida|supermerc|alimenta|viveres/, 'canasta'], [/moto|carro|gasolina|vehicul|parquead/, 'carro'], [/transporte|bus|pasaje|taxi|uber/, 'bus'], [/viaje|vacacion|paseo/, 'maleta'], [/salud|medic|droguer|farmac|gimnas|gym|odonto/, 'cruz'], [/estudi|universi|curso|libro|colegio|semestre/, 'libro'], [/gusto|salida|ocio|juego|cine|entreten|restaur|suscrip|netflix/, 'boleta'], [/salario|sueldo|ingreso|prima|freelance|venta/, 'billete'], [/mama|papa|familia|hij|herman|abuel|regalo/, 'personas'], [/deuda|tarjeta|prestamo|credito|cuota/, 'documento']];
  const llanoM = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const icono = (nombre, porDefecto) => { const t = llanoM(nombre); for (const [re, k] of NOMBRES) if (re.test(t)) return k; return porDefecto || 'etiqueta'; };

  /* Sello: aparece cuando algo queda cumplido */
  const sello = (clave, px = 92) => `<svg class="sello" width="${px}" height="${px}" viewBox="-100 -100 200 200" aria-hidden="true">${roseta('sello' + clave, 98, 14)}<circle r="40" fill="var(--bg)"/><circle r="40" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M-17 1-5 13 18-13" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="square"/></svg>`;

  /* Bonos: dos papeles de seguridad inventados, uno por quincena */
  function bono(x, y, giro, num, clave, lleno) {
    const tinta = lleno ? '#0F2747' : 'var(--jade)', papel = lleno ? '#DDF1EB' : '#F7F9FB';
    return `<g transform="translate(${x} ${y}) rotate(${giro})"><rect width="230" height="124" rx="5" fill="${papel}"/><g style="color:${tinta}"><rect x="7" y="7" width="216" height="110" rx="2" fill="none" stroke="currentColor" stroke-width=".8" opacity=".7"/>
      <g transform="translate(168 62)" opacity=".75">${roseta(clave, 50, 10)}</g><g transform="translate(14 88)" opacity=".5">${cenefa(clave, 102, 20)}</g><g transform="translate(12 13) scale(.3)">${isotipo('currentColor', 'currentColor')}</g>
      <text x="16" y="66" font-size="25" font-weight="700" fill="currentColor" letter-spacing="-.6">${num}</text><text x="16" y="80" font-size="9.5" font-weight="600" fill="currentColor">quincena</text></g></g>`;
  }
  const bonos = `<svg class="bonos" viewBox="0 0 330 210" aria-hidden="true">${bono(78, 14, 7, '2ª', 'segunda', true)}${bono(16, 70, -5, '1ª', 'primera', false)}</svg>`;

  /* Vacíos */
  const vacio = {
    papel: `<svg class="vac" viewBox="0 0 150 110" aria-hidden="true"><g transform="translate(84 52)" opacity=".5" style="color:var(--jade)">${roseta('papel', 50, 9)}</g><path d="M34 12h62v82l-7.75-6-7.75 6-7.75-6-7.75 6-7.75-6-7.75 6-7.75-6-7.75 6z" fill="var(--bg)" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/><path d="M44 28h26M44 42h42M44 54h42M44 66h24" stroke="var(--line2)" stroke-width="2"/><rect x="74" y="62" width="12" height="8" fill="var(--jade)"/></svg>`,
    prestamo: `<svg class="vac" viewBox="0 0 150 110" aria-hidden="true"><g transform="translate(75 58)" opacity=".5" style="color:var(--ciruela)">${roseta('presto', 48, 9)}</g><rect x="22" y="38" width="30" height="58" rx="3" fill="var(--accent)"/><rect x="99" y="39" width="28" height="56" rx="2" fill="var(--bg)" stroke="var(--accent)" stroke-width="2.5"/><path d="M38 28c14-20 60-20 74 0" fill="none" stroke="var(--ciruela)" stroke-width="2.5" stroke-dasharray="5 5"/><path d="M105 25l8 5 3-9" fill="none" stroke="var(--ciruela)" stroke-width="2.5"/></svg>`
  };
  return { isotipo, roseta, rosetaAvance, cenefa, logo, ic, ficha, icono, sello, bonos, vacio };
})();
