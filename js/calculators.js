/* ===== MC.CALCS — calculator registry. Each calculator = {id,cat,title,sub,fields,compute}. ===== */
(function () {
  'use strict';
  const MC = window.MC, D = MC.DATA, PI = Math.PI;
  const r = (x, d = 2) => (Number.isFinite(x) ? String(+x.toFixed(d)) : '—');
  const N = MC.n;
  const CALCS = (MC.CALCS = []);
  const reg = (c) => CALCS.push(c);
  const qtyOf = (x) => Math.max(0, Math.round(+x || 0));
  const find = (arr, id) => arr.find((x) => x.id === id);

  MC.CATS = [
    { id: 'structural', name: 'Structural Engineering', code: 'ST', blurb: 'Beams, channels, angles, hollow sections, plate and heavy rails' },
    { id: 'mechanical', name: 'Mechanical Engineering', code: 'ME', blurb: 'Bars, pipes, custom sections, billets and thermal expansion' },
    { id: 'civil', name: 'Civil Engineering', code: 'CV', blurb: 'Rebar tonnage, bar bending schedules and framing roll-ups' },
    { id: 'architecture', name: 'Architecture', code: 'AR', blurb: 'Cladding, railings, ornamental metalwork and finishing' },
    { id: 'electrical', name: 'Electrical Engineering', code: 'EL', blurb: 'Busbars, earthing materials and cable support steel' }
  ];

  /* geometry helpers */
  const geo = (MC.geo = {
    angleA: (a, b, t, r1) => t * (a + b - t) + (1 - PI / 4) * (r1 * r1 - 2 * (r1 / 2) * (r1 / 2)),
    tubeA: (D0, t, sq) => (sq ? 4 * t * (D0 - t) : (PI / 4) * (D0 * D0 - (D0 - 2 * t) * (D0 - 2 * t))),
    tubeP: (D0, sq) => (sq ? 4 * D0 : PI * D0)
  });

  /* common linear-member result: A mm², P mm, L m */
  function linear(o) {
    const unit = o.A * 1e-6 * o.rho;
    const total = unit * o.L * o.qty;
    const area = o.P != null ? o.P * 1e-3 * o.L * o.qty : null;
    const steps = (o.steps || []).concat([
      `Unit weight = A × ρ = ${r(o.A, 2)} mm² × 10⁻⁶ × ${r(o.rho, 0)} kg/m³ = ${r(unit, 3)} kg/m`,
      `Total weight = unit weight × length × qty = ${r(unit, 3)} × ${r(o.L, 3)} m × ${o.qty} = ${r(total, 2)} kg`
    ]);
    if (area != null) steps.push(`Surface area = perimeter × length × qty = ${r(o.P, 1)} mm × ${r(o.L, 3)} m × ${o.qty} = ${r(area, 3)} m²`);
    return { unitKgM: unit, totalKg: total, areaM2: area, rows: o.rows || [], steps, summary: o.summary, qtyText: o.qtyText || `${r(o.L, 3)} m × ${o.qty}`, tables: o.tables || [] };
  }

  /* cut-length estimator shared by channels & angles */
  const cutFields = () => [
    { id: 'cut', label: 'Cut length (each piece)', kind: 'len', def: 2.4 },
    { id: 'pieces', label: 'Pieces required', kind: 'int', def: 10 },
    { id: 'stock', label: 'Stock bar length', kind: 'len', def: 12 },
    { id: 'kerf', label: 'Saw kerf / cut loss', kind: 'dim', def: 3 },
    { id: 'basis', label: 'BOM weight basis', kind: 'select', def: 'cut', options: () => [{ value: 'cut', label: 'Cut pieces only' }, { value: 'stock', label: 'Purchased stock bars' }] }
  ];
  function withCut(v, base) {
    const cut = +v.cut, pcs = qtyOf(v.pieces), stock = +v.stock, kerf = (+v.kerf || 0) / 1000;
    const per = Math.floor((stock + kerf) / (cut + kerf) + 1e-9);
    if (!(cut > 0)) return { error: 'Enter a cut length greater than zero.' };
    if (per < 1) return { error: 'Cut length is longer than the stock bar length.' };
    const bars = Math.ceil(pcs / per);
    const unit = base.unitKgM;
    const cutKg = unit * cut * pcs, buyKg = unit * stock * bars;
    const used = per * cut + (per - 1) * kerf;
    const useStock = v.basis === 'stock';
    base.totalKg = useStock ? buyKg : cutKg;
    if (base.areaM2 != null) base.areaM2 = (base.areaM2 / (cut * pcs || 1)) * (useStock ? stock * bars : cut * pcs);
    base.rows = base.rows.concat([
      ['Pieces per stock bar', String(per)], ['Stock bars to purchase', String(bars)],
      ['Offcut per full bar', `${N((stock - used) * 1000, 0)} mm`],
      ['Weight of cut pieces', `${N(cutKg, 2)} kg`], ['Weight of purchased stock', `${N(buyKg, 2)} kg`],
      ['Material utilisation', `${N(pcs * cut / (bars * stock || 1) * 100, 1)} %`]
    ]);
    base.steps.push(`Pieces per bar = ⌊(${r(stock, 2)} + kerf) ÷ (${r(cut, 3)} + kerf)⌋ = ${per};  bars = ⌈${pcs} ÷ ${per}⌉ = ${bars}`);
    base.qtyText = `${pcs} pcs × ${r(cut, 3)} m` + (useStock ? ` (${bars} bars × ${r(stock, 1)} m)` : '');
    return base;
  }

  /* shared "metal" defaults */
  const mt = (id = 'steel') => ({ metal: true, metalDef: id });

  /* ---------------- STRUCTURAL ---------------- */
  reg(Object.assign({
    id: 'ibeam', cat: 'structural', title: 'I-Beam / H-Beam / Wide Flange', sub: 'ISMB · UB · UC · W-shapes — weight & section properties',
    keywords: 'ismb ub uc w flange h beam i-section',
    fields: [
      { id: 'preset', label: 'Standard section', kind: 'select', def: 'ISMB 200',
        options: () => [{ value: 'custom', label: 'Custom dimensions' }].concat(D.IBEAMS.map((s) => ({ value: s.id, label: s.label, group: s.series }))),
        onChange: (v, val) => { const s = find(D.IBEAMS, val); if (s) Object.assign(v, { h: s.h, b: s.b, tw: s.tw, tf: s.tf, r: s.r }); } },
      { id: 'h', label: 'Overall depth, h', kind: 'dim', def: 200, tp: 1 },
      { id: 'b', label: 'Flange width, b', kind: 'dim', def: 100, tp: 1 },
      { id: 'tw', label: 'Web thickness, tw', kind: 'dim', def: 5.7, tp: 1 },
      { id: 'tf', label: 'Flange thickness, tf', kind: 'dim', def: 10.8, tp: 1 },
      { id: 'r', label: 'Root fillet radius, r', kind: 'dim', def: 11, tp: 1 },
      { id: 'L', label: 'Length (each)', kind: 'len', def: 6 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 4 }
    ],
    compute(v) {
      const { h, b, tw, tf, r: rr } = v, rho = MC.rho(v), qty = qtyOf(v.qty);
      if (!(h > 2 * tf && b > tw && tf > 0 && tw > 0)) return { error: 'Check dimensions: depth must exceed 2·tf and flange width must exceed tw.' };
      const hw = h - 2 * tf;
      const A = 2 * b * tf + hw * tw + (4 - PI) * rr * rr;
      const Ix = (b * h ** 3 - (b - tw) * hw ** 3) / 12, Iy = (2 * tf * b ** 3 + hw * tw ** 3) / 12;
      const Zx = Ix / (h / 2), Zy = Iy / (b / 2), Zpx = b * tf * (h - tf) + tw * hw * hw / 4;
      const P = 4 * b + 2 * h - 2 * tw;
      const cat = find(D.IBEAMS, v.preset);
      const out = linear({
        A, P, L: +v.L, qty, rho,
        steps: [`A = 2·b·tf + (h − 2·tf)·tw + (4 − π)·r² = 2×${r(b)}×${r(tf)} + ${r(hw)}×${r(tw)} + 0.858×${r(rr)}² = ${r(A, 1)} mm²`],
        rows: [
          ['Cross-sectional area', `${N(A / 100, 2)} cm²`],
          ['Moment of inertia Ix / Iy', `${N(Ix / 1e4, 1)} / ${N(Iy / 1e4, 1)} cm⁴`],
          ['Elastic modulus Zx / Zy', `${N(Zx / 1e3, 1)} / ${N(Zy / 1e3, 1)} cm³`],
          ['Plastic modulus Zpx', `${N(Zpx / 1e3, 1)} cm³`],
          ['Radius of gyration rx / ry', `${N(Math.sqrt(Ix / A) / 10, 2)} / ${N(Math.sqrt(Iy / A) / 10, 2)} cm`],
          ['Surface area per metre', `${N(P / 1000, 3)} m²/m`]
        ].concat(cat ? [['Catalogue mass (reference)', `${N(cat.mass, 2)} kg/m`]] : []),
        summary: `${cat && v.preset !== 'custom' ? cat.label : `I-section ${r(h)}×${r(b)}×${r(tw)}/${r(tf)}`}`
      });
      return out;
    }
  }, mt()));

  reg(Object.assign({
    id: 'channel', cat: 'structural', title: 'Channels (C / U / ISMC)', sub: 'ISMC · UPN — weight & cut-length estimator',
    keywords: 'channel c u ismc upn cut',
    fields: [
      { id: 'preset', label: 'Standard section', kind: 'select', def: 'ISMC 100',
        options: () => [{ value: 'custom', label: 'Custom dimensions' }].concat(D.CHANNELS.map((s) => ({ value: s.id, label: s.label, group: s.series }))),
        onChange: (v, val) => { const s = find(D.CHANNELS, val); if (s) Object.assign(v, { h: s.h, b: s.b, tw: s.tw, tf: s.tf }); } },
      { id: 'h', label: 'Depth, h', kind: 'dim', def: 100, tp: 1 },
      { id: 'b', label: 'Flange width, b', kind: 'dim', def: 50, tp: 1 },
      { id: 'tw', label: 'Web thickness, tw', kind: 'dim', def: 5.0, tp: 1 },
      { id: 'tf', label: 'Flange thickness (mean), tf', kind: 'dim', def: 7.5, tp: 1 }
    ].concat(cutFields()),
    compute(v) {
      const { h, b, tw, tf } = v, rho = MC.rho(v);
      if (!(h > 2 * tf && b > tw)) return { error: 'Check dimensions.' };
      const A = 2 * b * tf + (h - 2 * tf) * tw, P = 2 * h + 4 * b - 2 * tw;
      const cat = find(D.CHANNELS, v.preset);
      const base = linear({
        A, P, L: +v.cut, qty: qtyOf(v.pieces), rho,
        steps: [`A ≈ 2·b·tf + (h − 2·tf)·tw = ${r(A, 1)} mm²  (fillets ignored)`],
        rows: [['Cross-sectional area', `${N(A / 100, 2)} cm²`], ['Surface area per metre', `${N(P / 1000, 3)} m²/m`]].concat(cat ? [['Catalogue mass (reference)', `${N(cat.mass, 2)} kg/m`]] : []),
        summary: cat && v.preset !== 'custom' ? cat.label : `Channel ${r(h)}×${r(b)}×${r(tw)}`
      });
      return withCut(v, base);
    }
  }, mt()));

  reg(Object.assign({
    id: 'angle', cat: 'structural', title: 'Angles (Equal & Unequal L)', sub: 'ISA / L-sections — weight & cut-length estimator',
    keywords: 'angle l equal unequal isa cut',
    fields: [
      { id: 'preset', label: 'Standard section', kind: 'select', def: 'ISA 50×50×6',
        options: () => [{ value: 'custom', label: 'Custom dimensions' }].concat(D.ANGLES.map((s) => ({ value: s.id, label: s.id, group: s.series }))),
        onChange: (v, val) => { const s = find(D.ANGLES, val); if (s) Object.assign(v, { a: s.a, b: s.b, t: s.t, r1: s.t }); } },
      { id: 'a', label: 'Leg A', kind: 'dim', def: 50, tp: 1 },
      { id: 'b', label: 'Leg B', kind: 'dim', def: 50, tp: 1 },
      { id: 't', label: 'Thickness, t', kind: 'dim', def: 6, tp: 1 },
      { id: 'r1', label: 'Root radius, r1', kind: 'dim', def: 6, tp: 1 }
    ].concat(cutFields()),
    compute(v) {
      const { a, b, t, r1 } = v, rho = MC.rho(v);
      if (!(t > 0 && a > t && b > t)) return { error: 'Legs must be larger than thickness.' };
      const A = geo.angleA(a, b, t, r1), P = 2 * (a + b);
      const base = linear({
        A, P, L: +v.cut, qty: qtyOf(v.pieces), rho,
        steps: [`A = t·(a + b − t) + (1 − π/4)·(r1² − 2·r2²) = ${r(t)}×${r(a + b - t)} + … = ${r(A, 1)} mm²  (r2 = r1/2)`],
        rows: [['Cross-sectional area', `${N(A / 100, 2)} cm²`], ['Surface area per metre', `${N(P / 1000, 3)} m²/m`]],
        summary: `Angle ${r(a)}×${r(b)}×${r(t)}`
      });
      return withCut(v, base);
    }
  }, mt()));

  reg(Object.assign({
    id: 'hollow', cat: 'structural', title: 'Hollow Sections (SHS / RHS / CHS)', sub: 'Square, rectangular & circular tubes — weight & surface area',
    keywords: 'shs rhs chs tube pipe hollow square rectangular circular',
    fields: [
      { id: 'preset', label: 'Standard section', kind: 'select', def: 'SHS 100×100×5',
        options: () => [{ value: 'custom', label: 'Custom dimensions' }].concat(D.HOLLOW.map((s) => ({ value: s.id, label: s.id, group: s.series }))),
        onChange: (v, val) => { const s = find(D.HOLLOW, val); if (s) Object.assign(v, { shape: s.shape, B: s.B, H: s.H, t: s.t }); } },
      { id: 'shape', label: 'Shape', kind: 'select', def: 'SHS', tp: 1, options: () => [{ value: 'SHS', label: 'Square (SHS)' }, { value: 'RHS', label: 'Rectangular (RHS)' }, { value: 'CHS', label: 'Circular (CHS)' }] },
      { id: 'B', label: (v) => (v.shape === 'CHS' ? 'Outside diameter, D' : v.shape === 'SHS' ? 'Side, B' : 'Width, B'), kind: 'dim', def: 100, tp: 1 },
      { id: 'H', label: 'Height, H', kind: 'dim', def: 100, tp: 1, visible: (v) => v.shape === 'RHS' },
      { id: 't', label: 'Wall thickness, t', kind: 'dim', def: 5, tp: 1 },
      { id: 'k', label: 'Outer corner radius (× t)', kind: 'num', def: 1.5, visible: (v) => v.shape !== 'CHS' },
      { id: 'sa', label: 'Surface area basis', kind: 'select', def: 'ext', options: () => [{ value: 'ext', label: 'External only' }, { value: 'both', label: 'External + internal' }] },
      { id: 'L', label: 'Length (each)', kind: 'len', def: 6 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 10 }
    ],
    compute(v) {
      const rho = MC.rho(v), t = v.t, qty = qtyOf(v.qty);
      let A, Po, Pi, txt;
      if (v.shape === 'CHS') {
        const Dd = v.B; if (!(Dd > 2 * t && t > 0)) return { error: 'Wall too thick for diameter.' };
        A = (PI / 4) * (Dd * Dd - (Dd - 2 * t) ** 2); Po = PI * Dd; Pi = PI * (Dd - 2 * t);
        txt = `A = π/4·(D² − (D − 2t)²) = ${r(A, 1)} mm²`;
      } else {
        const B = v.B, H = v.shape === 'SHS' ? v.B : v.H, ro = v.k * t, ri = Math.max(ro - t, 0);
        if (!(B > 2 * t && H > 2 * t && t > 0)) return { error: 'Wall too thick for section size.' };
        const Ao = B * H - (4 - PI) * ro * ro, Ai = (B - 2 * t) * (H - 2 * t) - (4 - PI) * ri * ri;
        A = Ao - Ai; Po = 2 * (B + H) - 8 * ro + 2 * PI * ro; Pi = 2 * (B - 2 * t + H - 2 * t) - 8 * ri + 2 * PI * ri;
        txt = `A = outer − inner = (B·H − (4−π)·ro²) − ((B−2t)(H−2t) − (4−π)·ri²) = ${r(A, 1)} mm²  (ro = ${r(ro, 2)}, ri = ${r(ri, 2)})`;
      }
      const P = v.sa === 'both' ? Po + Pi : Po;
      return linear({
        A, P, L: +v.L, qty, rho, steps: [txt],
        rows: [['Cross-sectional area', `${N(A / 100, 2)} cm²`], ['External perimeter', `${N(Po, 1)} mm`], ['Internal perimeter', `${N(Pi, 1)} mm`]],
        summary: v.shape === 'CHS' ? `CHS Ø${r(v.B)}×${r(t)}` : v.shape === 'SHS' ? `SHS ${r(v.B)}×${r(v.B)}×${r(t)}` : `RHS ${r(v.H)}×${r(v.B)}×${r(t)}`
      });
    }
  }, mt()));

  reg(Object.assign({
    id: 'plate', cat: 'structural', title: 'Plate / Sheet / Flat Bar', sub: 'Thickness × width × length — weight per piece & per m²',
    keywords: 'plate sheet flat bar strip disc washer',
    fields: [
      { id: 'shape', label: 'Shape', kind: 'select', def: 'rect', options: () => [{ value: 'rect', label: 'Rectangular (plate / sheet / flat bar)' }, { value: 'disc', label: 'Circular disc / ring' }] },
      { id: 't', label: 'Thickness, t', kind: 'dim', def: 10 },
      { id: 'W', label: 'Width, W', kind: 'dim', def: 1250, visible: (v) => v.shape === 'rect' },
      { id: 'L', label: 'Length, L', kind: 'len', def: 2.5, visible: (v) => v.shape === 'rect' },
      { id: 'OD', label: 'Outside diameter', kind: 'dim', def: 300, visible: (v) => v.shape === 'disc' },
      { id: 'ID', label: 'Inside diameter (0 = solid)', kind: 'dim', def: 0, visible: (v) => v.shape === 'disc' },
      { id: 'holes', label: 'Number of holes (per piece)', kind: 'int', def: 0 },
      { id: 'hd', label: 'Hole diameter', kind: 'dim', def: 20, visible: (v) => v.holes > 0 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 5 }
    ],
    compute(v) {
      const rho = MC.rho(v), t = v.t, qty = qtyOf(v.qty);
      let area, perim, steps = [];
      if (v.shape === 'disc') {
        area = (PI / 4) * (v.OD ** 2 - v.ID ** 2); perim = PI * (v.OD + v.ID);
        steps.push(`Face area = π/4·(OD² − ID²) = ${r(area, 1)} mm²`);
      } else {
        area = v.W * v.L * 1000; perim = 2 * (v.W + v.L * 1000);
        steps.push(`Face area = W × L = ${r(v.W)} × ${r(v.L * 1000)} = ${r(area, 0)} mm²`);
      }
      const holes = qtyOf(v.holes), hA = holes * (PI / 4) * v.hd ** 2;
      if (holes) { steps.push(`Hole deduction = ${holes} × π/4 × ${r(v.hd)}² = ${r(hA, 1)} mm²`); area -= hA; perim += holes * PI * v.hd; }
      if (!(area > 0 && t > 0)) return { error: 'Check dimensions.' };
      const vol = area * t, each = vol * 1e-9 * rho, total = each * qty;
      const faceM2 = (area / 1e6) * 2 + (perim * t) / 1e6;
      steps.push(`Volume = area × t = ${r(vol, 0)} mm³`, `Weight each = V × ρ = ${r(vol * 1e-9, 6)} m³ × ${r(rho, 0)} = ${r(each, 3)} kg`, `Total = ${r(each, 3)} × ${qty} = ${r(total, 2)} kg`);
      return {
        unitKgM: v.shape === 'rect' ? (v.W * t * 1e-6) * rho : null, totalKg: total, areaM2: faceM2 * qty, steps,
        rows: [['Weight per piece', `${N(each, 3)} kg`], ['Weight per m² (plate)', `${N(t * 1e-3 * rho, 2)} kg/m²`], ['Net face area', `${N(area / 1e6, 4)} m²`]],
        summary: v.shape === 'rect' ? `Plate ${r(t)} × ${r(v.W)} × ${r(v.L * 1000)} mm` : `Disc Ø${r(v.OD)}${v.ID ? '/' + r(v.ID) : ''} × ${r(t)} mm`, qtyText: `${qty} pcs`
      };
    }
  }, mt()));

  reg({
    id: 'rail', cat: 'structural', title: 'Crane & Heavy Duty Rails', sub: 'QU · UIC60 · IRS · ASCE — unit weight & run weight',
    keywords: 'crane rail qu lb is3443 railway uic60 irs track',
    fields: [
      { id: 'preset', label: 'Rail profile', kind: 'select', def: 'QU80',
        options: () => [{ value: 'custom', label: 'Custom profile (IS 3443 CR / LB / other)' }].concat(D.RAILS.map((s) => ({ value: s.id, label: `${s.id} — ${s.mass} kg/m`, group: s.series }))),
        onChange: (v, val) => { const s = find(D.RAILS, val); if (s) Object.assign(v, { H: s.H, head: s.head, base: s.base, web: s.web, mass: s.mass, hd: s.hd, bd: s.bd }); } },
      { id: 'H', label: 'Overall height', kind: 'dim', def: 130, tp: 1 },
      { id: 'head', label: 'Head width', kind: 'dim', def: 80, tp: 1 },
      { id: 'base', label: 'Base (foot) width', kind: 'dim', def: 130, tp: 1 },
      { id: 'web', label: 'Web thickness', kind: 'dim', def: 32, tp: 1 },
      { id: 'mass', label: 'Catalogue / known unit weight', kind: 'mpl', def: 63.69, tp: 1 },
      { id: 'hd', label: 'Head depth (% of height, for estimate)', kind: 'num', def: 28, tp: 1 },
      { id: 'bd', label: 'Foot thickness (% of height, for estimate)', kind: 'num', def: 18, tp: 1 },
      { id: 'basis', label: 'Unit weight source', kind: 'select', def: 'cat', options: () => [{ value: 'cat', label: 'Use catalogue / entered unit weight' }, { value: 'est', label: 'Estimate from dimensions (±10%)' }] },
      { id: 'L', label: 'Rail length (each run)', kind: 'len', def: 100 },
      { id: 'qty', label: 'Number of rails (lines)', kind: 'int', def: 2 },
      { id: 'allow', label: 'Fishplates / clips / waste allowance', kind: 'pct', def: 3 }
    ],
    compute(v) {
      const { H, head, base, web } = v, hd = (H * v.hd) / 100, bd = (H * v.bd) / 100, qty = qtyOf(v.qty);
      const Aest = head * hd + web * Math.max(H - hd - bd, 0) + base * bd;
      const est = Aest * 1e-6 * 7850, unit = v.basis === 'est' ? est : +v.mass;
      if (!(unit > 0)) return { error: 'Enter a unit weight or choose “Estimate from dimensions”.' };
      const allow = 1 + (+v.allow || 0) / 100, total = unit * v.L * qty * allow;
      const P = 2 * H + head + base, area = P * 1e-3 * v.L * qty;
      const cat = find(D.RAILS, v.preset);
      return {
        unitKgM: unit, totalKg: total, areaM2: area,
        steps: [
          `Unit weight = ${v.basis === 'est' ? `estimated A × ρ = ${r(Aest, 0)} mm² × 10⁻⁶ × 7850` : 'catalogue / entered value'} = ${r(unit, 3)} kg/m`,
          `Run weight = unit weight × length × rails × (1 + allowance) = ${r(unit, 3)} × ${r(v.L, 2)} × ${qty} × ${r(allow, 3)} = ${r(total, 1)} kg`,
          `Surface area (approx.) = (2H + head + base) × length × rails = ${r(P)} mm × ${r(v.L, 2)} m × ${qty} = ${r(area, 2)} m²`
        ],
        rows: [['Estimated unit weight from dimensions', `${N(est, 2)} kg/m`], ['Catalogue / entered unit weight', `${N(+v.mass, 2)} kg/m`],
          ['Total rail length', `${N(v.L * qty, 1)} m`], ['Rail weight per metre of track (all lines)', `${N(unit * qty, 2)} kg/m`]],
        summary: `Rail ${cat && v.preset !== 'custom' ? cat.id : `H${r(H)} / head ${r(head)}`}`, qtyText: `${r(v.L, 1)} m × ${qty} rails`
      };
    }
  });

  /* ---------------- MECHANICAL ---------------- */
  reg(Object.assign({
    id: 'bar', cat: 'mechanical', title: 'Round, Hex, Octagon & Square Bar', sub: 'Solid bars, shafts and hollow shafts — weight per metre',
    keywords: 'round bar hex hexagonal octagon octagonal shaft square rod',
    fields: [
      { id: 'shape', label: 'Bar shape', kind: 'select', def: 'round', options: () => [{ value: 'round', label: 'Round bar / shaft' }, { value: 'hex', label: 'Hexagonal bar' }, { value: 'oct', label: 'Octagonal bar' }, { value: 'sq', label: 'Square bar' }] },
      { id: 'd', label: (v) => ({ round: 'Diameter, d', hex: 'Across flats, AF', oct: 'Across flats, AF', sq: 'Side, a' }[v.shape]), kind: 'dim', def: 50 },
      { id: 'bore', label: 'Bore diameter (0 = solid)', kind: 'dim', def: 0, visible: (v) => v.shape === 'round' },
      { id: 'L', label: 'Length (each)', kind: 'len', def: 3 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 10 }
    ],
    compute(v) {
      const d = v.d, rho = MC.rho(v), qty = qtyOf(v.qty);
      let A, P, f;
      if (v.shape === 'round') { A = (PI / 4) * (d * d - v.bore ** 2); P = PI * (d + v.bore); f = 'A = π/4·(d² − bore²)'; }
      else if (v.shape === 'hex') { A = (Math.sqrt(3) / 2) * d * d; P = (6 * d) / Math.sqrt(3); f = 'A = (√3/2)·AF² = 0.866·AF²'; }
      else if (v.shape === 'oct') { A = 2 * (Math.SQRT2 - 1) * d * d; P = 8 * d * Math.tan(PI / 8); f = 'A = 2·(√2 − 1)·AF² = 0.828·AF²'; }
      else { A = d * d; P = 4 * d; f = 'A = a²'; }
      if (!(A > 0)) return { error: 'Check dimensions.' };
      const nm = { round: 'Round bar Ø', hex: 'Hex bar AF', oct: 'Octagon bar AF', sq: 'Square bar ' }[v.shape];
      return linear({ A, P, L: +v.L, qty, rho, steps: [`${f} = ${r(A, 2)} mm²`], rows: [['Cross-sectional area', `${N(A / 100, 3)} cm²`], ['Weight per piece', `${N(A * 1e-6 * rho * v.L, 3)} kg`]], summary: `${nm}${r(d)}${v.bore > 0 && v.shape === 'round' ? ' (bore ' + r(v.bore) + ')' : ''}` });
    }
  }, mt()));

  reg(Object.assign({
    id: 'pipe', cat: 'mechanical', title: 'Pipe & Tube (Schedule / Wall)', sub: 'NPS schedule, OD + wall, or OD + ID — with water-fill weight',
    keywords: 'pipe tube schedule sch40 sch80 nps od id wall',
    fields: [
      { id: 'mode', label: 'Input method', kind: 'select', def: 'nps', options: () => [{ value: 'nps', label: 'Nominal pipe size & schedule' }, { value: 'odwt', label: 'OD + wall thickness' }, { value: 'odid', label: 'OD + ID' }] },
      { id: 'nps', label: 'Nominal pipe size (NPS)', kind: 'select', def: '2″', options: () => D.PIPES.map((p) => ({ value: p.id, label: `NPS ${p.id}  (OD ${p.od} mm)` })), visible: (v) => v.mode === 'nps' },
      { id: 'sch', label: 'Schedule', kind: 'select', def: 's40', options: () => [{ value: 's40', label: 'Sch 40 / STD' }, { value: 's80', label: 'Sch 80 / XS' }], visible: (v) => v.mode === 'nps' },
      { id: 'od', label: 'Outside diameter, OD', kind: 'dim', def: 60.3, visible: (v) => v.mode !== 'nps' },
      { id: 'wt', label: 'Wall thickness, t', kind: 'dim', def: 3.91, visible: (v) => v.mode === 'odwt' },
      { id: 'id', label: 'Inside diameter, ID', kind: 'dim', def: 52.5, visible: (v) => v.mode === 'odid' },
      { id: 'L', label: 'Length (each)', kind: 'len', def: 6 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 10 }
    ],
    compute(v) {
      const rho = MC.rho(v), qty = qtyOf(v.qty);
      let OD, t, lbl;
      if (v.mode === 'nps') { const p = find(D.PIPES, v.nps); OD = p.od; t = v.sch === 's80' ? p.s80 : p.s40; lbl = `NPS ${p.id} ${v.sch === 's80' ? 'Sch 80' : 'Sch 40'}`; }
      else if (v.mode === 'odwt') { OD = v.od; t = v.wt; lbl = `Pipe Ø${r(OD)}×${r(t)}`; }
      else { OD = v.od; t = (v.od - v.id) / 2; lbl = `Pipe Ø${r(OD)} / ID ${r(v.id)}`; }
      const ID = OD - 2 * t;
      if (!(t > 0 && ID > 0)) return { error: 'Check OD / wall / ID values.' };
      const A = (PI / 4) * (OD * OD - ID * ID), vol = (PI / 4) * ID * ID * 1e-6; // m³/m
      const out = linear({ A, P: PI * OD, L: +v.L, qty, rho, steps: [`ID = OD − 2t = ${r(OD, 2)} − 2×${r(t, 2)} = ${r(ID, 2)} mm`, `A = π/4·(OD² − ID²) = ${r(A, 2)} mm²`], rows: [['Outside / inside diameter', `${N(OD, 2)} / ${N(ID, 2)} mm`], ['Wall thickness', `${N(t, 2)} mm`], ['Internal volume', `${N(vol * 1000, 3)} L/m`], ['Water-filled weight', `${N(A * 1e-6 * rho + vol * 1000, 2)} kg/m`], ['External surface area', `${N(PI * OD / 1000, 4)} m²/m`]], summary: lbl });
      return out;
    }
  }, mt()));

  reg(Object.assign({
    id: 'custom', cat: 'mechanical', title: 'Custom / Irregular Section', sub: 'Enter area directly or build from rectangles — length × density',
    keywords: 'custom irregular area composite section extrusion profile',
    fields: [
      { id: 'mode', label: 'Input method', kind: 'select', def: 'area', options: () => [{ value: 'area', label: 'Cross-section area (known)' }, { value: 'comp', label: 'Composite rectangles (+ round holes)' }] },
      { id: 'areaCm', label: 'Cross-section area', kind: 'area', def: 12.5, visible: (v) => v.mode === 'area' },
      { id: 'w1', label: 'Rect 1 — width', kind: 'dim', def: 100, visible: (v) => v.mode === 'comp' }, { id: 'h1', label: 'Rect 1 — height', kind: 'dim', def: 12, visible: (v) => v.mode === 'comp' },
      { id: 'w2', label: 'Rect 2 — width', kind: 'dim', def: 12, visible: (v) => v.mode === 'comp' }, { id: 'h2', label: 'Rect 2 — height', kind: 'dim', def: 88, visible: (v) => v.mode === 'comp' },
      { id: 'w3', label: 'Rect 3 — width', kind: 'dim', def: 0, visible: (v) => v.mode === 'comp' }, { id: 'h3', label: 'Rect 3 — height', kind: 'dim', def: 0, visible: (v) => v.mode === 'comp' },
      { id: 'hn', label: 'Round holes — count', kind: 'int', def: 0, visible: (v) => v.mode === 'comp' }, { id: 'hdia', label: 'Round holes — diameter', kind: 'dim', def: 10, visible: (v) => v.mode === 'comp' },
      { id: 'perim', label: 'Perimeter (optional, for surface area)', kind: 'dim', def: 400 },
      { id: 'L', label: 'Length (each)', kind: 'len', def: 3 },
      { id: 'qty', label: 'Quantity (pieces)', kind: 'int', def: 4 }
    ],
    compute(v) {
      let A, st;
      if (v.mode === 'area') { A = v.areaCm * 100; st = `A = ${r(v.areaCm, 3)} cm² × 100 = ${r(A, 1)} mm²`; }
      else { const g = v.w1 * v.h1 + v.w2 * v.h2 + v.w3 * v.h3, h = qtyOf(v.hn) * (PI / 4) * v.hdia ** 2; A = g - h; st = `A = Σ(w·h) − holes = ${r(g, 1)} − ${r(h, 1)} = ${r(A, 1)} mm²  (overlaps are not removed)`; }
      if (!(A > 0)) return { error: 'Area must be greater than zero.' };
      return linear({ A, P: v.perim > 0 ? v.perim : null, L: +v.L, qty: qtyOf(v.qty), rho: MC.rho(v), steps: [st], rows: [['Cross-sectional area', `${N(A / 100, 3)} cm²`]], summary: `Custom section A=${r(A / 100, 2)} cm²` });
    }
  }, mt()));

  reg(Object.assign({
    id: 'billet', cat: 'mechanical', title: 'Machining & Billet Weight', sub: 'Raw stock vs finished part — removal, scrap % and yield',
    keywords: 'machining billet stock removal scrap yield cnc turning milling',
    fields: [
      { id: 'shape', label: 'Raw stock shape', kind: 'select', def: 'round', options: () => [{ value: 'round', label: 'Round bar stock' }, { value: 'rect', label: 'Rectangular block / flat' }] },
      { id: 'D', label: 'Stock diameter', kind: 'dim', def: 60, visible: (v) => v.shape === 'round' },
      { id: 'W', label: 'Stock width', kind: 'dim', def: 80, visible: (v) => v.shape === 'rect' },
      { id: 'T', label: 'Stock thickness', kind: 'dim', def: 40, visible: (v) => v.shape === 'rect' },
      { id: 'Ls', label: 'Stock length per part', kind: 'dim', def: 150 },
      { id: 'cut', label: 'Cut-off / facing allowance (added to length)', kind: 'dim', def: 5 },
      { id: 'fin', label: 'Finished part weight', kind: 'mass', def: 2.4 },
      { id: 'rec', label: 'Scrap recovery value (% of metal price)', kind: 'pct', def: 30 },
      { id: 'qty', label: 'Number of parts', kind: 'int', def: 50 }
    ],
    compute(v, ctx) {
      const rho = MC.rho(v), qty = qtyOf(v.qty), Ltot = v.Ls + v.cut;
      const vol = (v.shape === 'round' ? (PI / 4) * v.D ** 2 : v.W * v.T) * Ltot * 1e-9;
      const raw = vol * rho, fin = +v.fin, rem = raw - fin;
      if (!(raw > 0)) return { error: 'Check stock dimensions.' };
      const warn = rem < 0 ? ['Finished part weighs more than the raw stock — increase stock size.'] : [];
      const price = ctx.price, net = raw * price - Math.max(rem, 0) * price * (v.rec / 100);
      return {
        totalKg: raw * qty, areaM2: null, warn,
        steps: [`Stock volume = ${v.shape === 'round' ? 'π/4·D²' : 'W·T'} × (L + allowance) = ${r(vol * 1e9, 0)} mm³`, `Raw weight per part = V × ρ = ${r(raw, 3)} kg`, `Material removed = raw − finished = ${r(raw, 3)} − ${r(fin, 3)} = ${r(rem, 3)} kg`, `Scrap % = removed ÷ raw = ${r(rem / raw * 100, 1)} %`, `Total raw stock = ${r(raw, 3)} × ${qty} = ${r(raw * qty, 2)} kg`],
        rows: [['Raw stock weight per part', `${N(raw, 3)} kg`], ['Finished part weight', `${N(fin, 3)} kg`], ['Material removed (scrap) per part', `${N(rem, 3)} kg`], ['Scrap percentage', `${N(rem / raw * 100, 1)} %`], ['Material yield', `${N(fin / raw * 100, 1)} %`], ['Total finished weight', `${N(fin * qty, 2)} kg`], ['Total scrap generated', `${N(Math.max(rem, 0) * qty, 2)} kg`], ['Net material cost per part (after scrap credit)', `${N(net, 2)}`]],
        summary: `Billet ${v.shape === 'round' ? 'Ø' + r(v.D) : r(v.W) + '×' + r(v.T)} × ${r(Ltot)} mm`, qtyText: `${qty} parts`
      };
    }
  }, mt()));

  reg({
    id: 'thermal', cat: 'mechanical', title: 'Thermal Expansion', sub: 'ΔL = α · L · ΔT for common metals, with restrained stress',
    keywords: 'thermal expansion alpha temperature delta l stress',
    kind: 'info', metal: true, metalDef: 'steel', thermal: true,
    fields: [
      { id: 'L', label: 'Original length, L', kind: 'len', def: 10 },
      { id: 'T1', label: 'Initial temperature', kind: 'temp', def: 20 },
      { id: 'T2', label: 'Final temperature', kind: 'temp', def: 80 },
      { id: 'Ac', label: 'Cross-section area (for restrained force)', kind: 'area', def: 25 }
    ],
    compute(v) {
      const m = v.metal === 'custom' ? { name: 'Custom', alpha: +v.alphaC, E: +v.EC } : MC.metalById(v.metal);
      const dT = v.T2 - v.T1, a = m.alpha * 1e-6, dL = a * v.L * 1000 * dT, strain = a * dT, sigma = (m.E * 1e3) * strain, F = (sigma * v.Ac * 100) / 1000;
      const list = MC.METALS.filter((x) => !x.composite).slice(0, 18);
      return {
        steps: [`ΔT = T₂ − T₁ = ${r(v.T2, 1)} − ${r(v.T1, 1)} = ${r(dT, 1)} °C`, `ΔL = α · L · ΔT = ${r(m.alpha, 2)}×10⁻⁶ × ${r(v.L * 1000, 1)} mm × ${r(dT, 1)} = ${r(dL, 3)} mm`, `If fully restrained: σ = E · α · ΔT = ${r(m.E, 0)} GPa × ${r(strain * 1e6, 0)}×10⁻⁶ = ${r(sigma, 1)} MPa`],
        rows: [['Material', m.name || m.name], ['Coefficient α', `${N(m.alpha, 2)} ×10⁻⁶ /°C`], ['Temperature change ΔT', `${N(dT, 1)} °C  (${N(dT * 1.8, 1)} °F)`], ['Length change ΔL', `${N(dL, 3)} mm  (${N(dL / 25.4, 4)} in)`], ['New length', `${N(v.L * 1000 + dL, 3)} mm`], ['Thermal strain', `${N(strain * 1e6, 0)} µε`], ['Restrained stress (E·α·ΔT)', `${N(sigma, 1)} MPa  (${N(sigma / 6.894757, 1)} ksi)`], ['Restrained force on section', `${N(F, 1)} kN`]],
        tables: [{ title: `Same L and ΔT in other metals`, head: ['Metal', 'α (×10⁻⁶/°C)', 'ΔL (mm)'], rows: list.map((x) => [x.name, N(x.alpha, 1), N(x.alpha * 1e-6 * v.L * 1000 * dT, 3)]) }]
      };
    }
  });

  /* ---------------- CIVIL ---------------- */
  reg({
    id: 'rebar', cat: 'civil', title: 'Rebar / Reinforcement Steel', sub: 'W = d²/162 kg/m — tonnage by diameter with wastage',
    keywords: 'rebar reinforcement steel tmt bar diameter tonnage wastage',
    price: 0.8,
    fields: [
      { id: 'rows', kind: 'rows', label: 'Reinforcement list', addLabel: '+ Add bar size',
        cols: [{ id: 'dia', label: 'Dia (mm)', kind: 'select', def: 12, options: () => D.REBAR_DIA.map((d) => ({ value: d, label: d + ' mm' })), num: true }, { id: 'L', label: 'Length / bar', kind: 'len', def: 12 }, { id: 'n', label: 'No. of bars', kind: 'int', def: 100 }],
        defRows: [{ dia: 8, L: 12, n: 120 }, { dia: 12, L: 12, n: 200 }, { dia: 16, L: 12, n: 150 }, { dia: 20, L: 12, n: 60 }] },
      { id: 'waste', label: 'Wastage / laps allowance', kind: 'pct', def: 5 }
    ],
    compute(v) {
      const rows = v.rows.filter((x) => x.n > 0 && x.L > 0), w = 1 + (+v.waste || 0) / 100;
      if (!rows.length) return { error: 'Add at least one bar size with length and quantity.' };
      const by = {}; let totNet = 0, totLen = 0, area = 0;
      rows.forEach((x) => { const d = +x.dia, unit = (d * d) / 162, len = x.L * x.n, kg = unit * len; totNet += kg; totLen += len; area += PI * d * 1e-3 * len; const k = by[d] || (by[d] = { d, unit, len: 0, n: 0, kg: 0 }); k.len += len; k.n += qtyOf(x.n); k.kg += kg; });
      const total = totNet * w;
      const list = Object.values(by).sort((a, b) => a.d - b.d);
      return {
        totalKg: total, areaM2: area, unitKgM: totNet / totLen,
        steps: ['Unit weight W = d² ÷ 162  (kg/m, d in mm, ρ = 7850 kg/m³)'].concat(list.map((k) => `Ø${k.d}: W = ${k.d}² ÷ 162 = ${r(k.unit, 3)} kg/m × ${r(k.len, 1)} m = ${r(k.kg, 2)} kg`), [`Net weight = ${r(totNet, 2)} kg;  with ${r(+v.waste, 1)} % wastage = ${r(total, 2)} kg = ${r(total / 1000, 3)} t`]),
        tables: [{ title: 'Summary by diameter', head: ['Ø mm', 'kg/m', 'Bars', 'Length m', 'Weight kg'], rows: list.map((k) => [k.d, N(k.unit, 3), k.n, N(k.len, 1), N(k.kg, 2)]).concat([['Net', '', '', N(totLen, 1), N(totNet, 2)], ['+ wastage', '', '', '', N(total, 2)]]) }],
        rows: [['Net weight (no wastage)', `${N(totNet, 2)} kg`], ['Total bar length', `${N(totLen, 1)} m`], ['Average unit weight', `${N(totNet / totLen, 3)} kg/m`]],
        summary: `Rebar ${list.map((k) => 'Ø' + k.d).join(', ')}`, qtyText: `${rows.reduce((s, x) => s + qtyOf(x.n), 0)} bars`
      };
    }
  });

  const BBS_SHAPES = [['straight', 'Straight bar (a)'], ['lbend', 'L-bend (a, b)'], ['ubend', 'U-bar (a = base, b = leg)'], ['stirrup', 'Rectangular stirrup (a × b)'], ['ring', 'Circular ring (a = dia, b = lap)'], ['crank', 'Cranked bar (a = straight, b = crank height)'], ['mesh', 'Welded mesh sheet (a × b, c = spacing)']];
  function bbsLen(x) {
    const d = +x.dia, a = +x.a, b = +x.b, c = +x.c;
    switch (x.shape) {
      case 'straight': return { len: a, note: 'a' };
      case 'lbend': return { len: a + b - 2 * d, note: 'a + b − 2d' };
      case 'ubend': return { len: a + 2 * b - 4 * d, note: 'a + 2b − 4d' };
      case 'stirrup': return { len: 2 * (a + b) + 8 * d, note: '2(a+b) + 8d' };
      case 'ring': return { len: PI * a + b, note: 'π·a + lap' };
      case 'crank': return { len: a + 2 * 0.42 * b, note: 'a + 2×0.42·b' };
      case 'mesh': { const nx = Math.floor(a / c) + 1, ny = Math.floor(b / c) + 1; return { len: nx * b + ny * a, note: '(⌊a/c⌋+1)·b + (⌊b/c⌋+1)·a' }; }
    }
    return { len: 0, note: '' };
  }
  reg({
    id: 'bbs', cat: 'civil', title: 'Bar Bending Schedule / Mesh / Stirrups', sub: 'Cutting lengths, bend deductions and weight summary',
    keywords: 'bbs bar bending schedule stirrup mesh ring crank cutting length',
    price: 0.85,
    fields: [
      { id: 'rows', kind: 'rows', label: 'Bar bending schedule', addLabel: '+ Add bar mark',
        cols: [{ id: 'shape', label: 'Shape', kind: 'select', def: 'stirrup', options: () => BBS_SHAPES.map((s) => ({ value: s[0], label: s[1] })) }, { id: 'dia', label: 'Dia (mm)', kind: 'select', def: 8, options: () => D.REBAR_DIA.map((d) => ({ value: d, label: d + ' mm' })), num: true }, { id: 'a', label: 'a', kind: 'dim', def: 300 }, { id: 'b', label: 'b', kind: 'dim', def: 450 }, { id: 'c', label: 'c', kind: 'dim', def: 0 }, { id: 'n', label: 'Nos.', kind: 'int', def: 100 }],
        defRows: [{ shape: 'stirrup', dia: 8, a: 300, b: 450, c: 0, n: 120 }, { shape: 'lbend', dia: 12, a: 1500, b: 300, c: 0, n: 40 }, { shape: 'straight', dia: 16, a: 6000, b: 0, c: 0, n: 20 }, { shape: 'mesh', dia: 6, a: 2400, b: 1200, c: 150, n: 4 }] },
      { id: 'waste', label: 'Wastage allowance', kind: 'pct', def: 3 }
    ],
    compute(v) {
      const rows = v.rows.filter((x) => x.n > 0); if (!rows.length) return { error: 'Add at least one bar mark.' };
      let tl = 0, tk = 0, tn = 0;
      const body = rows.map((x, i) => { const o = bbsLen(x), d = +x.dia, lenM = Math.max(o.len, 0) / 1000, kg = ((d * d) / 162) * lenM * x.n; tl += lenM * x.n; tk += kg; tn += +x.n; return [i + 1, x.shape, 'Ø' + d, N(o.len, 0), o.note, x.n, N(lenM * x.n, 2), N(kg, 2)]; });
      const w = 1 + (+v.waste || 0) / 100;
      return {
        totalKg: tk * w, areaM2: null, unitKgM: tk / (tl || 1),
        steps: ['Cutting length = developed length − bend deductions (90° → 2d, 135° → 3d); stirrup hooks 10d at 135°', 'Weight = d² ÷ 162 × cutting length × nos.', `Net = ${r(tk, 2)} kg;  +${r(+v.waste, 1)} % = ${r(tk * w, 2)} kg`],
        tables: [{ title: 'Bar bending schedule', head: ['#', 'Shape', 'Dia', 'Cut len mm', 'Formula', 'Nos', 'Total m', 'kg'], rows: body }],
        rows: [['Total bars / marks', `${tn} / ${rows.length}`], ['Total cut length', `${N(tl, 2)} m`], ['Net weight', `${N(tk, 2)} kg`]],
        summary: `BBS (${rows.length} marks)`, qtyText: `${tn} pcs`
      };
    }
  });

  /* section library for framing roll-up */
  const SEC_LIB = [{ id: 'custom', label: 'Custom (enter kg/m)', kgm: 0, g: 'Custom' }]
    .concat(D.IBEAMS.filter((s) => s.series.startsWith('Indian')).map((s) => ({ id: s.id, label: s.label, kgm: s.mass, g: 'ISMB beams' })))
    .concat(D.CHANNELS.filter((s) => s.id.startsWith('ISMC')).map((s) => ({ id: s.id, label: s.label, kgm: s.mass, g: 'ISMC channels' })))
    .concat(D.ANGLES.map((s) => ({ id: s.id, label: s.id, kgm: geo.angleA(s.a, s.b, s.t, s.t) * 1e-6 * 7850, g: 'ISA angles' })))
    .concat(D.HOLLOW.filter((s) => s.shape !== 'RHS').map((s) => ({ id: s.id, label: s.id, kgm: (s.shape === 'CHS' ? (PI / 4) * (s.B ** 2 - (s.B - 2 * s.t) ** 2) : s.B * s.B - (s.B - 2 * s.t) ** 2 - (4 - PI) * (1.5 * s.t) ** 2 * 0) * 1e-6 * 7850, g: 'Hollow sections' })));
  reg({
    id: 'framing', cat: 'civil', title: 'Steel Framing / Shed / Truss Roll-up', sub: 'Member list → total kg and metric tons, kg/m² intensity',
    keywords: 'framing shed truss roll-up members purlin rafter column bracing tonnage',
    price: 1.0,
    fields: [
      { id: 'rows', kind: 'rows', label: 'Member schedule', addLabel: '+ Add member',
        cols: [{ id: 'name', label: 'Member', kind: 'text', def: 'Member' }, { id: 'sec', label: 'Section', kind: 'select', def: 'ISMB 200', options: () => SEC_LIB.map((s) => ({ value: s.id, label: s.label, group: s.g })) }, { id: 'kgm', label: 'kg/m', kind: 'mpl', def: 25.4, tp: 'sec' }, { id: 'L', label: 'Length', kind: 'len', def: 6 }, { id: 'n', label: 'Nos.', kind: 'int', def: 4 }],
        defRows: [{ name: 'Columns', sec: 'ISMB 250', kgm: 37.3, L: 6, n: 6 }, { name: 'Rafters', sec: 'ISMB 200', kgm: 25.4, L: 6.2, n: 8 }, { name: 'Purlins', sec: 'ISMC 100', kgm: 9.56, L: 5, n: 20 }, { name: 'Bracing', sec: 'ISA 65×65×6', kgm: 5.8, L: 4.2, n: 8 }],
        onRow: (row, col) => { if (col === 'sec') { const s = find(SEC_LIB, row.sec); if (s && s.id !== 'custom') row.kgm = +s.kgm.toFixed(3); } } },
      { id: 'conn', label: 'Connections, gussets & bolts allowance', kind: 'pct', def: 7 },
      { id: 'waste', label: 'Cutting waste', kind: 'pct', def: 3 },
      { id: 'area', label: 'Covered floor area (optional, for kg/m²)', kind: 'areaL', def: 300 }
    ],
    compute(v) {
      const rows = v.rows.filter((x) => x.n > 0 && x.L > 0 && x.kgm > 0); if (!rows.length) return { error: 'Add members with a section, length and quantity.' };
      let net = 0, tl = 0; const body = rows.map((x) => { const kg = x.kgm * x.L * x.n; net += kg; tl += x.L * x.n; return [x.name, x.sec === 'custom' ? 'custom' : x.sec, N(x.kgm, 2), N(x.L, 2), x.n, N(kg, 1)]; });
      const f = (1 + v.conn / 100) * (1 + v.waste / 100), total = net * f;
      return {
        totalKg: total, areaM2: null, unitKgM: net / tl,
        steps: [`Member weight = kg/m × length × nos.;  Σ = ${r(net, 1)} kg`, `Total = Σ × (1 + connections ${r(+v.conn, 1)} %) × (1 + waste ${r(+v.waste, 1)} %) = ${r(net, 1)} × ${r(f, 4)} = ${r(total, 1)} kg = ${r(total / 1000, 3)} t`],
        tables: [{ title: 'Member roll-up', head: ['Member', 'Section', 'kg/m', 'L m', 'Nos', 'kg'], rows: body }],
        rows: [['Net member weight', `${N(net, 1)} kg`], ['Total member length', `${N(tl, 1)} m`]].concat(v.area > 0 ? [['Steel intensity', `${N(total / v.area, 1)} kg/m²  (${N(total / v.area * 0.204816, 2)} lb/ft²)`]] : []),
        summary: `Framing roll-up (${rows.length} member types)`, qtyText: `${r(tl, 1)} m of members`
      };
    }
  });

  /* ---------------- ARCHITECTURE ---------------- */
  reg(Object.assign({
    id: 'cladding', cat: 'architecture', title: 'Cladding, Facade Panels & Louvers', sub: 'Aluminium · stainless · brass · ACP — weight & dead load',
    keywords: 'cladding facade panel louver louvre acp aluminium composite load',
    fields: [
      { id: 'mode', label: 'Element type', kind: 'select', def: 'panel', options: () => [{ value: 'panel', label: 'Flat facade panels' }, { value: 'louver', label: 'Louver blades' }] },
      { id: 'pw', label: 'Panel width', kind: 'dim', def: 1200, visible: (v) => v.mode === 'panel' },
      { id: 'ph', label: 'Panel height', kind: 'dim', def: 2400, visible: (v) => v.mode === 'panel' },
      { id: 'cw', label: 'Blade developed width (chord)', kind: 'dim', def: 150, visible: (v) => v.mode === 'louver' },
      { id: 'bl', label: 'Blade length', kind: 'len', def: 2.4, visible: (v) => v.mode === 'louver' },
      { id: 'oh', label: 'Louver opening height', kind: 'len', def: 2.4, visible: (v) => v.mode === 'louver' },
      { id: 'pitch', label: 'Blade pitch (spacing)', kind: 'dim', def: 120, visible: (v) => v.mode === 'louver' },
      { id: 't', label: 'Thickness', kind: 'dim', def: 3 },
      { id: 'perf', label: 'Perforation / open area', kind: 'pct', def: 0 },
      { id: 'sub', label: 'Subframe & fixings allowance', kind: 'num', def: 3.5, suffix: 'kg/m²' },
      { id: 'qty', label: (v) => (v.mode === 'panel' ? 'Number of panels' : 'Number of louver bays'), kind: 'int', def: 20 }
    ],
    compute(v) {
      const rho = MC.rho(v), qty = qtyOf(v.qty), t = v.t / 1000, open = 1 - (+v.perf || 0) / 100;
      let faceA, nb = 1, each, st = [];
      if (v.mode === 'panel') { faceA = (v.pw / 1000) * (v.ph / 1000); each = faceA * t * rho * open; st.push(`Panel area = ${r(v.pw)} × ${r(v.ph)} mm = ${r(faceA, 3)} m²`); }
      else { nb = Math.floor((v.oh * 1000) / v.pitch) + 1; const blade = (v.cw / 1000) * v.bl; faceA = blade * nb; each = faceA * t * rho * open; st.push(`Blades per bay = ⌊${r(v.oh * 1000)} ÷ ${r(v.pitch)}⌋ + 1 = ${nb};  blade area = ${r(blade, 3)} m²`); }
      const metalKg = each * qty, area = faceA * qty, sub = area * v.sub, total = metalKg + sub;
      const unitM2 = t * rho * open;
      st.push(`Surface mass = t × ρ × (1 − open) = ${r(t * 1000, 2)} mm × ${r(rho, 0)} × ${r(open, 3)} = ${r(unitM2, 2)} kg/m²`, `Metal = ${r(each, 2)} kg × ${qty} = ${r(metalKg, 1)} kg;  subframe = ${r(area, 2)} m² × ${r(+v.sub, 2)} = ${r(sub, 1)} kg`);
      const dead = (unitM2 + v.sub) * MC.CONST.G / 1000;
      return {
        totalKg: total, areaM2: area * 2, steps: st,
        rows: [['Weight per ' + (v.mode === 'panel' ? 'panel' : 'bay'), `${N(each, 2)} kg`], ['Skin surface mass', `${N(unitM2, 2)} kg/m²`], ['Total face area', `${N(area, 2)} m²  (${N(area / MC.CONST.FT2, 1)} ft²)`], ['Dead load incl. subframe', `${N(dead, 3)} kN/m²  (${N(dead * 20.8854, 2)} psf)`], ['Total dead load', `${N(total * MC.CONST.G / 1000, 2)} kN`], ['Metal only', `${N(metalKg, 1)} kg`], ['Subframe allowance', `${N(sub, 1)} kg`]],
        summary: v.mode === 'panel' ? `Facade panels ${r(v.pw)}×${r(v.ph)}×${r(v.t)}` : `Louvers ${r(v.cw)}×${r(v.t)} @ ${r(v.pitch)} pitch`, qtyText: `${qty} ${v.mode === 'panel' ? 'panels' : 'bays'}`
      };
    }
  }, mt('al6061')));

  reg(Object.assign({
    id: 'railing', cat: 'architecture', title: 'Handrails, Balustrades & Grilles', sub: 'Posts, rails, pickets and base plates — itemised estimate',
    keywords: 'handrail balustrade railing grille picket ornamental post baluster',
    fields: [
      { id: 'run', label: 'Total run length', kind: 'len', def: 12 },
      { id: 'ht', label: 'Railing height', kind: 'dim', def: 1000 },
      { id: 'sp', label: 'Post spacing', kind: 'dim', def: 1200 },
      { id: 'sec', label: 'Tube section', kind: 'select', def: 'round', options: () => [{ value: 'round', label: 'Round tube' }, { value: 'sq', label: 'Square tube' }] },
      { id: 'pD', label: 'Post tube size (OD / side)', kind: 'dim', def: 50 }, { id: 'pT', label: 'Post tube wall', kind: 'dim', def: 2.5 },
      { id: 'rD', label: 'Rail tube size (OD / side)', kind: 'dim', def: 42 }, { id: 'rT', label: 'Rail tube wall', kind: 'dim', def: 2 },
      { id: 'mid', label: 'Intermediate rails (besides top rail)', kind: 'int', def: 1 },
      { id: 'pick', label: 'Pickets: bar diameter (0 = none)', kind: 'dim', def: 12 },
      { id: 'psp', label: 'Picket centre spacing', kind: 'dim', def: 110, visible: (v) => v.pick > 0 },
      { id: 'bp', label: 'Base plate (square side × thickness 8 mm)', kind: 'dim', def: 120 },
      { id: 'orn', label: 'Ornamental / corner / welds allowance', kind: 'pct', def: 5 }
    ],
    compute(v) {
      const rho = MC.rho(v), sq = v.sec === 'sq', run = v.run * 1000, nP = Math.ceil(run / v.sp) + 1;
      const aP = geo.tubeA(v.pD, v.pT, sq), aR = geo.tubeA(v.rD, v.rT, sq);
      const parts = [];
      parts.push(['Posts', nP + ' × ' + r(v.ht) + ' mm', nP * v.ht / 1000 * aP * 1e-6 * rho, nP * v.ht / 1000 * geo.tubeP(v.pD, sq) / 1000]);
      parts.push(['Top rail + intermediate', (1 + v.mid) + ' × ' + r(v.run, 2) + ' m', (1 + qtyOf(v.mid)) * v.run * aR * 1e-6 * rho, (1 + qtyOf(v.mid)) * v.run * geo.tubeP(v.rD, sq) / 1000]);
      if (v.pick > 0) { const nk = Math.floor(run / v.psp), len = Math.max(v.ht - v.rD * 2 - 100, 0); parts.push(['Pickets Ø' + r(v.pick), nk + ' × ' + r(len) + ' mm', nk * len / 1000 * (PI / 4) * v.pick ** 2 * 1e-6 * rho, nk * len / 1000 * PI * v.pick / 1000]); }
      if (v.bp > 0) parts.push(['Base plates', nP + ' × ' + r(v.bp) + '² × 8', nP * v.bp * v.bp * 8 * 1e-9 * rho, nP * (2 * v.bp * v.bp + 4 * v.bp * 8) / 1e6]);
      const f = 1 + v.orn / 100, sum = parts.reduce((s, p) => s + p[2], 0), area = parts.reduce((s, p) => s + p[3], 0) * f, total = sum * f;
      return {
        totalKg: total, areaM2: area, unitKgM: total / v.run,
        steps: [`Posts = ⌈${r(run)} ÷ ${r(v.sp)}⌉ + 1 = ${nP}`, `Tube area: post ${r(aP, 1)} mm², rail ${r(aR, 1)} mm²`, `Σ components = ${r(sum, 2)} kg; × (1 + ${r(+v.orn, 1)} %) = ${r(total, 2)} kg`],
        tables: [{ title: 'Component breakdown', head: ['Component', 'Qty × size', 'kg'], rows: parts.map((p) => [p[0], p[1], N(p[2] * f, 2)]) }],
        rows: [['Weight per metre of railing', `${N(total / v.run, 2)} kg/m`], ['Posts', String(nP)]],
        summary: `Railing ${r(v.run, 1)} m × H${r(v.ht)}`, qtyText: `${r(v.run, 1)} m run`
      };
    }
  }, mt()));

  reg({
    id: 'coating', cat: 'architecture', title: 'Surface Area & Finishing Estimator', sub: 'Powder coat · paint · galvanizing · anodizing — area, material, cost',
    keywords: 'coating finishing painting powder galvanizing anodizing surface area dft',
    kind: 'weight', noPrice: true,
    fields: [
      { id: 'mode', label: 'Area input', kind: 'select', def: 'area', options: () => [{ value: 'area', label: 'Direct surface area' }, { value: 'ton', label: 'From steel tonnage (area per tonne)' }] },
      { id: 'area', label: 'Surface area', kind: 'areaL', def: 150, visible: (v) => v.mode === 'area' },
      { id: 'tons', label: 'Steel weight', kind: 'mass', def: 5000, visible: (v) => v.mode === 'ton' },
      { id: 'apt', label: 'Surface area per tonne (m²/t)', kind: 'num', def: 22, visible: (v) => v.mode === 'ton' },
      { id: 'type', label: 'Finishing system', kind: 'select', def: 'powder', options: () => D.COATINGS.map((c) => ({ value: c.id, label: c.name })),
        onChange: (v, val) => { const c = find(D.COATINGS, val); if (c) Object.assign(v, { dft: c.dft, eff: c.eff, rate: c.rate }); } },
      { id: 'dft', label: 'Dry film thickness (µm, per coat)', kind: 'num', def: 70, tp: 0 },
      { id: 'coats', label: 'Number of coats', kind: 'int', def: 1 },
      { id: 'eff', label: 'Transfer / application efficiency', kind: 'pct', def: 70, visible: (v) => ['powder', 'paint', 'primer'].includes(v.type) },
      { id: 'rate', label: 'Applied cost rate (currency per m²)', kind: 'num', def: 4.5 }
    ],
    compute(v) {
      const c = find(D.COATINGS, v.type), A = v.mode === 'area' ? v.area : (v.tons / 1000) * v.apt;
      if (!(A > 0)) return { error: 'Surface area must be greater than zero.' };
      const coats = Math.max(1, qtyOf(v.coats)), dft = v.dft * coats, rows = [], st = [];
      let mat = 0;
      if (v.type === 'hdg') { mat = (A * dft * c.dens) / 1000; st.push(`Zinc mass = area × DFT × 7.14 g/cm³ = ${r(A, 2)} m² × ${r(dft)} µm × 7.14 ÷ 1000 = ${r(mat, 2)} kg`); rows.push(['Zinc coating mass', `${N(mat, 2)} kg`], ['Coating mass per m²', `${N(dft * c.dens, 0)} g/m²`]); }
      else if (v.type === 'anod') { st.push('Anodic film is grown from the base metal — no added material mass.'); }
      else { const vol = (A * dft) / (c.solids * 10) / (v.eff / 100), cov = (c.solids * 10) / dft; mat = vol * c.dens; st.push(`Theoretical coverage = solids% × 10 ÷ DFT = ${r(cov, 2)} m²/L`, `Material volume = area × DFT ÷ (solids × 10) ÷ efficiency = ${r(vol, 1)} L`, `Material mass = volume × density ${r(c.dens, 2)} kg/L = ${r(mat, 1)} kg`); rows.push(['Theoretical coverage', `${N(cov, 2)} m²/L`], ['Material required (incl. losses)', `${N(vol, 1)} L`], ['Material mass', `${N(mat, 1)} kg`]); }
      const cost = A * v.rate;
      return { totalKg: mat, areaM2: A, cost, steps: st.concat([`Cost = ${r(A, 2)} m² × ${r(+v.rate, 2)} = ${r(cost, 2)}`]), rows: [['Surface area', `${N(A, 2)} m²  (${N(A / MC.CONST.FT2, 1)} ft²)`], ['Total dry film thickness', `${N(dft, 0)} µm  (${N(dft / 25.4, 2)} mils)`]].concat(rows, [['Applied cost per m²', `${N(v.rate, 2)}`]]), summary: `${c.name} ${r(dft)} µm`, qtyText: `${r(A, 1)} m²`, weightLabel: 'Coating material mass' };
    }
  });

  /* ---------------- ELECTRICAL ---------------- */
  reg(Object.assign({
    id: 'busbar', cat: 'electrical', title: 'Busbar (Copper / Aluminium)', sub: 'Flat busbars — multi-bar per phase, weight & area',
    keywords: 'busbar bus bar copper aluminium flat phase neutral ampacity',
    fields: [
      { id: 'w', label: 'Bar width', kind: 'dim', def: 50 }, { id: 't', label: 'Bar thickness', kind: 'dim', def: 5 },
      { id: 'cr', label: 'Corner radius (0 = sharp)', kind: 'dim', def: 0 },
      { id: 'bpp', label: 'Bars per pole (phase)', kind: 'int', def: 2 },
      { id: 'poles', label: 'Number of poles (e.g. 3 = R,Y,B; 4 = + N)', kind: 'int', def: 3 },
      { id: 'L', label: 'Length per run', kind: 'len', def: 3 },
      { id: 'qty', label: 'Number of identical runs', kind: 'int', def: 1 },
      { id: 'cd', label: 'Indicative current density', kind: 'num', def: 1.2, suffix: 'A/mm²' }
    ],
    compute(v) {
      const rho = MC.rho(v), A = v.w * v.t - (4 - PI) * v.cr ** 2, bpp = qtyOf(v.bpp), poles = qtyOf(v.poles), qty = qtyOf(v.qty);
      if (!(A > 0)) return { error: 'Check bar dimensions.' };
      const nBars = bpp * poles * qty, unit = A * 1e-6 * rho, P = 2 * (v.w + v.t);
      const total = unit * v.L * nBars;
      const polA = A * bpp;
      return {
        unitKgM: unit, totalKg: total, areaM2: (P / 1000) * v.L * nBars,
        steps: [`A = w × t − (4 − π)·r² = ${r(v.w)} × ${r(v.t)} − … = ${r(A, 2)} mm²`, `Unit weight per bar = A × ρ = ${r(A, 2)} × 10⁻⁶ × ${r(rho, 0)} = ${r(unit, 3)} kg/m`, `Total bars = bars/pole × poles × runs = ${bpp} × ${poles} × ${qty} = ${nBars};  Weight = ${r(unit, 3)} × ${r(v.L, 2)} m × ${nBars} = ${r(total, 2)} kg`],
        rows: [['Cross-section per bar', `${N(A, 1)} mm²  (${N(A / 645.16, 3)} in²)`], ['Cross-section per pole', `${N(polA, 1)} mm²`], ['Indicative current capacity per pole', `${N(polA * v.cd, 0)} A  @ ${N(+v.cd, 2)} A/mm²`], ['Weight per pole per metre', `${N(unit * bpp, 3)} kg/m`], ['Weight per run', `${N(unit * v.L * bpp * poles, 2)} kg`], ['Total bars', String(nBars)]],
        summary: `Busbar ${r(v.w)}×${r(v.t)} (${bpp}/pole × ${poles})`, qtyText: `${nBars} bars × ${r(v.L, 2)} m`
      };
    }
  }, mt('cu')));

  reg({
    id: 'earthing', cat: 'electrical', title: 'Earthing Strip, Rod & Plate', sub: 'GI · copper · copper-bonded — material weight & zinc coating',
    keywords: 'earthing grounding strip rod plate gi copper bonded electrode',
    fields: [
      { id: 'shape', label: 'Electrode / conductor', kind: 'select', def: 'strip', options: () => [{ value: 'strip', label: 'Flat strip' }, { value: 'rod', label: 'Earth rod' }, { value: 'plate', label: 'Earth plate' }] },
      { id: 'mat', label: 'Material', kind: 'select', def: 'gi', options: () => [{ value: 'gi', label: 'GI (hot-dip galvanized steel)' }, { value: 'cu', label: 'Solid copper' }, { value: 'bonded', label: 'Copper-bonded steel' }] },
      { id: 'w', label: 'Strip width', kind: 'dim', def: 25, visible: (v) => v.shape === 'strip' },
      { id: 'd', label: 'Rod diameter', kind: 'dim', def: 16, visible: (v) => v.shape === 'rod' },
      { id: 'pw', label: 'Plate width', kind: 'dim', def: 600, visible: (v) => v.shape === 'plate' }, { id: 'ph', label: 'Plate height', kind: 'dim', def: 600, visible: (v) => v.shape === 'plate' },
      { id: 't', label: 'Thickness', kind: 'dim', def: 3, visible: (v) => v.shape !== 'rod' },
      { id: 'L', label: (v) => (v.shape === 'strip' ? 'Length (per run)' : 'Length (each rod)'), kind: 'len', def: 100, visible: (v) => v.shape !== 'plate' },
      { id: 'qty', label: 'Quantity (runs / rods / plates)', kind: 'int', def: 1 },
      { id: 'tcu', label: 'Copper layer thickness', kind: 'dim', def: 0.254, visible: (v) => v.mat === 'bonded' },
      { id: 'zn', label: 'Zinc coating mass (g/m²)', kind: 'num', def: 610, visible: (v) => v.mat === 'gi' }
    ],
    compute(v) {
      const qty = qtyOf(v.qty); let A, P, L;
      if (v.shape === 'strip') { A = v.w * v.t; P = 2 * (v.w + v.t); L = v.L; }
      else if (v.shape === 'rod') { A = (PI / 4) * v.d ** 2; P = PI * v.d; L = v.L; }
      else { A = v.pw * v.ph; P = null; L = v.t / 1000; } // plate: treat thickness as "length" of an A-face prism
      let unit, steps = [], surf;
      const rs = 7850, rc = 8960;
      if (v.shape === 'plate') {
        const vol = v.pw * v.ph * v.t * 1e-9; let each, cuKg = 0;
        const surfEach = (2 * v.pw * v.ph + 2 * (v.pw + v.ph) * v.t) / 1e6;
        if (v.mat === 'cu') each = vol * rc; else if (v.mat === 'gi') each = vol * rs; else { const cuV = surfEach * (v.tcu / 1000); each = (vol - cuV) * rs + cuV * rc; cuKg = cuV * rc; }
        let zn = v.mat === 'gi' ? (surfEach * v.zn) / 1000 : 0; each += zn;
        const total = each * qty;
        return { totalKg: total, areaM2: surfEach * qty, unitKgM: null, steps: [`Volume = ${r(v.pw)} × ${r(v.ph)} × ${r(v.t)} mm = ${r(vol * 1e6, 1)} cm³`, `Weight each = V × ρ${v.mat === 'gi' ? ' + zinc coating' : ''} = ${r(each, 2)} kg`, `Total = ${r(each, 2)} × ${qty} = ${r(total, 2)} kg`], rows: [['Weight per plate', `${N(each, 2)} kg`], ['Surface area per plate', `${N(surfEach, 3)} m²`]].concat(zn ? [['Zinc coating per plate', `${N(zn, 2)} kg`]] : []), summary: `Earth plate ${r(v.pw)}×${r(v.ph)}×${r(v.t)} ${v.mat.toUpperCase()}`, qtyText: `${qty} plates` };
      }
      let Acu = 0, As = 0;
      if (v.mat === 'cu') { Acu = A; } else if (v.mat === 'gi') { As = A; } else { Acu = Math.min(P * v.tcu, A); As = A - Acu; }
      unit = (As * rs + Acu * rc) * 1e-6;
      const surfM = P / 1000, zn = v.mat === 'gi' ? (surfM * v.zn) / 1000 : 0; // kg/m of zinc
      const unitT = unit + zn, total = unitT * L * qty;
      steps.push(`A = ${r(A, 2)} mm²${v.mat === 'bonded' ? `; copper sheath ≈ perimeter × t = ${r(Acu, 2)} mm², steel core = ${r(As, 2)} mm²` : ''}`, `Metal = (A_steel × 7850 + A_copper × 8960) × 10⁻⁶ = ${r(unit, 3)} kg/m` + (zn ? `; + zinc ${r(zn, 3)} kg/m` : ''), `Total = ${r(unitT, 3)} kg/m × ${r(L, 2)} m × ${qty} = ${r(total, 2)} kg`);
      return { unitKgM: unitT, totalKg: total, areaM2: surfM * L * qty, steps, rows: [['Cross-section area', `${N(A, 2)} mm²`], ['Weight per piece / run', `${N(unitT * L, 2)} kg`]].concat(zn ? [['Zinc coating', `${N(zn * L * qty, 2)} kg`]] : []).concat(v.mat === 'bonded' ? [['Copper content', `${N(Acu * rc * 1e-6 * L * qty, 2)} kg`]] : []), summary: `Earthing ${v.shape} ${v.shape === 'strip' ? r(v.w) + '×' + r(v.t) : 'Ø' + r(v.d)} ${v.mat.toUpperCase()}`, qtyText: `${r(L, 1)} m × ${qty}` };
    }
  });

  reg(Object.assign({
    id: 'cabletray', cat: 'electrical', title: 'Cable Tray / Ladder / Conduit Supports', sub: 'Tray or ladder weight with brackets and hangers (estimate)',
    keywords: 'cable tray ladder conduit support bracket hanger trapeze strut',
    fields: [
      { id: 'type', label: 'Type', kind: 'select', def: 'ladder', options: () => [{ value: 'ladder', label: 'Cable ladder' }, { value: 'tray', label: 'Perforated cable tray' }, { value: 'conduit', label: 'Conduit (steel tube)' }] },
      { id: 'L', label: 'Total run length', kind: 'len', def: 30 },
      { id: 'W', label: 'Tray / ladder width', kind: 'dim', def: 300, visible: (v) => v.type !== 'conduit' },
      { id: 'H', label: 'Side rail height', kind: 'dim', def: 75, visible: (v) => v.type !== 'conduit' },
      { id: 't', label: 'Sheet thickness', kind: 'dim', def: 2, visible: (v) => v.type !== 'conduit' },
      { id: 'rung', label: 'Rung spacing', kind: 'dim', def: 300, visible: (v) => v.type === 'ladder' },
      { id: 'perf', label: 'Perforation / open area', kind: 'pct', def: 20, visible: (v) => v.type === 'tray' },
      { id: 'cOD', label: 'Conduit OD', kind: 'dim', def: 25, visible: (v) => v.type === 'conduit' }, { id: 'cT', label: 'Conduit wall', kind: 'dim', def: 2, visible: (v) => v.type === 'conduit' },
      { id: 'cN', label: 'Number of parallel conduits', kind: 'int', def: 3, visible: (v) => v.type === 'conduit' },
      { id: 'sp', label: 'Support spacing', kind: 'len', def: 1.5 },
      { id: 'skg', label: 'Support member weight (strut / angle)', kind: 'mpl', def: 2.7 },
      { id: 'drop', label: 'Hanger drop per support (0 = wall bracket)', kind: 'len', def: 0.6 },
      { id: 'rod', label: 'Hanger rod diameter', kind: 'dim', def: 10, visible: (v) => v.drop > 0 }
    ],
    compute(v) {
      const rho = MC.rho(v), t = v.t / 1000; let run, area, name, st = [];
      if (v.type === 'conduit') { const a = geo.tubeA(v.cOD, v.cT, false) * 1e-6, n = qtyOf(v.cN); run = a * rho * v.L * n; area = PI * v.cOD / 1000 * v.L * n; name = `Conduit Ø${r(v.cOD)} × ${n}`; st.push(`Conduit = A × ρ × L × n = ${r(a * 1e6, 1)} mm² × ${r(rho, 0)} × ${r(v.L, 1)} m × ${n} = ${r(run, 2)} kg`); }
      else if (v.type === 'tray') { const dev = v.W + 2 * v.H + 30; run = (dev / 1000) * t * rho * v.L * (1 - v.perf / 100); area = (dev * 2 / 1000) * v.L; name = `Tray ${r(v.W)}×${r(v.H)}×${r(v.t)}`; st.push(`Developed width = W + 2H + 30 = ${r(dev)} mm;  weight = dev × t × ρ × L × (1 − perf) = ${r(run, 2)} kg`); }
      else { const dev = v.H + 50, rails = 2 * (dev / 1000) * t * rho * v.L, nr = Math.floor((v.L * 1000) / v.rung) + 1, rungKg = nr * ((v.W + 20) / 1000) * (40 / 1000) * t * rho; run = rails + rungKg; area = (2 * dev / 1000) * v.L * 2 + nr * ((v.W / 1000) * 0.04 * 2); name = `Ladder ${r(v.W)}×${r(v.H)}×${r(v.t)}`; st.push(`Side rails = 2 × (H + 50) × t × ρ × L = ${r(rails, 2)} kg;  rungs = ${nr} × (W + 20) × 40 × t = ${r(rungKg, 2)} kg`); }
      const ns = Math.floor(v.L / v.sp) + 1, sLen = (v.type === 'conduit' ? 150 + (qtyOf(v.cN)) * (v.cOD + 10) : v.W + 100) / 1000;
      const supKg = ns * sLen * v.skg, hang = v.drop > 0 ? ns * 2 * v.drop * ((v.rod * v.rod) / 162) : 0, total = run + supKg + hang;
      st.push(`Supports = ⌊${r(v.L, 1)} ÷ ${r(v.sp, 2)}⌋ + 1 = ${ns};  bracket ${r(sLen * 1000)} mm × ${r(+v.skg, 2)} kg/m = ${r(supKg, 2)} kg;  hanger rods = ${r(hang, 2)} kg`, `Total = ${r(run, 2)} + ${r(supKg, 2)} + ${r(hang, 2)} = ${r(total, 2)} kg`);
      return { totalKg: total, areaM2: area, unitKgM: total / v.L, steps: st, tables: [{ title: 'Breakdown', head: ['Item', 'kg'], rows: [[name, N(run, 2)], [`Supports × ${ns}`, N(supKg, 2)], ['Hanger rods', N(hang, 2)]] }], rows: [['Weight per metre (all-in)', `${N(total / v.L, 2)} kg/m`], ['Number of supports', String(ns)]], summary: `${name} — ${r(v.L, 1)} m with supports`, qtyText: `${r(v.L, 1)} m run` };
    }
  }, mt('galv')));

  /* normalise: every calculator gets a kind */
  CALCS.forEach((c) => { c.kind = c.kind || 'weight'; });
})();
