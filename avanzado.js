/* Modo avanzado: topes de renta, facturas electrónicas, patrimonio e informe anual.
   Todo se calcula en el dispositivo y es un estimado: no reemplaza a un contador ni a la DIAN. */
(() => {
  /* Valor de la UVT por año. 2027: borrador publicado por la DIAN el 25 nov 2026; confirmar la resolución definitiva. */
  const UVT = { 2025: 49799, 2026: 52374, 2027: 55673 }, BORRADOR = { 2027: true };
  const T_MOV = 1400, T_PAT = 4500, T_FAC = 240;
  const uvt = a => UVT[a] || UVT[Math.max(...Object.keys(UVT).map(Number))];
  const provisional = a => !UVT[a] || !!BORRADOR[a];
  const hay = () => !!(srv.renta && srv.bienes && srv.perfil && 'modo_avanzado' in srv.perfil);
  const activo = () => hay() && !!srv.perfil.modo_avanzado;
  let anio = +today().slice(0, 4), pendiente = null, leyendo = false;
  const hoyA = () => +today().slice(0, 4);
  const del = a => movs.filter(m => m.fecha.slice(0, 4) === String(a));
  const datosDe = a => (srv.renta || []).find(r => +r.anio === a) || {};
  const nombreCat = m => (refCat(m.cat) || {}).nombre || 'Sin categoría';

  /* ---------- Cálculos ---------- */
  function patrimonio() {
    const bienes = (srv.bienes || []).map(b => ({ id: b.id, nombre: b.nombre, tipo: b.tipo, valor: +b.valor || 0 }));
    const auto = [['Plata disponible', Math.max(enCuenta(), 0)], ['Ahorro en tus metas', cfg.metas.reduce((t, g) => t + Math.max(metaActual(g), 0), 0)], ['Lo que te deben', leDeben().reduce((t, p) => t + faltaPrest(p), 0)]].map(([nombre, v]) => ({ nombre, valor: Math.round(v) }));
    const deudas = cfg.deudas.map(d => ({ nombre: d.nombre, valor: Math.round(debeDe(d)) })).filter(d => d.valor > 0);
    const s = l => l.reduce((t, x) => t + x.valor, 0), bruto = s(bienes) + s(auto), debe = s(deudas);
    return { bienes, auto, deudas, bruto, debe, neto: bruto - debe };
  }
  function renta(a) {
    const ms = del(a), r = datosDe(a), u = uvt(a), ss = Math.min(Math.max(+cfg.ssPct || 0, 0), 90) / 100;
    const ing = ms.filter(m => m.tipo === 'ingreso'), esSal = m => (refCat(m.cat) || {}).clave === 'salario';
    const neto = sum(ing), bruto = Math.round(ing.reduce((t, m) => t + (esSal(m) ? m.monto / (1 - ss) : m.monto), 0));
    const compras = sum(ms.filter(m => m.tipo === 'gasto' && !(refCat(m.cat) || {}).deudaId));
    const previos = +r.ingresos_previos || 0, cprev = +r.compras_previas || 0;
    const corte = (srv.cortes || []).find(c => c.mes.slice(0, 7) === a + '-12'), pat = a === hoyA() ? patrimonio().bruto : corte ? +corte.bruto : null;
    const top = T_MOV * u;
    const filas = [
      { k: 'ingresos', n: 'Lo que ganaste', v: bruto + previos, t: top, nota: ss && ing.some(esSal) ? 'Tu sueldo va antes de descontar salud y pensión.' : '' },
      { k: 'compras', n: 'Compras y consumos', v: compras + cprev, t: top, nota: 'No cuenta los pagos de tus deudas.' },
      { k: 'consignaciones', n: 'Plata que entró al banco', v: r.consignaciones != null ? +r.consignaciones : neto + previos, t: top, nota: r.consignaciones != null ? 'Total que escribiste.' : 'Suponemos que todo lo que ganaste entró al banco.' },
      { k: 'tarjeta', n: 'Compras con tarjeta de crédito', v: r.tarjeta != null ? +r.tarjeta : null, t: top, nota: r.tarjeta != null ? 'Total que escribiste.' : 'Escríbelo abajo si tienes tarjeta.' },
      { k: 'patrimonio', n: a === hoyA() ? 'Lo que tienes hoy' : 'Lo que tenías al 31 de diciembre', v: pat, t: T_PAT * u, estricto: true, nota: 'Sin restar tus deudas.' }];
    filas.forEach(f => { f.p = f.v == null ? 0 : f.v / f.t; f.pasa = f.v != null && (f.estricto ? f.v > f.t : f.v >= f.t); });
    const primera = ms.length ? ms.reduce((x, m) => m.fecha < x ? m.fecha : x, '9999') : '';
    const incompleto = !previos && !cprev && (!primera || primera > a + '-01-31');
    const meses = a === hoyA() ? 11 - new Date(today() + 'T12:00').getMonth() : 0;
    return { filas, r, incompleto, primera, pasa: filas.filter(f => f.pasa), cerca: filas.filter(f => !f.pasa && f.p >= .8), proy: meses ? bruto + previos + meses * ((+cfg.salario || 0) + (+cfg.otrosIngresos || 0)) : 0, top, iva: !!r.responsable_iva, neto, bruto, compras, previos, cprev, u };
  }
  function facturas(a) {
    const l = del(a).filter(m => m.tipo === 'gasto' && m.factura).sort((x, y) => y.fecha.localeCompare(x.fecha)), si = l.filter(m => m.factura.electronico);
    const total = sum(si), tope = T_FAC * uvt(a);
    return { l, si, no: l.filter(m => !m.factura.electronico), total, tope, resta: Math.min(Math.round(total * .01), tope) };
  }

  /* ---------- Pantallas ---------- */
  const ESTIMA = '<p class="nota">Es un estimado con lo que anotas aquí. Antes de decidir, confírmalo con un contador o en la página de la DIAN.</p>';
  const flecha = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
  const selAnio = () => `<div class="row"><h2>Año ${anio}</h2><div class="qpick"><button class="iconbtn" data-av="menos" aria-label="Año anterior" ${anio <= 2025 ? 'disabled' : ''}>${flecha('M15 5l-7 7 7 7')}</button><button class="iconbtn" data-av="mas" aria-label="Año siguiente" ${anio >= hoyA() ? 'disabled' : ''}>${flecha('M9 5l7 7-7 7')}</button></div></div>`;
  const plata = (id, k, l, v, ph) => `<div class="field"><label for="${id}">${l}</label><input id="${id}" class="num" inputmode="numeric" autocomplete="off" data-rentac="${k}" value="${v == null || v === '' ? '' : fmt(v)}" placeholder="${ph || '$ 0'}"></div>`;
  const vered = (tono, ic, t, p) => `<div class="vered">${Marca.ficha(ic, tono)}<div><h3>${t}</h3><p class="nota">${p}</p></div></div>`;

  function vRenta() {
    const x = renta(anio), sig = anio + 1, mayor = x.filas.slice().sort((a, b) => b.p - a.p)[0], fin = anio < hoyA();
    const lista = l => l.map(f => f.n.charAt(0).toLowerCase() + f.n.slice(1)).join(' y ');
    const v = x.iva ? vered('warn', 'documento', 'Te toca declarar', 'Los responsables de IVA declaran sin importar cuánto ganen.')
      : x.pasa.length ? vered('warn', 'documento', 'Parece que te toca declarar', `Pasaste el tope en ${lista(x.pasa)}. Basta con pasar uno. Declararías en ${sig}, y declarar no siempre significa pagar.`)
      : x.incompleto ? vered('gasto', 'balanza', 'Faltan datos para saberlo', `${x.primera ? `Empezaste a anotar el ${conAnio(x.primera)}.` : 'No hay movimientos de este año.'} Escribe abajo lo que ganaste y gastaste antes; si no, la cuenta queda corta.`)
      : x.cerca.length ? vered('warn', 'balanza', 'Estás cerca del tope', `Vas en el ${Math.floor(x.cerca[0].p * 100)}% en ${lista(x.cerca)}.`)
      : vered('ingreso', 'escudo', fin ? 'Parece que no te toca declarar' : 'Por ahora no te toca declarar', `Lo más cerca que estás es el ${Math.floor(mayor.p * 100)}% en ${lista([mayor])}.`);
    return `${selAnio()}${v}
    ${!x.pasa.length && x.proy >= x.top ? `<div class="alert info">Si sigues ganando lo mismo, terminarías el año cerca de <b class="num">${fmt(x.proy)}</b> y pasarías el tope.</div>` : ''}
    <div class="card"><h2>Los cinco topes</h2><div>${x.filas.map(f => `<div class="brow"><span class="n">${f.n}</span><span class="r num">${f.v == null ? '<span class="muted">Sin dato</span>' : `<b>${fmt(f.v)}</b>`}</span><div class="bar"><i class="${f.pasa ? 'over' : f.p >= .8 ? 'warn' : ''}" style="width:${Math.min(f.p * 100, 100)}%"></i></div><span class="small muted" style="grid-column:1/-1">Tope: <span class="num">${fmt(f.t)}</span>. ${f.nota}</span></div>`).join('')}</div>
    ${provisional(anio) ? `<div class="alert info">Los topes de ${anio} son provisionales: usan el valor que la DIAN propuso ($${uvt(anio).toLocaleString('es-CO')} por UVT) y puede cambiar.</div>` : ''}</div>
    <div class="card"><h2>Completa lo que la app no sabe</h2><p class="nota">Tu banco te da estos totales en el certificado anual.</p><div class="grid2">
    ${plata('rnI', 'ingresos_previos', 'Ganaste antes de usar la app', x.r.ingresos_previos || '')}${plata('rnC', 'compras_previas', 'Gastaste antes de usar la app', x.r.compras_previas || '')}
    ${plata('rnT', 'tarjeta', 'Total del año con tarjeta de crédito', x.r.tarjeta)}${plata('rnB', 'consignaciones', 'Total del año que entró al banco', x.r.consignaciones, 'Lo calculamos')}</div>
    <label class="small" style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-iva ${x.iva ? 'checked' : ''}><span>Soy responsable de IVA</span></label></div>
    <div>${pleg('av-uvt', '<span>¿De dónde salen los topes?</span>', `<p class="nota">La ley los fija en UVT, una medida que la DIAN actualiza cada año. En ${anio} una UVT vale <b class="num">${fmt(x.u)}</b>${provisional(anio) ? ' (provisional)' : ''}. Son 1.400 UVT para ganancias, compras, tarjeta y consignaciones, y 4.500 UVT para lo que tienes.</p><p class="nota">Salen de los artículos 592 y 594-3 del Estatuto Tributario. Las fechas para declarar dependen de tu cédula: búscalas en el calendario de la DIAN de ${sig}.</p>`)}</div>${ESTIMA}`;
  }

  function vFacturas() {
    const x = facturas(anio), p = pendiente;
    const fila = m => `<button class="mov" data-act="edit" data-id="${esc(m.id)}">${fichaDe(refCat(m.cat) || { tipo: 'gasto' })}<span style="min-width:0"><b>${esc(m.factura.vendedor || m.nota || nombreCat(m))}</b><span class="s">${conAnio(m.fecha)}${m.factura.numero ? ', factura ' + esc(m.factura.numero) : ''}</span></span><span class="amt">${fmt(m.monto)}</span></button>`;
    return `${selAnio()}${p ? `<div class="card" style="border:0;padding:0" id="facPend"><h2>${esc(p.vendedor || 'Factura')} por <span class="num">${fmt(p.monto)}</span></h2>
      <p class="nota">Ya anotaste un gasto igual en esos días. ¿Es el mismo?</p>${parecidos(p).map(m => `<button class="btn wide" data-av="unir" data-id="${esc(m.id)}">Sí, ${esc(m.nota || nombreCat(m))} del ${conAnio(m.fecha)}</button>`).join('')}
      <div class="row" style="justify-content:flex-start"><button class="btn primary" data-av="nuevo">No, anotar otro gasto</button><button class="btn" data-av="cancelar">Cancelar</button></div></div>` : ''}
    <div class="hero"><span class="label">Podrías restar en tu declaración</span><span class="big num">${fmt(x.resta)}</span><p class="muted">Es el 1% de <span class="num">${fmt(x.total)}</span> en compras. El máximo del año es <span class="num">${fmt(x.tope)}</span>${provisional(anio) ? ' (provisional)' : ''}.</p></div>
    <div><button class="btn primary wide" data-av="archivo" ${leyendo ? 'disabled' : ''}>${leyendo ? 'Leyendo…' : 'Leer archivo de la factura'}</button><p class="nota" style="margin:10px 0 0">Usa el archivo ZIP o XML que te llega al correo. Se lee en tu celular; no lo enviamos ni lo guardamos.</p></div>
    ${x.si.length ? `<div class="card"><h2>Sirven para el 1% (${x.si.length})</h2><div>${x.si.map(fila).join('')}</div></div>` : ''}
    ${x.no.length ? `<div class="card"><h2>No sirven para el 1% (${x.no.length})</h2><p class="nota">Toca una si en verdad la pagaste con tarjeta o transferencia.</p><div>${x.no.map(fila).join('')}</div></div>` : ''}
    ${x.l.length ? '' : `<div class="card"><h2>Aún no tienes facturas en ${anio}</h2><p class="nota">Lee un archivo, o edita un gasto y marca “Tengo factura electrónica”.</p></div>`}
    <div>${pleg('av-fac', '<span>¿Cómo funciona el 1%?</span>', `<p class="nota">Solo aplica si declaras renta. La factura debe ser electrónica, estar a tu nombre con tu cédula y pagarse con tarjeta, transferencia u otro medio electrónico, en el mismo año.</p><p class="nota">No te devuelven esa plata: se resta de lo ganado antes de calcular el impuesto. Si puedes restar <span class="num">$ 100.000</span> y tu impuesto es del 19%, ahorras <span class="num">$ 19.000</span>.</p>`)}</div>${ESTIMA}`;
  }

  const TIPOS = { vivienda: ['Casa, apartamento o lote', 'casa'], vehiculo: ['Carro o moto', 'carro'], cuenta: ['Cuenta o CDT', 'billete'], inversion: ['Inversión', 'barras'], otro: ['Otro', 'etiqueta'] };
  function vPatrimonio() {
    const x = patrimonio(), cortes = (srv.cortes || []).slice().sort((a, b) => a.mes.localeCompare(b.mes)).slice(-12).map(c => ({ mes: c.mes, neto: +c.bruto - +c.deudas }));
    const max = Math.max(...cortes.map(c => Math.abs(c.neto)), 1);
    const linea = (n, v, cls) => `<div><dt>${esc(n)}</dt><dd class="num ${cls || ''}">${fmt(v)}</dd></div>`;
    return `<div class="hero"><span class="label">Lo que es tuyo de verdad</span><span class="big num ${x.neto < 0 ? 'neg' : ''}">${fmt(x.neto)}</span><p class="muted">Tienes <span class="num">${fmt(x.bruto)}</span> y debes <span class="num">${fmt(x.debe)}</span>.</p></div>
    <div class="card"><h2>Tus bienes</h2><p class="nota">No repitas la plata que ya llevas en tus metas.</p><div class="grupo">${x.bienes.map(b => pleg('b-' + b.id, `<span class="con">${Marca.ic(TIPOS[b.tipo][1])}${esc(b.nombre)}</span><span class="num">${fmt(b.valor)}</span>`, `<div class="erow"><div class="grid2">
      <div class="field"><label for="bn-${esc(b.id)}">Nombre</label><input id="bn-${esc(b.id)}" maxlength="80" data-bien="${esc(b.id)}" data-c="nombre" value="${esc(b.nombre)}"></div>
      <div class="field"><label for="bv-${esc(b.id)}">¿Cuánto vale?</label><input id="bv-${esc(b.id)}" class="num" inputmode="numeric" data-bien="${esc(b.id)}" data-c="valor" value="${fmt(b.valor)}"></div>
      <div class="field"><label for="bt-${esc(b.id)}">Tipo</label><select id="bt-${esc(b.id)}" data-bien="${esc(b.id)}" data-c="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${k === b.tipo ? 'selected' : ''}>${t[0]}</option>`).join('')}</select></div></div>
      <div class="opts"><button class="btn ghost" data-av="quitarbien" data-id="${esc(b.id)}">Quitar</button></div></div>`)).join('')}</div><button class="btn ghost" data-av="bien">Agregar un bien</button></div>
    <div class="card"><h2>Lo que la app ya sabe</h2><dl class="cuenta">${x.auto.map(a => linea(a.nombre, a.valor)).join('')}${x.deudas.map(d => linea('Debes: ' + d.nombre, -d.valor, 'neg')).join('')}</dl></div>
    <div class="card"><h2>Mes a mes</h2>${cortes.length > 1 ? `<div>${cortes.slice().reverse().map((c, i, l) => { const d = l[i + 1] ? c.neto - l[i + 1].neto : null; return `<div class="brow"><span class="n">${MES[+c.mes.slice(5, 7) - 1].replace(/^./, y => y.toUpperCase())} ${c.mes.slice(0, 4)}</span><span class="r num"><b>${fmt(c.neto)}</b></span><div class="bar"><i class="${c.neto < 0 ? 'over' : ''}" style="width:${Math.abs(c.neto) / max * 100}%"></i></div>${d == null || !d ? '' : `<span class="small ${d > 0 ? 'pos' : 'neg'}" style="grid-column:1/-1">${d > 0 ? 'Subió' : 'Bajó'} <span class="num">${fmt(Math.abs(d))}</span></span>`}</div>`; }).join('')}</div>` : '<p class="nota">Guardamos el dato de cada mes. Desde el próximo verás si vas subiendo.</p>'}</div>
    <p class="nota">Para la renta, la DIAN pide algunos bienes por su costo o avalúo, no por el precio de venta. Un contador te dice cuál usar.</p>`;
  }

  function vInforme() {
    const x = renta(anio), f = facturas(anio), n = del(anio).length;
    return `${selAnio()}<p style="margin:0">Un resumen ordenado del año para ti o para tu contador.</p>
    <dl class="cuenta"><div><dt>Movimientos</dt><dd class="num">${n}</dd></div><div><dt>Lo que ganaste</dt><dd class="num">${fmt(x.filas[0].v)}</dd></div><div><dt>Compras y consumos</dt><dd class="num">${fmt(x.filas[1].v)}</dd></div><div><dt>Facturas electrónicas</dt><dd class="num">${f.l.length}</dd></div></dl>
    ${x.incompleto ? `<div class="alert info">El año está incompleto. Completa lo de antes en “¿Debo declarar?”.</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:10px"><button class="btn primary wide" data-av="pdf" ${n ? '' : 'disabled'}>Descargar PDF</button><button class="btn wide" data-av="excel" ${n ? '' : 'disabled'}>Descargar Excel</button></div>
    <p class="nota">El PDF trae el resumen; el Excel trae cada movimiento. Las facturas llevan su CUFE, el código con que tu contador las busca en la DIAN. Guarda tú los archivos originales: la app no los conserva.</p>
    <p class="nota">Tiene toda tu información de plata. Compártelo solo con alguien de confianza.</p>`;
  }

  const vActivar = () => `<div class="card" style="border:0;padding:0"><p style="margin:0">Agrega a tu Perfil una pestaña para quien ya declara renta o quiere llevar cuentas más completas.</p>
    <ul class="pasos"><li><b>¿Debo declarar?</b> Qué tan cerca estás de los topes de la DIAN.</li><li><b>Facturas electrónicas.</b> Cuánto podrías restar en tu declaración.</li><li><b>Patrimonio.</b> Lo que tienes menos lo que debes.</li><li><b>Informe anual.</b> PDF y Excel para tu contador.</li></ul>
    <button class="btn ${activo() ? '' : 'primary'} wide" data-av="activar">${activo() ? 'Desactivar modo avanzado' : 'Activar modo avanzado'}</button>
    ${activo() ? '<p class="nota">Si lo desactivas no se borra nada.</p>' : ''}</div>`;

  function secciones() {
    if (!hay()) return {};
    const s = { avanzado: ['Modo avanzado', activo() ? 'Activado' : 'Renta, facturas y patrimonio', vActivar] };
    if (activo()) { const x = renta(anio), f = facturas(anio);
      s.renta = ['¿Debo declarar?', x.iva || x.pasa.length ? 'Parece que sí' : x.incompleto ? 'Faltan datos' : x.cerca.length ? 'Estás cerca del tope' : 'Por ahora no', vRenta];
      s.facturas = ['Facturas electrónicas', f.l.length ? f.l.length + (f.l.length === 1 ? ' factura en ' : ' facturas en ') + anio : 'Lee las que llegan a tu correo', vFacturas];
      s.patrimonio = ['Patrimonio', fmt(patrimonio().neto), vPatrimonio];
      s.informe = ['Informe anual', 'PDF y Excel para tu contador', vInforme]; }
    return s;
  }

  /* ---------- Guardar ---------- */
  const fallo = () => toast('No se guardó. Revisa tu conexión e intenta de nuevo.');
  async function guardarRenta(cambio) {
    const a = anio, prev = srv.renta, r = Object.assign({ ingresos_previos: 0, compras_previas: 0, tarjeta: null, consignaciones: null, responsable_iva: false }, datosDe(a));
    const fila = { user_id: user.id, anio: a, borrado_en: null }; for (const k of ['ingresos_previos', 'compras_previas', 'tarjeta', 'consignaciones', 'responsable_iva']) fila[k] = k in cambio ? cambio[k] : r[k];
    srv.renta = prev.filter(z => +z.anio !== a).concat(Object.assign({}, r, fila)); render();
    try { ok(await sb.from('renta_anual').upsert(fila, { onConflict: 'user_id,anio' })); refreshSoon(); } catch (e) { srv.renta = prev; render(); fallo(); }
  }
  async function guardarBien(b) {
    const prev = srv.bienes, fila = { id: b.id, user_id: user.id, nombre: String(b.nombre || '').trim().slice(0, 80) || 'Bien', tipo: b.tipo, valor: Math.min(Math.round(+b.valor || 0), 999999999999), borrado_en: null };
    srv.bienes = prev.some(z => z.id === b.id) ? prev.map(z => z.id === b.id ? Object.assign({}, z, fila) : z) : prev.concat(fila); render();
    try { ok(await sb.from('bienes').upsert(fila)); corte(); refreshSoon(); } catch (e) { srv.bienes = prev; render(); fallo(); }
  }
  /* Una foto del patrimonio por mes; se actualiza sola mientras el mes está abierto */
  let corteT = null;
  function corte() { clearTimeout(corteT); corteT = setTimeout(async () => {
    if (!activo() || !cfg || !user || !navigator.onLine) return;
    const x = patrimonio(), mes = today().slice(0, 8) + '01', fila = { user_id: user.id, mes, bruto: Math.round(x.bruto), deudas: Math.round(x.debe), borrado_en: null }, ya = (srv.cortes || []).find(c => c.mes === mes);
    if (ya && +ya.bruto === fila.bruto && +ya.deudas === fila.deudas) return;
    try { ok(await sb.from('patrimonio_mes').upsert(fila, { onConflict: 'user_id,mes' })); srv.cortes = (srv.cortes || []).filter(c => c.mes !== mes).concat(fila); saveCache(); } catch (e) {} }, 1200); }

  /* ---------- Lector del archivo de la factura (XML de la DIAN, suelto o dentro del ZIP) ---------- */
  const MAX = 12e6;
  async function sacarXml(file) {
    if (file.size > MAX) throw new Error('grande');
    const b = new Uint8Array(await file.arrayBuffer()), dv = new DataView(b.buffer), leer = u => { const c = new TextDecoder().decode(u); return /encoding=["']iso-8859-1/i.test(c.slice(0, 200)) ? new TextDecoder('iso-8859-1').decode(u) : c; };
    if (!(b[0] === 0x50 && b[1] === 0x4b)) return [leer(b)];
    let f = b.length - 22; while (f >= 0 && dv.getUint32(f, true) !== 0x06054b50) f--; if (f < 0) throw new Error('formato');
    const n = Math.min(dv.getUint16(f + 10, true), 50), out = []; let p = dv.getUint32(f + 16, true);
    for (let i = 0; i < n && p + 46 <= b.length && dv.getUint32(p, true) === 0x02014b50; i++) {
      const met = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), h = dv.getUint32(p + 42, true), nom = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      if (/\.xml$/i.test(nom)) { const ini = h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true), d = b.subarray(ini, ini + tam);
        if (met === 0) out.push(leer(d)); else if (met === 8) { if (!window.DecompressionStream) throw new Error('viejo'); out.push(leer(await inflar(d))); } }
      p += 46 + nl + el + cl;
    }
    if (!out.length) throw new Error('sinxml'); return out;
  }
  async function inflar(d) { const r = new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), t = []; let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { r.cancel(); throw new Error('grande'); } t.push(value); }
    const o = new Uint8Array(n); let i = 0; t.forEach(x => { o.set(x, i); i += x.length; }); return o; }
  function leerXml(txt, prof = 0) {
    const doc = new DOMParser().parseFromString(txt.replace(/^\uFEFF/, '').trim(), 'application/xml'), raiz = doc.documentElement;
    if (!raiz || doc.getElementsByTagName('parsererror').length) return null;
    const hijo = (e, ...ruta) => ruta.reduce((x, n) => x && [...x.children].find(c => c.localName === n), e), val = (e, ...r) => { const x = hijo(e, ...r); return x ? x.textContent.trim() : ''; };
    if (raiz.localName === 'AttachedDocument') { if (prof > 1) return null;
      for (const d of raiz.getElementsByTagNameNS('*', 'Description')) { const t = d.textContent.trim(); if (t.startsWith('<')) { const r = leerXml(t, prof + 1); if (r) return r; } } return null; }
    if (raiz.localName === 'CreditNote' || raiz.localName === 'DebitNote') return { nota: true };
    if (raiz.localName !== 'Invoice') return null;
    const parte = k => { const p = hijo(raiz, k, 'Party') || raiz, i = hijo(p, 'PartyTaxScheme'); return { nombre: val(p, 'PartyTaxScheme', 'RegistrationName') || val(p, 'PartyLegalEntity', 'RegistrationName') || val(p, 'PartyName', 'Name'), nit: i ? val(i, 'CompanyID') : val(p, 'PartyLegalEntity', 'CompanyID') || val(p, 'PartyIdentification', 'ID') }; };
    const v = parte('AccountingSupplierParty'), c = parte('AccountingCustomerParty'), cod = [...raiz.children].filter(x => x.localName === 'PaymentMeans').map(x => val(x, 'PaymentMeansCode'));
    const monto = Math.round(+val(raiz, 'LegalMonetaryTotal', 'PayableAmount') || 0), fecha = val(raiz, 'IssueDate'), mon = val(raiz, 'DocumentCurrencyCode') || 'COP';
    if (!(monto > 0) || !/^\d{4}-\d\d-\d\d$/.test(fecha)) return null;
    const bonito = s => s.toLowerCase().replace(/(^|[\s&.])(\p{L})/gu, (z, p, y) => p + y.toUpperCase()).replace(/\bS\.?\s?A\.?\s?S\.?$/i, 'S.A.S.').slice(0, 80);
    return { monto, fecha, moneda: mon, vendedor: bonito(v.nombre), nit: v.nit.slice(0, 20), numero: val(raiz, 'ID').slice(0, 40), cufe: val(raiz, 'UUID').slice(0, 120), cliente: bonito(c.nombre), final: /^2{9,}$/.test(c.nit) || /consumidor final/i.test(c.nombre),
      pago: cod.some(x => x === '10') ? 'efectivo' : cod.some(x => /^(4[2-9]|3[01]|2[05])$/.test(x)) ? 'electronico' : '' };
  }
  const MAL = { grande: 'Ese archivo es muy grande para ser una factura.', viejo: 'Tu navegador no abre archivos ZIP. Descomprímelo y elige el XML.', sinxml: 'Ese ZIP no trae el XML de la factura.', formato: 'No pude abrir ese archivo.', nota: 'Es una nota crédito o débito, no una factura.', moneda: 'Esa factura no está en pesos. Anota el gasto a mano.', nada: 'No encontré una factura electrónica en ese archivo.' };
  async function leerArchivo(file) { const xs = await sacarXml(file); let nota = false;
    for (const t of xs) { const r = leerXml(t); if (r && r.nota) nota = true; else if (r) { if (r.moneda !== 'COP') throw new Error('moneda'); return r; } } throw new Error(nota ? 'nota' : 'nada'); }
  const esArchivo = f => /\.(xml|zip)$/i.test(f.name) || /xml|zip/.test(f.type);
  const parecidos = d => movs.filter(m => m.tipo === 'gasto' && !m.factura && +m.monto === d.monto && Math.abs(new Date(m.fecha) - new Date(d.fecha)) <= 5 * 864e5).slice(0, 3);
  const deMov = d => ({ cufe: d.cufe, numero: d.numero, nit: d.nit, vendedor: d.vendedor, electronico: !d.final && d.pago !== 'efectivo' });
  function llenar(d) {
    sheet.factura = d.final ? null : deMov(d); ponerLectura({ tipo: 'gasto', monto: d.monto, fecha: d.fecha, comercio: d.vendedor }, 'Leí la factura.');
    const av = $('#fAviso').textContent.startsWith('Ya tienes') ? $('#fAviso').textContent + ' ' : '';
    avisoForm(av + (d.final ? 'Está a nombre de “consumidor final”: no sirve para restar el 1%. La próxima vez da tu cédula.' : `Está a nombre de ${d.cliente || 'otra persona'}. ${d.pago === 'efectivo' ? 'Dice que se pagó en efectivo; así no sirve para el 1%.' : d.pago ? 'Revisa la categoría y guarda.' : 'No dice cómo pagaste: revísalo abajo.'}`), d.final || d.pago === 'efectivo' || av ? 'bad' : 'info');
  }
  async function recibir(file, enHoja) {
    const di = t => enHoja ? avisoForm(t, 'bad') : toast(t);
    if (!enHoja) { leyendo = true; pendiente = null; render(); }
    try { const d = await leerArchivo(file), ya = d.cufe && movs.find(m => m.factura && m.factura.cufe === d.cufe);
      leyendo = false;
      if (ya) { if (!enHoja) render(); di(`Esa factura ya está: ${fmt(ya.monto)} del ${conAnio(ya.fecha)}.`); return; }
      if (enHoja) { if (!$('#sheet').hidden) llenar(d); return; }
      anio = Math.min(Math.max(+d.fecha.slice(0, 4), 2025), hoyA());
      if (!d.final && parecidos(d).length) { pendiente = d; render(); $('#facPend').scrollIntoView({ block: 'start' }); return; }
      render(); openSheet({ tipo: 'gasto', monto: d.monto, fecha: d.fecha }); llenar(d);
    } catch (e) { leyendo = false; if (!enHoja) render(); di(MAL[e && e.message] || MAL.formato); }
  }
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.xml,.zip,application/xml,text/xml,application/zip'; input.hidden = true; input.id = 'xmlIn'; document.body.appendChild(input);
  input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) recibir(f, false); });

  /* ---------- Marcar factura en la hoja Anotar ---------- */
  function pintarHoja() { const c = $('#fFacBox'), ver = activo() && sheet.tipo === 'gasto'; c.hidden = !ver; if (!ver) return;
    $('#fFac').checked = !!sheet.factura; $('#fFacPago').hidden = !sheet.factura; $('#fElec').checked = !!(sheet.factura && sheet.factura.electronico);
    $('#fFacDet').textContent = sheet.factura && sheet.factura.numero ? 'Factura ' + sheet.factura.numero + (sheet.factura.vendedor ? ' de ' + sheet.factura.vendedor : '') : ''; }
  document.addEventListener('change', e => { const t = e.target;
    if (t.id === 'fFac') { sheet.factura = t.checked ? sheet.facturaAntes || { electronico: true } : (sheet.facturaAntes = sheet.factura, null); pintarHoja(); }
    else if (t.id === 'fElec') sheet.factura = Object.assign({}, sheet.factura, { electronico: t.checked });
    else if (t.dataset && t.dataset.rentac) { const k = t.dataset.rentac, vacio = !/\d/.test(t.value), v = Math.min(parseMoney(t.value), 999999999999); guardarRenta({ [k]: vacio && (k === 'tarjeta' || k === 'consignaciones') ? null : v }); }
    else if (t.dataset && 'iva' in t.dataset) { const v = t.checked; t.blur(); /* con el foco puesto, render espera */ guardarRenta({ responsable_iva: v }); const n = view.querySelector('[data-iva]'); if (n) n.focus({ preventScroll: true }); }
    else if (t.dataset && t.dataset.bien) { const b = srv.bienes.find(x => x.id === t.dataset.bien); if (b) guardarBien(Object.assign({}, b, { [t.dataset.c]: t.dataset.c === 'valor' ? parseMoney(t.value) : t.value })); } });
  document.addEventListener('input', e => { const d = e.target.dataset || {}; if (d.rentac || (d.bien && d.c === 'valor')) { const n = parseMoney(e.target.value); e.target.value = /\d/.test(e.target.value) ? fmt(n) : ''; } });

  document.addEventListener('click', async e => { const b = e.target.closest('[data-av]'); if (!b || !cfg || b.disabled) return; const a = b.dataset.av;
    if (a === 'menos' || a === 'mas') { anio += a === 'mas' ? 1 : -1; pendiente = null; render(); const n = view.querySelector(`[data-av=${a}]`); if (n && !n.disabled) n.focus({ preventScroll: true }); }
    else if (a === 'activar') { const v = !activo(); b.disabled = true; try { ok(await sb.from('perfiles').update({ modo_avanzado: v }).eq('user_id', user.id)); srv.perfil.modo_avanzado = v; saveCache(); ajTab = v ? 'av' : 'cuenta'; ajSec = null; render(); window.scrollTo(0, 0); toast(v ? 'Modo avanzado activado' : 'Modo avanzado desactivado'); corte(); } catch (x) { b.disabled = false; fallo(); } }
    else if (a === 'archivo') input.click();
    else if (a === 'cancelar') { pendiente = null; render(); }
    else if (a === 'nuevo') { const d = pendiente; pendiente = null; render(); openSheet({ tipo: 'gasto', monto: d.monto, fecha: d.fecha }); llenar(d); }
    else if (a === 'unir') { const m = movs.find(x => x.id === b.dataset.id), d = pendiente; if (!m || !d) return; pendiente = null; const copia = Object.assign({}, m); delete copia.id;
      try { await db.doc('movs/' + m.id).set(Object.assign({}, copia, { factura: deMov(d) })); render(); toast(d.pago === 'efectivo' ? 'Factura agregada. Dice que pagaste en efectivo.' : 'Factura agregada', () => db.doc('movs/' + m.id).set(Object.assign({}, copia, { factura: null }))); } catch (x) { pendiente = d; render(); fallo(); } }
    else if (a === 'bien') { const id = newId(); abiertos.add('b-' + id); await guardarBien({ id, nombre: 'Nuevo bien', tipo: 'otro', valor: 0 }); const i = document.getElementById('bn-' + id); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); i.select(); } }
    else if (a === 'quitarbien') { const x = srv.bienes.find(z => z.id === b.dataset.id); if (!x) return; const prev = srv.bienes; srv.bienes = prev.filter(z => z !== x); render();
      try { ok(await sb.from('bienes').update({ borrado_en: new Date().toISOString() }).eq('id', x.id)); corte(); toast('Bien quitado', () => guardarBien(x)); } catch (y) { srv.bienes = prev; render(); fallo(); } }
    else if (a === 'pdf' || a === 'excel') { const t = b.textContent; b.disabled = true; b.textContent = 'Preparando…';
      try { const blob = a === 'pdf' ? await pdf(anio) : excel(anio); bajar(blob, `mis-quincenas-informe-${anio}.${a === 'pdf' ? 'pdf' : 'xlsx'}`); toast('Informe descargado'); } catch (x) { console.warn(x); toast(a === 'pdf' ? 'No se pudo crear. La primera vez necesita internet.' : 'No se pudo crear el archivo.'); }
      b.disabled = false; b.textContent = t; }
  });

  /* ---------- Informe anual ---------- */
  function bajar(blob, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  function porCategoria(a, tipo) { const o = {}; del(a).filter(m => m.tipo === tipo).forEach(m => { const n = nombreCat(m); o[n] = (o[n] || 0) + m.monto; }); return Object.entries(o).sort((x, y) => y[1] - x[1]); }
  const estado = (x, a) => x.iva || x.pasa.length ? 'Parece obligado a declarar' : x.incompleto ? 'Año incompleto: faltan datos' : a < hoyA() ? 'No pasa ningún tope con lo anotado' : 'No pasa ningún tope por ahora';
  async function pdf(a) {
    if (!window.jspdf) await new Promise((si, no) => { const s = document.createElement('script'); s.src = 'vendor/jspdf-4.2.1.js'; s.onload = si; s.onerror = () => { s.remove(); no(new Error('red')); }; document.head.appendChild(s); });
    const D = new jspdf.jsPDF({ unit: 'pt', format: 'letter' }), W = 612, M = 48, x = renta(a), f = facturas(a), p = a === hoyA() ? patrimonio() : null, cop = n => n == null ? 'Sin dato' : fmt(n).replace('−', '-').replace(/\u00a0/g, ' '); let y;
    const lim = t => String(t ?? '').replace(/[^\x20-\x7e\xa0-\xff]/g, c => ({ '“': '"', '”': '"', '’': "'", '–': '-', '—': '-' }[c] || '')), L = (t, w) => { t = lim(t); while (t.length > 3 && D.getTextWidth(t) > w) t = t.slice(0, -2).trimEnd() + (t.length > 4 ? '.' : ''); return t; };
    const cabe = h => { if (y + h > 740) { D.addPage(); y = 56; } }, tinta = (c, s, b) => { D.setTextColor(...c); D.setFontSize(s); D.setFont('helvetica', b ? 'bold' : 'normal'); }, N = [18, 28, 43], G = [89, 97, 110];
    const hoyL = +today().slice(8) + ' de ' + MES[+today().slice(5, 7) - 1] + ' de ' + hoyA(), titulo = t => { cabe(70); y += 14; tinta(N, 13, 1); D.text(lim(t), M, y); y += 8; D.setDrawColor(18, 28, 43); D.setLineWidth(.8); D.line(M, y, W - M, y); y += 16; };
    const tabla = (cols, filas) => { const cab = () => { tinta(G, 8.5, 1); cols.forEach(c => D.text(lim(c.t), c.d ? c.x + c.w : c.x, y, { align: c.d ? 'right' : 'left' })); y += 14; }; cab();
      filas.forEach(r => { if (y + 16 > 740) { D.addPage(); y = 56; cab(); } r.v.forEach((v, i) => { const c = cols[i]; tinta(N, 9.5, r.b); D.text(L(v, c.w), c.d ? c.x + c.w : c.x, y, { align: c.d ? 'right' : 'left' }); }); y += 5; D.setDrawColor(218, 222, 228); D.setLineWidth(.5); D.line(M, y, W - M, y); y += 12; }); };
    const nota = t => { tinta(G, 9); const l = D.splitTextToSize(lim(t), W - 2 * M); cabe(l.length * 12 + 4); D.text(l, M, y); y += l.length * 12 + 4; };
    D.setFillColor(15, 39, 71); D.rect(0, 0, W, 104, 'F'); D.setTextColor(255, 255, 255); D.setFont('helvetica', 'normal'); D.setFontSize(10); D.text('Mis Quincenas', M, 36); D.setFont('helvetica', 'bold'); D.setFontSize(21); D.text('Informe anual ' + a, M, 62); D.setFont('helvetica', 'normal'); D.setFontSize(10); D.text(lim((cfg.nombre ? cfg.nombre + '. ' : '') + 'Generado el ' + hoyL), M, 82); y = 126;
    nota('Resumen hecho con lo que la persona anotó. No es una declaración de renta ni un certificado. Los valores son estimados y debe revisarlos un contador.');
    titulo('Topes para declarar renta'); tinta(N, 10.5, 1); D.text(estado(x, a), M, y); y += 18;
    tabla([{ t: 'Concepto', x: M, w: 230 }, { t: 'Valor', x: 290, w: 100, d: 1 }, { t: 'Tope', x: 400, w: 90, d: 1 }, { t: 'Uso', x: 500, w: 64, d: 1 }], x.filas.map(q => ({ v: [q.n, cop(q.v), cop(q.t), q.v == null ? '' : Math.floor(q.p * 100) + '%'], b: q.pasa })));
    nota(`UVT ${a}: ${cop(x.u)}${provisional(a) ? ' (provisional)' : ''}. ` + (x.previos || x.cprev ? `Incluye valores escritos a mano por meses anteriores a la app: ingresos ${cop(x.previos)}, compras ${cop(x.cprev)}. ` : x.incompleto ? `Los movimientos empiezan ${x.primera ? 'el ' + conAnio(x.primera) : 'sin datos'}; falta lo anterior. ` : '') + `El sueldo se anota neto y aquí se calculó antes de salud y pensión (${cfg.ssPct}%).`);
    const c2 = [{ t: 'Categoría', x: M, w: 340 }, { t: 'Total', x: 440, w: 124, d: 1 }], porCat = (t, tipo) => { const l = porCategoria(a, tipo); if (!l.length) return; titulo(t); tabla(c2, l.map(([n, v]) => ({ v: [n, cop(v)] })).concat({ v: ['Total', cop(l.reduce((s, q) => s + q[1], 0))], b: 1 })); };
    porCat('Ingresos anotados (lo que llegó)', 'ingreso'); porCat('Gastos y pagos', 'gasto'); porCat('Ahorro', 'ahorro');
    if (p) { titulo('Patrimonio al ' + hoyL); tabla(c2.map((c, i) => i ? { ...c, t: 'Valor' } : { ...c, t: 'Concepto' }), p.bienes.concat(p.auto.filter(q => q.valor)).map(q => ({ v: [q.nombre, cop(q.valor)] })).concat({ v: ['Patrimonio bruto', cop(p.bruto)], b: 1 }, p.deudas.map(q => ({ v: ['Deuda: ' + q.nombre, cop(-q.valor)] })), { v: ['Patrimonio neto', cop(p.neto)], b: 1 })); nota('Los bienes van con el valor que escribió la persona, no con el costo o avalúo fiscal.'); }
    titulo('Facturas electrónicas'); if (!f.l.length) nota('No hay facturas electrónicas marcadas en este año.');
    else { nota(`Compras que cumplen el pago electrónico: ${cop(f.total)}. El 1% es ${cop(f.resta)} (máximo ${cop(f.tope)}). Falta verificar que cada factura esté a nombre del declarante.`); y += 6;
      f.l.slice().reverse().forEach(m => { const q = m.factura; cabe(q.cufe ? 40 : 28); tinta(N, 9.5, 1); D.text(L(m.fecha + '  ' + (q.vendedor || m.nota || nombreCat(m)), 380), M, y); D.text(cop(m.monto), W - M, y, { align: 'right' }); y += 12; tinta(G, 8);
        D.text(L([q.nit && 'NIT ' + q.nit, q.numero && 'Factura ' + q.numero, q.electronico ? 'Pago electrónico' : 'Pago en efectivo o sin confirmar'].filter(Boolean).join('   '), W - 2 * M), M, y); y += 10;
        if (q.cufe) { D.setFontSize(6.6); D.text(D.splitTextToSize('CUFE ' + lim(q.cufe), W - 2 * M), M, y); y += 9; } D.setDrawColor(218, 222, 228); D.setLineWidth(.5); D.line(M, y - 3, W - M, y - 3); y += 10; }); }
    const n = D.getNumberOfPages(); for (let i = 1; i <= n; i++) { D.setPage(i); tinta(G, 8); D.text('Estimado. No reemplaza a un contador ni a la DIAN.', M, 768); D.text(`Página ${i} de ${n}`, W - M, 768, { align: 'right' }); }
    return D.output('blob');
  }
  /* Excel (.xlsx) sin librerías: un ZIP sin comprimir con cuatro hojas */
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
  function zip(arch) { const en = new TextEncoder(), partes = [], dir = []; let pos = 0;
    for (const [n, t] of arch) { const nom = en.encode(n), d = en.encode(t), c = CRC(d), h = new DataView(new ArrayBuffer(30)), k = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nom.length, true);
      k.setUint32(0, 0x02014b50, true); k.setUint16(4, 20, true); k.setUint16(6, 20, true); k.setUint16(8, 0x800, true); k.setUint16(14, 0x21, true); k.setUint32(16, c, true); k.setUint32(20, d.length, true); k.setUint32(24, d.length, true); k.setUint16(28, nom.length, true); k.setUint32(42, pos, true);
      partes.push(h.buffer, nom, d); dir.push(k.buffer, nom); pos += 30 + nom.length + d.length; }
    const td = dir.reduce((s, x) => s + x.byteLength, 0), f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, arch.length, true); f.setUint16(10, arch.length, true); f.setUint32(12, td, true); f.setUint32(16, pos, true);
    return new Blob([...partes, ...dir, f.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); }
  function excel(a) {
    const x = renta(a), f = facturas(a), p = a === hoyA() ? patrimonio() : null, X = s => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const col = i => String.fromCharCode(65 + i), H = t => ({ t, s: 1 }), $n = v => v == null ? 'Sin dato' : { n: Math.round(v), s: 2 }, F = d => ({ n: Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)) - Date.UTC(1899, 11, 30)) / 864e5), s: 3 }), P = v => ({ n: v, s: 4 });
    const hoja = (anchos, filas, fija) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0">${fija ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${filas.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => { if (c == null || c === '') return ''; const o = typeof c === 'object' ? c : { t: c }, ref = `r="${col(j)}${i + 1}"${o.s ? ` s="${o.s}"` : ''}`; return 'n' in o ? `<c ${ref}><v>${o.n}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${X(o.t)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData>${fija && filas.length > 1 ? `<autoFilter ref="A1:${col(filas[0].length - 1)}${filas.length}"/>` : ''}</worksheet>`;
    const tipo = { gasto: 'Gasto', ingreso: 'Ingreso', ahorro: 'Ahorro' }, tot = t => porCategoria(a, t).map(([n, v]) => [n, $n(v)]);
    const hojas = [['Resumen', hoja([44, 18, 18, 12], [[H('Informe anual ' + a)], [cfg.nombre || ''], ['Estimado con lo anotado. Debe revisarlo un contador.'], [], [H('Topes para declarar renta'), H('Valor'), H('Tope'), H('Uso')], ...x.filas.map(q => [q.n, $n(q.v), $n(q.t), q.v == null ? '' : P(q.p)]), ['Resultado', estado(x, a)], ['UVT ' + a + (provisional(a) ? ' (provisional)' : ''), $n(x.u)], ['Ingresos anteriores a la app, escritos a mano', $n(x.previos)], ['Compras anteriores a la app, escritas a mano', $n(x.cprev)], [], [H('Compras con factura y pago electrónico'), $n(f.total)], ['1% que podría restar', $n(f.resta)], [], [H('Ingresos anotados'), H('Total')], ...tot('ingreso'), [], [H('Gastos y pagos'), H('Total')], ...tot('gasto'), [], [H('Ahorro'), H('Total')], ...tot('ahorro')])],
      ['Movimientos', hoja([12, 10, 28, 40, 16, 14], [['Fecha', 'Tipo', 'Categoría', 'Nota', 'Valor', 'Factura'].map(H), ...del(a).slice().sort((m, n) => m.fecha.localeCompare(n.fecha)).map(m => [F(m.fecha), tipo[m.tipo], nombreCat(m), m.nota, $n(m.monto), m.factura ? 'Sí' : ''])], true)],
      ['Facturas', hoja([12, 34, 16, 18, 16, 16, 100], [['Fecha', 'Vendedor', 'NIT', 'Número', 'Valor', 'Pago electrónico', 'CUFE'].map(H), ...f.l.slice().reverse().map(m => [F(m.fecha), m.factura.vendedor || m.nota || nombreCat(m), m.factura.nit, m.factura.numero, $n(m.monto), m.factura.electronico ? 'Sí' : 'No', m.factura.cufe])], true)]];
    if (p) hojas.push(['Patrimonio', hoja([40, 18], [[H('Al ' + today()), H('Valor')], ...p.bienes.concat(p.auto).map(q => [q.nombre, $n(q.valor)]), [H('Patrimonio bruto'), $n(p.bruto)], ...p.deudas.map(q => ['Deuda: ' + q.nombre, $n(-q.valor)]), [H('Patrimonio neto'), $n(p.neto)]])]);
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return zip([['[Content_Types].xml', `${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${hojas.map((h, i) => `<sheet name="${h[0]}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${cab}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0;[Red]\\-&quot;$&quot;\\ #,##0"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="9" applyNumberFormat="1"/></cellXfs></styleSheet>`],
      ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, h[1]])]);
  }

  window.Avanzado = { hay, activo, secciones, corte, pintarHoja, esArchivo, recibir, renta, facturas, patrimonio, leerXml, leerArchivo, pdf, excel };
})();
