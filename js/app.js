/* ===== App shell: state, routing, forms, results, BOM ===== */
(function () {
  'use strict';
  const MC = window.MC, E = MC.esc, N = MC.n, C = MC.CONST;
  const $ = (s) => document.querySelector(s);
  const S = { sys: 'metric', cur: '$', basis: 'kg', vals: {}, price: {}, touched: {}, bom: [], name: {}, last: null, cur_id: null };
  const calcById = (id) => MC.CALCS.find((c) => c.id === id);
  const catById = (id) => MC.CATS.find((c) => c.id === id);

  /* ---- persistence (best effort) ---- */
  const KEY = 'metalcalc.v1';
  try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); ['sys', 'cur', 'basis'].forEach((k) => j[k] && (S[k] = j[k])); if (Array.isArray(j.bom)) S.bom = j.bom; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ sys: S.sys, cur: S.cur, basis: S.basis, bom: S.bom })); } catch (e) {} };
  let toastT;
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2200); };

  /* ---- unit helpers ---- */
  const ul = (kind) => (MC.UNITS[S.sys][kind] || '');
  const disp = (kind, si) => MC.sig(MC.toDisp(kind, si, S.sys));
  const unitless = ['num', 'int', 'pct'];
  const BASIS = { kg: 1, t: 1000, lb: C.LB };

  /* ---- state init ---- */
  function init(calc) {
    if (S.vals[calc.id]) return S.vals[calc.id];
    const v = {};
    calc.fields.forEach((f) => {
      if (f.kind === 'rows') v[f.id] = JSON.parse(JSON.stringify(f.defRows));
      else if (f.def !== undefined) v[f.id] = f.def;
      else if (f.kind === 'select') v[f.id] = f.options()[0].value;
    });
    if (calc.metal) { v.metal = calc.metalDef || 'steel'; v.rhoC = 7850; v.alphaC = 12; v.EC = 200; }
    S.vals[calc.id] = v;
    S.price[calc.id] = calc.metal ? MC.metalById(v.metal).price : calc.price || 1;
    return v;
  }

  /* ---- HTML builders ---- */
  function opts(list, val) {
    let h = '', g = null;
    list.forEach((o) => {
      if (o.group !== g) { if (g !== null) h += '</optgroup>'; if (o.group) h += `<optgroup label="${E(o.group)}">`; g = o.group || null; }
      h += `<option value="${E(o.value)}"${String(o.value) === String(val) ? ' selected' : ''}>${E(o.label)}</option>`;
    });
    return h + (g ? '</optgroup>' : '');
  }
  function numInput(attrs, kind, si, suffix) {
    const u = suffix || ul(kind);
    const step = kind === 'int' ? '1' : 'any';
    const neg = kind === 'temp' ? '' : ' min="0"';
    return `<div class="inp${u ? ' hasu' : ''}"><input type="number" inputmode="decimal" step="${step}"${neg} ${attrs} value="${disp(kind, si)}">${u ? `<span class="u">${E(u)}</span>` : ''}</div>`;
  }
  function fieldHTML(calc, f, v) {
    if (f.visible && !f.visible(v)) return '';
    if (f.kind === 'rows') return rowsHTML(f, v);
    const label = typeof f.label === 'function' ? f.label(v) : f.label;
    let ctl;
    if (f.kind === 'select') ctl = `<div class="inp"><select data-f="${f.id}">${opts(f.options(v), v[f.id])}</select></div>`;
    else if (f.kind === 'text') ctl = `<div class="inp"><input class="txt" type="text" data-f="${f.id}" value="${E(v[f.id])}"></div>`;
    else ctl = numInput(`data-f="${f.id}"`, f.kind, v[f.id], f.suffix);
    return `<div class="fld${f.kind === 'select' && String(label).length > 28 ? ' wide' : ''}"><label>${E(label)}</label>${ctl}</div>`;
  }
  function rowsHTML(f, v) {
    const rows = v[f.id];
    const head = f.cols.map((c) => `<th>${E(c.label)}${unitless.includes(c.kind) || c.kind === 'select' || c.kind === 'text' ? '' : ` <span class="units">(${ul(c.kind)})</span>`}</th>`).join('');
    const body = rows.map((row, i) => '<tr>' + f.cols.map((c) => {
      const a = `data-r="${f.id}" data-i="${i}" data-c="${c.id}"`;
      if (c.kind === 'select') return `<td><select ${a}>${opts(c.options(row), row[c.id])}</select></td>`;
      if (c.kind === 'text') return `<td><input type="text" ${a} value="${E(row[c.id])}"></td>`;
      return `<td><input type="number" step="${c.kind === 'int' ? 1 : 'any'}" ${c.kind === 'temp' ? '' : 'min="0"'} ${a} value="${disp(c.kind, row[c.id])}"></td>`;
    }).join('') + `<td><button class="x" type="button" data-act="del" data-r="${f.id}" data-i="${i}" aria-label="Remove row">×</button></td></tr>`).join('');
    return `<div class="tw"><table class="rows"><thead><tr>${head}<th></th></tr></thead><tbody>${body}</tbody></table></div><button class="btn sm" type="button" data-act="add" data-r="${f.id}" style="margin-top:8px">${E(f.addLabel || '+ Add row')}</button>` +
      (f.id === 'rows' && f.cols.some((c) => c.id === 'shape') ? '<p class="hint">a, b, c meaning: straight = a · L-bend = a, b · U-bar = base a, leg b · stirrup = a × b · ring = Ø a, lap b · crank = a, height b · mesh = a × b, spacing c. Dimensions are out-to-out.</p>' : '');
  }
  function metalHTML(calc, v) {
    let h = `<div class="fld wide"><label>Metal / alloy</label><div class="inp"><select data-m="metal">${opts(MC.METALS.map((m) => ({ value: m.id, label: `${m.name} — ${m.rho}`, group: m.g })).concat([{ value: 'custom', label: 'Custom alloy (enter density)', group: 'Custom' }]), v.metal)}</select></div></div>`;
    const rho = MC.rho(v);
    if (v.metal === 'custom') {
      h += `<div class="fld"><label>Custom density</label>${numInput('data-m="rhoC"', 'num', v.rhoC, 'kg/m³')}</div>`;
      if (calc.thermal) h += `<div class="fld"><label>Custom α</label>${numInput('data-m="alphaC"', 'num', v.alphaC, '×10⁻⁶/°C')}</div><div class="fld"><label>Elastic modulus E</label>${numInput('data-m="EC"', 'num', v.EC, 'GPa')}</div>`;
    }
    return h + `<p class="hint" id="rhoHint">Density ρ = ${N(rho, 0)} kg/m³ (${N(rho * 0.062428, 1)} lb/ft³)</p>`;
  }
  function priceHTML(calc) {
    const id = calc.id, p = S.price[id] / BASIS[S.basis];
    return `<div class="panel"><h3>Cost estimate (optional)</h3>
      <div class="fld"><label>Unit price</label><div class="inp"><input type="number" min="0" step="any" data-p="price" value="${MC.sig(p)}"></div></div>
      <div class="fld"><label>Price basis</label><div class="inp"><select data-p="basis">${opts([{ value: 'kg', label: 'per kg' }, { value: 't', label: 'per metric ton' }, { value: 'lb', label: 'per lb' }], S.basis)}</select></div></div>
      <div class="fld"><label>Currency symbol</label><div class="inp"><input class="txt" type="text" maxlength="4" data-p="cur" value="${E(S.cur)}"></div></div>
      <p class="hint">Default price is an indicative placeholder for the selected metal — replace it with your quotation.</p></div>`;
  }
  function formHTML(calc) {
    const v = S.vals[calc.id];
    return (calc.metal ? `<div class="panel"><h3>Material</h3>${metalHTML(calc, v)}</div>` : '') +
      `<div class="panel"><h3>Inputs <span class="units">· ${S.sys === 'metric' ? 'mm / m / kg' : 'in / ft / lb'}</span></h3>${calc.fields.map((f) => fieldHTML(calc, f, v)).join('')}</div>` +
      (calc.kind === 'weight' && !calc.noPrice ? priceHTML(calc) : '');
  }

  /* ---- results ---- */
  const tile = (l, v, u, s, alt) => `<div class="tile${alt ? ' alt' : ''}"><div class="tl">${l}</div><div class="tv">${v}<small>${u}</small></div>${s ? `<div class="ts">${s}</div>` : ''}</div>`;
  function resultHTML(calc, res, cost) {
    if (res.error) return `<div class="err"><b>Check inputs.</b> ${E(res.error)}</div>`;
    const imp = S.sys === 'imperial', t = [];
    if (res.unitKgM != null) {
      const lbft = res.unitKgM * C.LBFT;
      t.push(imp ? tile('Unit weight', N(lbft, 3), 'lb/ft', `${N(res.unitKgM, 3)} kg/m`) : tile('Unit weight', N(res.unitKgM, 3), 'kg/m', `${N(lbft, 3)} lb/ft`));
    }
    if (res.totalKg != null) {
      const kg = res.totalKg, lb = kg / C.LB, lab = res.weightLabel || 'Total weight';
      t.push(imp ? tile(lab, N(lb, 1), 'lb', `${N(kg, 2)} kg`) : tile(lab, N(kg, 2), 'kg', `${N(lb, 1)} lb`));
      t.push(tile('Metric tons', N(kg / 1000, 4), 't', `${N(kg / 1000 * 1.1023113, 4)} short tons`, 1));
    }
    if (res.areaM2 != null) t.push(imp ? tile('Surface area', N(res.areaM2 / C.FT2, 2), 'ft²', `${N(res.areaM2, 3)} m²`, 1) : tile('Surface area', N(res.areaM2, 3), 'm²', `${N(res.areaM2 / C.FT2, 2)} ft²`, 1));
    if (cost != null) t.push(tile('Estimated cost', `${E(S.cur)}${N(cost, 2)}`, '', calc.noPrice ? 'from applied rate' : `@ ${E(S.cur)}${N(S.price[calc.id] / BASIS[S.basis], 3)} ${S.basis === 'kg' ? '/kg' : S.basis === 't' ? '/t' : '/lb'}`, 1));
    let h = t.length ? `<div class="tiles">${t.join('')}</div>` : '';
    (res.warn || []).forEach((w) => (h += `<div class="warn">${E(w)}</div>`));
    if (res.rows && res.rows.length) h += `<div class="panel"><h3>Results & properties</h3><table class="kv">${res.rows.map((r) => `<tr><td>${E(r[0])}</td><td>${E(r[1])}</td></tr>`).join('')}</table></div>`;
    (res.tables || []).forEach((tb) => (h += `<div class="panel"><h3>${E(tb.title)}</h3><div class="tw"><table class="dt"><thead><tr>${tb.head.map((x) => `<th>${E(x)}</th>`).join('')}</tr></thead><tbody>${tb.rows.map((r) => `<tr>${r.map((c) => `<td>${E(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`));
    h += `<div class="panel"><h3>Calculation steps</h3><ol class="steps">${res.steps.map((s) => `<li>${E(s)}</li>`).join('')}</ol><p class="note">Steps are shown in base units (mm, m, kg) so every formula can be checked by hand.</p></div>`;
    return h;
  }
  function update() {
    const calc = calcById(S.cur_id); if (!calc) return;
    const v = S.vals[calc.id]; let res, cost = null;
    try { res = calc.compute(v, { sys: S.sys, price: S.price[calc.id] }); } catch (e) { res = { error: 'Calculation error: ' + e.message }; }
    if (!res.error && calc.kind === 'weight') cost = res.cost != null ? res.cost : (res.totalKg != null && !calc.noPrice ? res.totalKg * S.price[calc.id] : null);
    S.last = { calc, res, cost };
    $('#res').innerHTML = resultHTML(calc, res, cost);
    const ok = !res.error && calc.kind === 'weight' && res.totalKg != null;
    const box = $('#bomBox'); if (box) { box.style.display = calc.kind === 'weight' ? '' : 'none'; const i = $('#bomName'); if (i) i.placeholder = (res && res.summary) || 'Item description'; $('#bomAdd').disabled = !ok; }
    const mb = $('#mbar');
    if (calc.kind === 'weight') { mb.hidden = false; mb.innerHTML = ok ? `<div><span>Total weight</span><br><b>${S.sys === 'imperial' ? N(res.totalKg / C.LB, 1) + ' lb' : N(res.totalKg, 2) + ' kg'}</b></div><span></span><button class="btn amber" data-act="bomadd" ${ok ? '' : 'disabled'}>Add to BOM</button>` : '<span>Check inputs</span>'; }
    else mb.hidden = true;
    const rh = $('#rhoHint'); if (rh) { const rho = MC.rho(v); rh.textContent = `Density ρ = ${N(rho, 0)} kg/m³ (${N(rho * 0.062428, 1)} lb/ft³)`; }
  }

  /* ---- views ---- */
  function cardHTML(c) {
    return `<a class="card" href="#calc-${c.id}" data-q="${E((c.title + ' ' + c.sub + ' ' + (c.keywords || '')).toLowerCase())}"><span class="art">${MC.ICONS[c.id] || ''}</span><span class="meta"><h3>${E(c.title)}</h3><p>${E(c.sub)}</p><span class="tag">${E(catById(c.cat).name)}</span></span></a>`;
  }
  function catSection(cat, link) {
    const list = MC.CALCS.filter((c) => c.cat === cat.id);
    return `<section class="cat" id="sec-${cat.id}"><div class="cat-h"><span class="code">${cat.code}</span><h2>${E(cat.name)}</h2><p>${E(cat.blurb)}</p>${link ? `<a href="#cat-${cat.id}">Open category →</a>` : ''}</div><div class="grid">${list.map(cardHTML).join('')}</div></section>`;
  }
  const catPills = (active) => MC.CATS.map((c) => `<a class="pill${c.id === active ? ' on' : ''}" href="#cat-${c.id}">${E(c.name.replace(' Engineering', ''))}</a>`).join('');

  function viewHome() {
    document.body.className = ''; $('#mbar').hidden = true;
    $('#app').innerHTML = `<section class="hero"><h1>Metal Calculator</h1><p>Weight, section and material calculators for structural, mechanical, civil, architectural and electrical work. Live results, metric &amp; imperial, and a project BOM you can export.</p>
      <div class="hero-row"><input id="q" class="search" type="search" placeholder="Search calculators (e.g. rebar, busbar, ISMB, rail)…" aria-label="Search calculators">${MC.CATS.map((c) => `<a class="chip" href="#sec-${c.id}" data-jump="${c.id}">${E(c.name.replace(' Engineering', ''))}</a>`).join('')}</div></section>` +
      MC.CATS.map((c) => catSection(c, true)).join('') + '<p class="note" style="margin:30px 0">Section tables list approximate nominal dimensions; always confirm against the supplier catalogue before ordering. Results assume the stated densities.</p>';
    $('#q').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll('.card').forEach((c) => (c.style.display = !q || c.dataset.q.includes(q) ? '' : 'none'));
      document.querySelectorAll('.cat').forEach((s) => (s.style.display = [...s.querySelectorAll('.card')].some((c) => c.style.display !== 'none') ? '' : 'none'));
    });
    document.querySelectorAll('[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const el = $('#sec-' + a.dataset.jump); el && el.scrollIntoView({ behavior: 'smooth' }); }));
  }
  function viewCat(id) {
    const cat = catById(id); document.body.className = ''; $('#mbar').hidden = true;
    $('#app').innerHTML = `<div class="crumbs"><a class="pill back" href="#home">← Homepage</a>${catPills(id)}</div>` + catSection(cat, false);
  }
  function viewCalc(id) {
    const calc = calcById(id), cat = catById(calc.cat); S.cur_id = id; init(calc);
    document.body.className = 'calc';
    $('#app').innerHTML = `<div class="crumbs"><a class="pill back" href="#home">← Homepage</a><a class="pill" href="#cat-${cat.id}">All ${E(cat.name.replace(' Engineering', ''))}</a>${catPills(cat.id)}</div>
      <div class="sib" aria-label="Calculators in ${E(cat.name)}">${MC.CALCS.filter((c) => c.cat === cat.id).map((c) => `<a class="pill${c.id === id ? ' on' : ''}" href="#calc-${c.id}">${E(c.title.split(' (')[0])}</a>`).join('')}</div>
      <div class="chead"><span class="art">${MC.ICONS[id] || ''}</span><div><h1>${E(calc.title)}</h1><p>${E(calc.sub)}</p></div></div>
      <div class="cols"><div id="form"></div><div class="results"><div id="res"></div>
      <div class="panel" id="bomBox"><h3>Project BOM / schedule</h3><div class="addbox"><input id="bomName" class="txt" type="text" placeholder="Item description" value="${E(S.name[id] || '')}" aria-label="BOM item description"><button id="bomAdd" class="btn amber" type="button" data-act="bomadd">Add to Project BOM</button></div><p class="note">Adds the current result as a line item. Open “Project BOM” (top right) to review, export CSV or print.</p></div></div></div>`;
    $('#form').innerHTML = formHTML(calc);
    update();
  }
  function route() {
    const h = (location.hash || '#home').slice(1);
    window.scrollTo(0, 0);
    if (h.startsWith('calc-') && calcById(h.slice(5))) viewCalc(h.slice(5));
    else if (h.startsWith('cat-') && catById(h.slice(4))) viewCat(h.slice(4));
    else if (h.startsWith('sec-')) { viewHome(); const el = $('#' + h); el && el.scrollIntoView(); }
    else viewHome();
  }

  /* ---- form events ---- */
  function reflow() { const calc = calcById(S.cur_id), f = $('#form'), y = window.scrollY; f.innerHTML = formHTML(calc); window.scrollTo(0, y); }
  const rowsField = (calc, id) => calc.fields.find((f) => f.id === id);
  document.addEventListener('input', (e) => {
    const t = e.target, calc = calcById(S.cur_id); if (!calc || !$('#form') || !$('#form').contains(t)) {
      if (t.id === 'bomName' && calc) S.name[calc.id] = t.value; return;
    }
    const v = S.vals[calc.id], raw = t.value;
    if (t.dataset.p) {
      if (t.dataset.p === 'price') { S.price[calc.id] = (parseFloat(raw) || 0) * BASIS[S.basis]; S.touched[calc.id] = true; }
      else if (t.dataset.p === 'cur') { S.cur = raw; save(); }
    } else if (t.dataset.m) { v[t.dataset.m] = parseFloat(raw) || 0; }
    else if (t.dataset.r) {
      const f = rowsField(calc, t.dataset.r), row = v[f.id][+t.dataset.i], col = f.cols.find((c) => c.id === t.dataset.c);
      row[col.id] = col.kind === 'text' ? raw : MC.fromDisp(col.kind, parseFloat(raw) || 0, S.sys);
      if (col.tp) { row[col.tp] = 'custom'; const s = document.querySelector(`select[data-r="${f.id}"][data-i="${t.dataset.i}"][data-c="${col.tp}"]`); if (s) s.value = 'custom'; }
    } else if (t.dataset.f) {
      const f = calc.fields.find((x) => x.id === t.dataset.f);
      v[f.id] = f.kind === 'text' ? raw : MC.fromDisp(f.kind, parseFloat(raw) || 0, S.sys);
      if (f.tp === 1) { v.preset = 'custom'; const s = document.querySelector('select[data-f="preset"]'); if (s) s.value = 'custom'; }
    }
    update();
  });
  document.addEventListener('change', (e) => {
    const t = e.target, calc = calcById(S.cur_id); if (!calc || !$('#form') || !$('#form').contains(t) || t.tagName !== 'SELECT') return;
    const v = S.vals[calc.id];
    if (t.dataset.p === 'basis') { S.basis = t.value; save(); reflow(); update(); return; }
    if (t.dataset.m === 'metal') { v.metal = t.value; if (!S.touched[calc.id] && t.value !== 'custom') S.price[calc.id] = MC.metalById(t.value).price; reflow(); update(); return; }
    if (t.dataset.r) {
      const f = rowsField(calc, t.dataset.r), row = v[f.id][+t.dataset.i], col = f.cols.find((c) => c.id === t.dataset.c);
      row[col.id] = col.num ? +t.value : t.value; if (f.onRow) f.onRow(row, col.id); reflow(); update(); return;
    }
    if (t.dataset.f) { const f = calc.fields.find((x) => x.id === t.dataset.f); v[f.id] = t.value; if (f.onChange) f.onChange(v, t.value); reflow(); update(); }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, calc = calcById(S.cur_id);
    if (act === 'add' || act === 'del') {
      const f = rowsField(calc, b.dataset.r), rows = S.vals[calc.id][f.id];
      if (act === 'add') { const nr = {}; f.cols.forEach((c) => (nr[c.id] = c.def)); if (f.onRow) f.onRow(nr, 'sec'); rows.push(nr); } else rows.splice(+b.dataset.i, 1);
      reflow(); update();
    } else if (act === 'bomadd') addToBom();
    else if (act === 'rmbom') { S.bom.splice(+b.dataset.i, 1); save(); renderBom(); badge(); }
    else if (act === 'clearbom') { S.bom = []; save(); renderBom(); badge(); }
    else if (act === 'copycsv') copyCsv();
    else if (act === 'printbom') openPrint();
    else if (act === 'doprint') { try { window.print(); } catch (x) { toast('Use your browser’s Print command (Ctrl/Cmd + P).'); } }
    else if (act === 'closeprint') $('#printModal').hidden = true;
    else if (act === 'closebom') closeDrawer();
  });

  /* ---- units ---- */
  function setSys(s) { S.sys = s; save(); $('#uMetric').classList.toggle('on', s === 'metric'); $('#uImp').classList.toggle('on', s === 'imperial'); if (S.cur_id && location.hash.startsWith('#calc-')) { reflow(); update(); } }
  $('#uMetric').onclick = () => setSys('metric'); $('#uImp').onclick = () => setSys('imperial');

  /* ---- BOM ---- */
  const badge = () => ($('#bomCount').textContent = S.bom.length);
  function addToBom() {
    const l = S.last; if (!l || l.res.error || l.res.totalKg == null) return;
    const nm = ($('#bomName') && $('#bomName').value.trim()) || l.res.summary || l.calc.title;
    S.bom.push({ calc: l.calc.title, name: nm, qty: l.res.qtyText || '', unit: l.res.unitKgM != null ? l.res.unitKgM : null, kg: l.res.totalKg, area: l.res.areaM2 != null ? l.res.areaM2 : null, cost: l.cost != null ? l.cost : 0, cur: S.cur });
    save(); badge(); toast(`Added to BOM: ${nm}`);
  }
  const totals = () => S.bom.reduce((a, i) => ({ kg: a.kg + i.kg, area: a.area + (i.area || 0), cost: a.cost + (i.cost || 0) }), { kg: 0, area: 0, cost: 0 });
  function renderBom() {
    const T = totals(), d = $('#drawer');
    const body = S.bom.length ? `<div class="tw"><table class="dt"><thead><tr><th>#</th><th>Item</th><th>Qty / size</th><th>kg</th><th>Area m²</th><th>Cost</th><th></th></tr></thead><tbody>${S.bom.map((i, n) => `<tr><td>${n + 1}</td><td><b>${E(i.name)}</b><br><span class="units">${E(i.calc)}</span></td><td>${E(i.qty)}</td><td>${N(i.kg, 2)}</td><td>${i.area != null ? N(i.area, 2) : '—'}</td><td>${E(i.cur || S.cur)}${N(i.cost, 2)}</td><td><button class="x" style="background:none;border:0;color:#b3261e;font-size:18px" data-act="rmbom" data-i="${n}" aria-label="Remove">×</button></td></tr>`).join('')}<tr class="gt"><td></td><td>GRAND TOTAL</td><td></td><td>${N(T.kg, 2)}</td><td>${N(T.area, 2)}</td><td>${E(S.cur)}${N(T.cost, 2)}</td><td></td></tr></tbody></table></div>
      <div class="tiles" style="margin-top:14px">${tile('Total weight', N(T.kg, 2), 'kg', `${N(T.kg / C.LB, 1)} lb`)}${tile('Metric tons', N(T.kg / 1000, 3), 't', '', 1)}${tile('Total cost', E(S.cur) + N(T.cost, 2), '', '', 1)}</div><textarea id="csvBox" class="csv" readonly hidden></textarea>`
      : '<div class="empty"><b>Your BOM is empty.</b><br>Open any calculator and press “Add to Project BOM”.</div>';
    d.innerHTML = `<div class="dh"><h2>Project BOM / Schedule</h2><button class="btn dark sm" data-act="closebom">Close ✕</button></div><div class="db">${body}</div>` +
      (S.bom.length ? `<div class="df"><button class="btn amber" data-act="copycsv">Copy CSV</button><button class="btn" data-act="printbom">Print-ready summary</button><button class="btn ghost" data-act="clearbom">Clear all</button></div>` : '');
  }
  function openDrawer() { renderBom(); $('#drawer').hidden = false; $('#scrim').hidden = false; }
  function closeDrawer() { $('#drawer').hidden = true; $('#scrim').hidden = true; }
  $('#bomBtn').onclick = openDrawer; $('#scrim').onclick = closeDrawer;
  const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  function csv() {
    const T = totals();
    const rows = [['No', 'Calculator', 'Item', 'Qty / size', 'Unit weight (kg/m)', 'Total weight (kg)', 'Total weight (t)', 'Total weight (lb)', 'Surface area (m2)', 'Cost']]
      .concat(S.bom.map((i, n) => [n + 1, i.calc, i.name, i.qty, i.unit != null ? i.unit.toFixed(3) : '', i.kg.toFixed(2), (i.kg / 1000).toFixed(4), (i.kg / C.LB).toFixed(1), i.area != null ? i.area.toFixed(3) : '', i.cost.toFixed(2)]))
      .concat([['', '', 'GRAND TOTAL', '', '', T.kg.toFixed(2), (T.kg / 1000).toFixed(4), (T.kg / C.LB).toFixed(1), T.area.toFixed(3), T.cost.toFixed(2)]]);
    return rows.map((r) => r.map(q).join(',')).join('\r\n');
  }
  function copyCsv() {
    const text = csv(), box = $('#csvBox'); if (box) { box.hidden = false; box.value = text; box.focus(); box.select(); }
    try { navigator.clipboard.writeText(text).then(() => toast('CSV copied — paste into Excel / Sheets'), () => toast('Select the CSV text below and copy it')); } catch (e) { toast('Select the CSV text below and copy it'); }
  }
  function openPrint() {
    const T = totals(), m = $('#printModal');
    m.innerHTML = `<div class="mact"><button class="btn amber" data-act="doprint">Print / Save as PDF</button><button class="btn" data-act="closeprint">Close</button></div>
      <div class="sheet"><h1>Metal BOM / Material Schedule</h1><div class="sub">Generated ${new Date().toLocaleDateString()} · ${S.bom.length} items</div>
      <table class="dt"><thead><tr><th>#</th><th>Item</th><th>Qty / size</th><th>kg</th><th>Tonnes</th><th>lb</th><th>Area m²</th><th>Cost</th></tr></thead><tbody>${S.bom.map((i, n) => `<tr><td>${n + 1}</td><td>${E(i.name)}<br><small>${E(i.calc)}</small></td><td>${E(i.qty)}</td><td>${N(i.kg, 2)}</td><td>${N(i.kg / 1000, 3)}</td><td>${N(i.kg / C.LB, 1)}</td><td>${i.area != null ? N(i.area, 2) : '—'}</td><td>${E(i.cur || S.cur)}${N(i.cost, 2)}</td></tr>`).join('')}
      <tr class="gt"><td></td><td>GRAND TOTAL</td><td></td><td>${N(T.kg, 2)}</td><td>${N(T.kg / 1000, 3)}</td><td>${N(T.kg / C.LB, 1)}</td><td>${N(T.area, 2)}</td><td>${E(S.cur)}${N(T.cost, 2)}</td></tr></tbody></table>
      <p class="note">Weights are calculated from nominal dimensions and stated densities; cost uses the unit prices entered per item.</p></div>`;
    m.hidden = false;
  }

  /* ---- boot ---- */
  $('#uMetric').classList.toggle('on', S.sys === 'metric'); $('#uImp').classList.toggle('on', S.sys === 'imperial');
  badge(); window.addEventListener('hashchange', route); route();
})();
