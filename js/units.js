/* ===== MC.U — unit systems & number formatting. Internal base: mm, m, cm², m², kg, kg/m, °C ===== */
(function () {
  const MC = (window.MC = window.MC || {});
  const F = { dim: 25.4, len: 0.3048, area: 6.4516, areaL: 0.09290304, mass: 0.45359237 };
  const MPL = 0.671969; // kg/m -> lb/ft
  MC.CONST = { LB: 0.45359237, FT2: 0.09290304, LBFT: MPL, G: 9.80665 };

  MC.UNITS = {
    metric:   { dim: 'mm', len: 'm',  area: 'cm²', areaL: 'm²',  mass: 'kg', mpl: 'kg/m',  temp: '°C' },
    imperial: { dim: 'in', len: 'ft', area: 'in²', areaL: 'ft²', mass: 'lb', mpl: 'lb/ft', temp: '°F' }
  };
  MC.toDisp = (kind, si, sys) => {
    if (sys !== 'imperial') return si;
    if (F[kind]) return si / F[kind];
    if (kind === 'mpl') return si * MPL;
    if (kind === 'temp') return si * 1.8 + 32;
    return si;
  };
  MC.fromDisp = (kind, d, sys) => {
    if (sys !== 'imperial') return d;
    if (F[kind]) return d * F[kind];
    if (kind === 'mpl') return d / MPL;
    if (kind === 'temp') return (d - 32) / 1.8;
    return d;
  };
  MC.n = (x, d = 2) => Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  MC.sig = (x) => Number.isFinite(x) ? String(+x.toPrecision(6)) : '';
  MC.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
})();
