/* ===== MC.DATA — metals library, standard sections, tables (all SI: mm, kg, m) ===== */
(function () {
  const MC = (window.MC = window.MC || {});
  const IN = 25.4, LBFT = 1.488164;

  /* ---- Metal & alloy library: rho kg/m³, alpha 1e-6/°C, E GPa, price = indicative USD/kg (editable) ---- */
  MC.METALS = [
    { id: 'steel',  name: 'Carbon / Structural Steel',      rho: 7850,  alpha: 12.0, E: 200, price: 0.9,  g: 'Steels & irons' },
    { id: 'mild',   name: 'Mild Steel (IS 2062 / S275)',    rho: 7850,  alpha: 12.0, E: 200, price: 0.9,  g: 'Steels & irons' },
    { id: 'galv',   name: 'Galvanized Steel',               rho: 7850,  alpha: 12.0, E: 200, price: 1.1,  g: 'Steels & irons' },
    { id: 'ss304',  name: 'Stainless Steel 304',            rho: 7930,  alpha: 17.3, E: 193, price: 3.2,  g: 'Steels & irons' },
    { id: 'ss316',  name: 'Stainless Steel 316',            rho: 7990,  alpha: 16.0, E: 193, price: 4.5,  g: 'Steels & irons' },
    { id: 'ss430',  name: 'Stainless Steel 430 (ferritic)', rho: 7740,  alpha: 10.4, E: 200, price: 2.4,  g: 'Steels & irons' },
    { id: 'cast',   name: 'Cast Iron (grey)',               rho: 7200,  alpha: 10.8, E: 100, price: 0.8,  g: 'Steels & irons' },
    { id: 'ductile',name: 'Ductile Iron',                   rho: 7100,  alpha: 11.0, E: 169, price: 1.0,  g: 'Steels & irons' },
    { id: 'al6061', name: 'Aluminium 6061',                 rho: 2700,  alpha: 23.6, E: 69,  price: 3.0,  g: 'Light metals' },
    { id: 'al6063', name: 'Aluminium 6063',                 rho: 2700,  alpha: 23.4, E: 69,  price: 3.0,  g: 'Light metals' },
    { id: 'al1100', name: 'Aluminium 1100 (pure)',          rho: 2710,  alpha: 23.6, E: 69,  price: 2.8,  g: 'Light metals' },
    { id: 'mg',     name: 'Magnesium',                      rho: 1740,  alpha: 26.0, E: 45,  price: 4.0,  g: 'Light metals' },
    { id: 'ti',     name: 'Titanium (Gr. 2)',               rho: 4510,  alpha: 8.6,  E: 105, price: 15,   g: 'Light metals' },
    { id: 'cu',     name: 'Copper (ETP)',                   rho: 8960,  alpha: 16.5, E: 117, price: 9.5,  g: 'Copper alloys & others' },
    { id: 'brass',  name: 'Brass (70/30)',                  rho: 8500,  alpha: 19.0, E: 100, price: 7.0,  g: 'Copper alloys & others' },
    { id: 'bronze', name: 'Bronze',                         rho: 8800,  alpha: 18.0, E: 105, price: 8.0,  g: 'Copper alloys & others' },
    { id: 'zn',     name: 'Zinc',                           rho: 7140,  alpha: 30.2, E: 108, price: 3.0,  g: 'Copper alloys & others' },
    { id: 'pb',     name: 'Lead',                           rho: 11340, alpha: 28.9, E: 16,  price: 2.2,  g: 'Copper alloys & others' },
    { id: 'ni',     name: 'Nickel',                         rho: 8900,  alpha: 13.4, E: 200, price: 17,   g: 'Copper alloys & others' },
    { id: 'acp',    name: 'Aluminium Composite Panel (ACP, equivalent)', rho: 1375, alpha: 24.0, E: 30, price: 6.0, g: 'Composite', composite: true }
  ];
  MC.metalById = (id) => MC.METALS.find((m) => m.id === id) || MC.METALS[0];
  MC.rho = (v) => (v.metal === 'custom' ? +v.rhoC || 0 : MC.metalById(v.metal).rho);

  /* ---- Standard sections (mm, kg/m). Approximate nominal values; verify against mill catalogue for procurement. ---- */
  const D = (MC.DATA = {});
  const isr = [ // name,h,b,tw,tf,r,mass
    ['ISMB 100',100,75,4.0,7.2,9,11.5],['ISMB 125',125,75,4.4,7.6,9,13.0],['ISMB 150',150,80,4.8,7.6,9,14.9],
    ['ISMB 175',175,90,5.5,8.6,10,19.3],['ISMB 200',200,100,5.7,10.8,11,25.4],['ISMB 225',225,110,6.5,11.8,12,31.2],
    ['ISMB 250',250,125,6.9,12.5,13,37.3],['ISMB 300',300,140,7.5,13.1,14,44.2],['ISMB 350',350,140,8.1,14.2,14,52.4],
    ['ISMB 400',400,140,8.9,16.0,14,61.6],['ISMB 450',450,150,9.4,17.4,15,72.4],['ISMB 500',500,180,10.2,17.2,17,86.9],
    ['ISMB 600',600,210,12.0,20.8,20,122.6]];
  const ub = [
    ['UB 203×133×25',203.2,133.2,5.7,7.8,7.6,25.1],['UB 254×146×31',251.4,146.1,6.0,8.6,7.6,31.1],
    ['UB 305×165×40',303.4,165.0,6.0,10.2,8.9,40.3],['UB 356×171×45',351.4,171.1,7.0,11.5,10.2,45.0],
    ['UB 406×178×54',402.6,177.7,7.7,10.9,10.2,54.1],['UB 457×191×67',453.4,189.9,8.5,12.7,10.2,67.1],
    ['UB 533×210×82',528.3,208.8,9.6,13.2,12.7,82.2],['UB 610×229×101',602.6,227.6,10.5,14.8,12.7,101.2]];
  const uc = [
    ['UC 203×203×46',203.2,203.6,7.2,11.0,10.2,46.1],['UC 254×254×73',254.1,254.6,8.6,14.2,12.7,73.1],
    ['UC 305×305×97',307.9,305.3,9.9,15.4,15.2,97.9]];
  const w = [ // name, d, bf, tw, tf, r (in), lb/ft
    ['W8×31',8.00,7.995,0.285,0.435,0.40,31],['W10×49',9.98,10.0,0.340,0.560,0.50,49],
    ['W12×65',12.12,12.0,0.390,0.605,0.60,65],['W14×90',14.02,14.52,0.440,0.710,0.70,90],
    ['W16×40',16.01,6.995,0.305,0.505,0.35,40],['W18×50',17.99,7.495,0.355,0.570,0.40,50],
    ['W21×68',21.13,8.27,0.430,0.685,0.50,68],['W24×76',23.92,8.99,0.440,0.680,0.50,76]];
  D.IBEAMS = []
    .concat(isr.map((a) => ({ id: a[0], label: a[0], series: 'Indian ISMB (IS 808)', h: a[1], b: a[2], tw: a[3], tf: a[4], r: a[5], mass: a[6] })))
    .concat(ub.map((a) => ({ id: a[0], label: a[0], series: 'British UB', h: a[1], b: a[2], tw: a[3], tf: a[4], r: a[5], mass: a[6] })))
    .concat(uc.map((a) => ({ id: a[0], label: a[0], series: 'British UC', h: a[1], b: a[2], tw: a[3], tf: a[4], r: a[5], mass: a[6] })))
    .concat(w.map((a) => ({ id: a[0], label: a[0], series: 'US wide flange (W)', h: a[1]*IN, b: a[2]*IN, tw: a[3]*IN, tf: a[4]*IN, r: a[5]*IN, mass: a[6]*LBFT })));

  const ismc = [['ISMC 75',75,40,4.8,7.3,6.8],['ISMC 100',100,50,5.0,7.5,9.56],['ISMC 125',125,65,5.0,8.2,13.1],
    ['ISMC 150',150,75,5.4,9.0,16.4],['ISMC 175',175,75,5.7,10.2,19.1],['ISMC 200',200,75,6.2,11.4,22.1],
    ['ISMC 225',225,80,6.4,12.4,25.9],['ISMC 250',250,80,7.1,14.1,30.4],['ISMC 300',300,90,7.8,13.6,35.8],
    ['ISMC 350',350,100,8.1,13.5,42.1],['ISMC 400',400,100,8.6,15.3,49.4]];
  const upn = [['UPN 100',100,50,6.0,8.5,10.6],['UPN 160',160,65,7.5,10.5,18.8],['UPN 200',200,75,8.5,11.5,25.3],['UPN 260',260,90,10.0,14.0,37.9]];
  D.CHANNELS = ismc.map((a) => ({ id: a[0], label: a[0], series: 'Indian ISMC (IS 808)', h: a[1], b: a[2], tw: a[3], tf: a[4], mass: a[5] }))
    .concat(upn.map((a) => ({ id: a[0], label: a[0], series: 'European UPN', h: a[1], b: a[2], tw: a[3], tf: a[4], mass: a[5] })));

  const ea = [[25,3],[30,3],[40,4],[40,5],[50,5],[50,6],[65,6],[65,8],[75,6],[75,8],[90,8],[100,8],[100,10],[130,10],[150,12],[200,16]];
  const ua = [[75,50,6],[100,65,8],[100,75,8],[125,75,8],[150,75,10],[150,90,10],[200,100,12]];
  D.ANGLES = ea.map((a) => ({ id: 'ISA ' + a[0] + '×' + a[0] + '×' + a[1], a: a[0], b: a[0], t: a[1], series: 'Equal angle' }))
    .concat(ua.map((a) => ({ id: 'ISA ' + a[0] + '×' + a[1] + '×' + a[2], a: a[0], b: a[1], t: a[2], series: 'Unequal angle' })));

  D.HOLLOW = [
    ['SHS 50×50×3','SHS',50,50,3],['SHS 75×75×4','SHS',75,75,4],['SHS 100×100×5','SHS',100,100,5],['SHS 150×150×6','SHS',150,150,6],
    ['RHS 100×50×3','RHS',50,100,3],['RHS 150×100×5','RHS',100,150,5],['RHS 200×100×6','RHS',100,200,6],
    ['CHS 60.3×3.6','CHS',60.3,60.3,3.6],['CHS 114.3×4.5','CHS',114.3,114.3,4.5],['CHS 168.3×6.3','CHS',168.3,168.3,6.3],['CHS 219.1×8','CHS',219.1,219.1,8]
  ].map((a) => ({ id: a[0], shape: a[1], B: a[2], H: a[3], t: a[4], series: a[1] }));

  /* Crane / heavy rails: H, head width, base width, web, catalogue mass; hd/bd = head depth & base thickness as % of H (for estimate) */
  D.RAILS = [
    { id: 'QU70',  H: 120,  head: 70,  base: 120,  web: 28,   mass: 52.80, hd: 28, bd: 18, series: 'Crane rail (QU / YB)' },
    { id: 'QU80',  H: 130,  head: 80,  base: 130,  web: 32,   mass: 63.69, hd: 28, bd: 18, series: 'Crane rail (QU / YB)' },
    { id: 'QU100', H: 150,  head: 100, base: 150,  web: 38,   mass: 88.96, hd: 28, bd: 18, series: 'Crane rail (QU / YB)' },
    { id: 'QU120', H: 170,  head: 120, base: 170,  web: 44,   mass: 118.1, hd: 28, bd: 18, series: 'Crane rail (QU / YB)' },
    { id: 'UIC60', H: 172,  head: 72,  base: 150,  web: 16.5, mass: 60.34, hd: 25, bd: 12, series: 'Railway / heavy rail' },
    { id: 'IRS 52 kg', H: 156, head: 67, base: 136, web: 15.5, mass: 51.89, hd: 25, bd: 12, series: 'Railway / heavy rail' },
    { id: 'ASCE 85 lb', H: 131.8, head: 65.1, base: 131.8, web: 14.7, mass: 42.17, hd: 25, bd: 12, series: 'Railway / heavy rail' }
  ];

  /* Pipes: NPS label, OD mm, wall Sch 40/STD, wall Sch 80/XS */
  D.PIPES = [
    ['1/2″',21.3,2.77,3.73],['3/4″',26.7,2.87,3.91],['1″',33.4,3.38,4.55],['1-1/4″',42.2,3.56,4.85],['1-1/2″',48.3,3.68,5.08],
    ['2″',60.3,3.91,5.54],['2-1/2″',73.0,5.16,7.01],['3″',88.9,5.49,7.62],['4″',114.3,6.02,8.56],['6″',168.3,7.11,10.97],
    ['8″',219.1,8.18,12.70],['10″',273.1,9.27,15.09],['12″',323.9,10.31,17.48]
  ].map((a) => ({ id: a[0], od: a[1], s40: a[2], s80: a[3] }));

  D.REBAR_DIA = [6, 8, 10, 12, 16, 20, 25, 28, 32, 36, 40];

  /* Finishing systems: DFT µm, volume solids %, density kg/L, transfer efficiency %, indicative applied rate per m² */
  D.COATINGS = [
    { id: 'powder', name: 'Powder coating',          dft: 70,  solids: 100, dens: 1.5,  eff: 70, rate: 4.5 },
    { id: 'paint',  name: 'Epoxy / PU paint system', dft: 120, solids: 60,  dens: 1.3,  eff: 65, rate: 5.5 },
    { id: 'primer', name: 'Zinc-rich primer',        dft: 60,  solids: 55,  dens: 2.4,  eff: 70, rate: 3.0 },
    { id: 'hdg',    name: 'Hot-dip galvanizing (zinc)', dft: 85, solids: 100, dens: 7.14, eff: 100, rate: 9.0 },
    { id: 'anod',   name: 'Anodizing (aluminium)',   dft: 20,  solids: 100, dens: 0,    eff: 100, rate: 8.0 }
  ];
})();
