/* Lector de facturas: todo ocurre en el dispositivo, la foto no se envía ni se guarda.
   1) Busca un QR de factura electrónica. 2) Si no trae el valor, lee el texto de la foto. */
(() => {
  const BASE = new URL('vendor/lector/', document.baseURI).href;
  const cargar = src => new Promise((ok, mal) => {
    if (document.querySelector(`script[data-l="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = BASE + src; s.dataset.l = src;
    s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('No se pudo descargar el lector')); };
    document.head.appendChild(s);
  });
  const llano = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  /* "45.900", "$ 45,900.00", "45.900,00", "1200.00" -> pesos enteros */
  function plata(t) {
    let s = String(t || '').replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
    const dec = /^(.*\d)[.,](\d{1,2})$/.exec(s);
    let extra = 0;
    if (dec) { s = dec[1]; extra = Number('0.' + dec[2]); }
    const n = Number(s.replace(/[.,]/g, ''));
    return Number.isFinite(n) ? Math.round(n + extra) : 0;
  }

  const MESES = { ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, OCT: 10, NOV: 11, DIC: 12 };
  function fechaValida(y, m, d) {
    y = +y; m = +m; d = +d; if (y < 100) y += 2000;
    const f = new Date(y, m - 1, d, 12), hoy = new Date(); hoy.setHours(23, 59, 0, 0);
    if (f.getFullYear() !== y || f.getMonth() !== m - 1 || f.getDate() !== d || f > hoy || hoy - f > 366 * 864e5) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  function buscarFecha(texto) {
    const t = llano(texto), out = [];
    const prueba = (re, f) => { for (const m of t.matchAll(re)) { const x = f(m); if (x) out.push([m.index, x]); } };
    prueba(/\b(20\d\d)\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{1,2})\b/g, m => fechaValida(m[1], m[2], m[3]));
    prueba(/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(20\d\d|\d\d)\b/g, m => fechaValida(m[3], m[2], m[1]));
    prueba(/\b(\d{1,2})\s?(?:DE\s|[-/.\s])\s?(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|OCT|NOV|DIC)[A-Z]*\.?\s?(?:DE\s|DEL\s|[-/.\s])\s?(20\d\d|\d\d)\b/g, m => fechaValida(m[3], MESES[m[2]], m[1]));
    return out.sort((a, b) => a[0] - b[0]).map(x => x[1])[0] || '';
  }

  /* Valores con forma de plata en una línea; corrige confusiones comunes del lector (O por 0, l por 1) */
  function valores(linea) {
    const l = linea.replace(/(?<=[\d.,])[oO](?=[\d.,oO]|\b)/g, '0').replace(/(?<=[\d.,])[lI](?=[\d.,])/g, '1').replace(/(\d)\s*([.,])\s*(?=\d{3}(?!\d))/g, '$1$2');
    return [...l.matchAll(/(?<![\d.,-])\$?\s?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d{3,8}(?:[.,]\d{2})?)(?![\d%]|[.,]\d|-\d)/g)].map(m => plata(m[1])).filter(n => n >= 100 && n < 1e9);
  }
  const PESO = [[/TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|NETO\s*A\s*PAGAR|TOTAL\s*A\s*CANCELAR/, 5], [/GRAN\s*TOTAL|VALOR\s*TOTAL|TOTAL\s*(FACTURA|COMPRA|VENTA|NETO)/, 4], [/\bT[O0]TAL\b/, 3], [/\bPAGAR\b/, 2]];
  const NO = /SUB\s*-?\s*TOTAL|TOTAL\s*(DE\s*)?(ITEM|ARTIC|PROD|IVA|IMP|DESC|DCTO|AHORR|PUNT|UNID|BASE|EXCL|EXEN|GRAV)|CAMBIO|VUELTAS|RECIBIDO|EFECTIVO|DESCUENTO|AHORRO|PUNTOS|\bBASE\b/;
  function buscarTotal(lineas) {
    let mejor = null;
    lineas.forEach((l, i) => {
      const t = llano(l); if (NO.test(t)) return;
      const p = (PESO.find(([re]) => re.test(t)) || [])[1]; if (!p) return;
      let v = valores(l);
      if (!v.length && lineas[i + 1] && !NO.test(llano(lineas[i + 1]))) v = valores(lineas[i + 1]);
      if (!v.length) return;
      const n = Math.max(...v);
      if (!mejor || p > mejor.p || (p === mejor.p && n > mejor.n)) mejor = { p, n };
    });
    return mejor ? mejor.n : 0;
  }
  const RUIDO = /\bNIT\b|FACTURA|REGIMEN|RESOLUCION|DIAN|\bTEL|CALLE|\bCRA\b|\bCL\b|CARRERA|AVENIDA|FECHA|CLIENTE|CAJER|WWW|HTTP|@|RESPONSABLE|\bIVA\b|TIQUETE|DOCUMENTO|BIENVENID|GRACIAS/;
  function buscarComercio(lineas) {
    for (const l of lineas.slice(0, 8)) {
      const limpio = l.replace(/[^\p{L}\d&.' ]/gu, ' ').replace(/\s+/g, ' ').trim(), letras = (limpio.match(/\p{L}/gu) || []).length;
      if (letras >= 4 && letras / limpio.length > .6 && !RUIDO.test(llano(limpio))) return bonito(limpio);
    }
    return '';
  }
  const bonito = t => String(t || '').replace(/\s+(S\.?\s?A\.?\s?S?\.?|LTDA\.?|E\.?U\.?)$/i, '').trim().toLowerCase().replace(/(^|[\s&.])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()).slice(0, 60);

  /* QR de la DIAN: pares "ValTolFac: 45900.00", "FecFac: 2026-12-20". El contenido cambia según quien factura. */
  function deQr(t) {
    const campo = (...n) => { for (const k of n) { const m = new RegExp('(?:^|[^A-Za-z])' + k + '\\s*[:=]\\s*([^\\s&;|]+)', 'i').exec(t); if (m) return m[1]; } return ''; };
    const f = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(campo('FecFac', 'FechaFactura', 'FecDoc', 'FecEmi'));
    return { monto: plata(campo('ValTolFac', 'ValTotFac', 'ValTol', 'ValorTotal', 'ValTotal')), fecha: f ? fechaValida(f[1], f[2], f[3]) : '' };
  }

  async function lienzo(file, max) {
    const img = await new Promise((ok, mal) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); mal(new Error('No pude abrir esa imagen')); }; i.src = u; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return { c, x };
  }
  function aclarar({ c, x }) {
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, h = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8; p[i] = g; h[g]++; }
    const n = p.length / 4; let lo = 0, hi = 255, s = 0; while (s < n * .02) s += h[lo++]; s = 0; while (s < n * .1) s += h[hi--];
    const r = Math.max(hi - lo, 1); for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (p[i] - lo) * 255 / r));
    x.putImageData(d, 0, 0); return c;
  }

  let obrero = null, avisar = () => {};
  async function leerTexto(canvas) {
    await cargar('tesseract.min.js');
    if (!obrero) obrero = Tesseract.createWorker('spa', 1, { workerPath: BASE + 'worker.min.js', corePath: BASE + 'tesseract-core-simd-lstm.wasm.js', langPath: BASE.replace(/\/$/, ''), workerBlobURL: false, logger: m => { if (m.status === 'recognizing text') avisar(m.progress); } })
      .then(async w => { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); return w; }).catch(e => { obrero = null; throw e; });
    return (await (await obrero).recognize(canvas)).data.text;
  }

  window.Factura = {
    plata, bonito, deQr,
    deTexto(t) { const l = t.split(/\n/).map(x => x.trim()).filter(Boolean); return { monto: buscarTotal(l), fecha: buscarFecha(t), comercio: buscarComercio(l) }; },
    async leer(file, progreso) {
      avisar = p => progreso && progreso('Leyendo la factura… ' + Math.round(p * 100) + '%');
      progreso && progreso('Buscando el código QR…');
      let qr = { monto: 0, fecha: '' };
      try {
        await cargar('jsQR.js'); const { c, x } = await lienzo(file, 1600), d = x.getImageData(0, 0, c.width, c.height), r = jsQR(d.data, c.width, c.height);
        if (r && r.data) qr = deQr(r.data);
      } catch (e) { if (/imagen/.test(e.message)) throw e; }
      progreso && progreso('Preparando el lector…');
      let tx = { monto: 0, fecha: '', comercio: '' };
      try { tx = this.deTexto(await leerTexto(aclarar(await lienzo(file, 2000)))); } catch (e) { if (!qr.monto) throw e; }
      return { monto: qr.monto || tx.monto, fecha: qr.fecha || tx.fecha, comercio: tx.comercio, qr: !!qr.monto };
    }
  };
})();
