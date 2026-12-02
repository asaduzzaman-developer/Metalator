/* ===== MC.ICONS — blueprint-style inline SVG illustrations (no external images) ===== */
(function () {
  const MC = (window.MC = window.MC || {});
  const S = (x) => `<svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${x}</svg>`;
  const dh = (x1, x2, y) => `<path class="d" d="M${x1} ${y}H${x2}M${x1} ${y - 3}V${y + 3}M${x2} ${y - 3}V${y + 3}"/>`;
  const dv = (x, y1, y2) => `<path class="d" d="M${x} ${y1}V${y2}M${x - 3} ${y1}H${x + 3}M${x - 3} ${y2}H${x + 3}"/>`;
  const I = (MC.ICONS = {});

  I.ibeam = S(`<path class="f" d="M30 10H90V20H64V56H90V66H30V56H56V20H30Z"/>${dv(102, 10, 66)}${dh(30, 90, 74)}`);
  I.channel = S(`<path class="f" d="M34 10H90V22H52V54H90V66H34Z"/>${dv(102, 10, 66)}${dh(34, 90, 74)}`);
  I.angle = S(`<path class="f" d="M32 8H46V54H92V68H32Z"/>${dv(20, 8, 68)}${dh(32, 92, 75)}`);
  I.hollow = S(`<path class="f" fill-rule="evenodd" d="M10 18H58Q62 18 62 22V58Q62 62 58 62H14Q10 62 10 58ZM18 26V54H54V26Z"/><path class="f" fill-rule="evenodd" d="M70 40a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM77 40a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z"/>${dh(10, 62, 72)}`);
  I.plate = S(`<path class="f" d="M16 34L66 20L106 32L56 48Z"/><path class="f s2" d="M16 34L56 48V60L16 46Z"/><path class="f s3" d="M56 48L106 32V44L56 60Z"/>${dv(114, 34, 46)}`);
  I.rail = S(`<path class="f" d="M44 8H76V22L65 28V52L92 56V68H28V56L55 52V28L44 22Z"/>${dv(104, 8, 68)}${dh(28, 92, 76)}`);
  I.bar = S(`<circle class="f" cx="22" cy="40" r="16"/><path class="f" d="M78 40L69 55.6H51L42 40L51 24.4H69Z"/><path class="f" d="M113.7 46.5L104.5 55.7H91.5L82.3 46.5V33.5L91.5 24.3H104.5L113.7 33.5Z"/>${dh(6, 38, 68)}`);
  I.pipe = S(`<path class="f" fill-rule="evenodd" d="M36 40a24 24 0 1 0 48 0a24 24 0 1 0 -48 0ZM45 40a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z"/>${dh(36, 84, 74)}<path class="d" d="M60 40L75 40"/>`);
  I.custom = S(`<path class="f" d="M22 60L28 22L56 14L70 30L100 34L94 62Z"/><path class="d" d="M60 24V52M45 38H80" stroke-dasharray="3 2"/><text x="52" y="46" class="tx">A</text>`);
  I.billet = S(`<rect class="f dash" x="6" y="18" width="52" height="44" rx="3"/><path class="f" d="M66 32H78V24H98V32H110V48H98V56H78V48H66Z"/><path class="d" d="M60 40H64" />`);
  I.thermal = S(`<rect class="f" x="14" y="32" width="62" height="16"/><rect class="f dash" x="76" y="32" width="22" height="16"/>${dh(76, 98, 24)}<text x="80" y="20" class="tx">ΔL</text><path class="d" d="M102 56l6-8M102 56l6 8" /><path class="d" d="M12 62h86"/>`);
  I.rebar = S([22, 40, 58].map((y) => `<rect class="f" x="8" y="${y - 5}" width="104" height="10" rx="3"/>` + Array.from({ length: 13 }, (_, i) => `<path class="d rib" d="M${16 + i * 8} ${y - 5}l4 10"/>`).join('')).join(''));
  I.bbs = S(`<path class="f stroke" d="M34 12H84V68H34Z" fill="none" stroke-width="4"/><path class="stroke" d="M34 12l12 12M84 12L72 24" stroke-width="4" fill="none"/>${dh(34, 84, 76)}${dv(96, 12, 68)}`);
  I.framing = S(`<path class="f stroke" d="M8 58L60 14L112 58Z" fill="none"/><path class="stroke" d="M8 58H112M60 14V58M34 36V58M86 36V58M34 36L60 58M86 36L60 58M8 58L34 36" fill="none"/>`);
  I.cladding = S(`<rect class="f" x="10" y="10" width="46" height="28"/><rect class="f" x="62" y="10" width="46" height="28"/><rect class="f" x="10" y="44" width="46" height="26"/>${[0, 1, 2, 3, 4].map((i) => `<rect class="f" x="62" y="${44 + i * 5.4}" width="46" height="3.4"/>`).join('')}${[[14, 14], [52, 14], [66, 14], [104, 14], [14, 66], [52, 66]].map((p) => `<circle class="d" cx="${p[0]}" cy="${p[1]}" r="1.4"/>`).join('')}`);
  I.railing = S(`${[16, 58, 100].map((x) => `<rect class="f" x="${x - 3}" y="12" width="6" height="56"/><rect class="f" x="${x - 6}" y="66" width="12" height="3"/>`).join('')}<rect class="f" x="10" y="10" width="100" height="5" rx="2"/><rect class="f" x="10" y="38" width="100" height="3"/>${Array.from({ length: 12 }, (_, i) => `<path class="stroke" d="M${24 + i * 7} 41V66" stroke-width="1.4"/>`).join('')}`);
  I.coating = S(`<rect class="f" x="10" y="54" width="100" height="14"/><rect class="f s2" x="10" y="48" width="100" height="6"/><rect class="f s3" x="10" y="43" width="100" height="5"/><rect class="d" x="10" y="39" width="100" height="4" fill="rgba(255,180,0,.5)"/><path class="d" d="M96 6L36 34M96 6L84 34M96 6L60 34" stroke-dasharray="2 3"/><circle class="f" cx="98" cy="8" r="5"/>`);
  I.busbar = S(`<rect class="f cu" x="12" y="14" width="96" height="9" rx="1"/><rect class="f cu" x="12" y="30" width="96" height="9" rx="1"/><rect class="f" x="12" y="46" width="96" height="9" rx="1"/>${[28, 56, 92].map((x) => [18, 34, 50].map((y) => `<circle class="d" cx="${x}" cy="${y + 0.5}" r="2"/>`).join('')).join('')}<rect class="f s2" x="40" y="60" width="6" height="10"/><rect class="f s2" x="74" y="60" width="6" height="10"/>`);
  I.earthing = S(`<rect class="soil" x="0" y="36" width="120" height="44"/>${Array.from({ length: 12 }, (_, i) => `<path class="d soilh" d="M${i * 10} 52l8 -8"/>`).join('')}<rect class="f cu" x="56" y="8" width="8" height="58"/><path class="f cu" d="M56 66L60 74L64 66Z"/><path class="stroke" d="M8 36H120" stroke-width="1.5"/><path class="f cu" d="M10 56H56" stroke-width="2"/><path class="stroke" d="M96 8v10M88 18h16M91 22h10M94 26h4" stroke-width="1.6" fill="none"/>`);
  I.cabletray = S(`<rect class="f" x="8" y="18" width="104" height="5"/><rect class="f" x="8" y="57" width="104" height="5"/>${Array.from({ length: 9 }, (_, i) => `<rect class="f" x="${14 + i * 12}" y="23" width="4" height="34"/>`).join('')}<path class="d" d="M8 70H112"/>`);
})();
