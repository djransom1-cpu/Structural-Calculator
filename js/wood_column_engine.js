/**
 * Wood Column / Post Calculation Engine (NDS 2018, ASD)
 *
 * Axial compression check for solid sawn posts, built-up 2x columns,
 * multi-ply LVL, Parallam PSL and glulam columns:
 *   - NDS 3.7.1 column stability factor Cp (both axes, controlling governs)
 *   - NDS 15.3 built-up columns: Kf = 0.6 nailed / 0.75 bolted, applied to
 *     buckling perpendicular to the ply faces (where the plies can slip)
 *   - Adjustments: CD (load duration), CM (wet service), CF (size, Table 4A)
 *   - le/d <= 50 limit (NDS 3.7.1.4)
 *   - Net uplift = W - 0.6D (ASCE 7 ASD), passed on to the footing link
 *
 * DESIGN VALUE SOURCES (reference values, psi):
 *   Dimension lumber 2"-4" thick (DF-L, Hem-Fir, Western Cedars) and Table A
 *     size factors: WWPA Western Lumber Product Use Manual, Table 1 / Table A
 *     (same values as NDS 2018 Supplement Table 4A).
 *   SPF (NLGA) dimension: Fc and E from WWPA 2x4/2x10 table; Emin from the
 *     NDS formula Emin = E(1 - 1.645 x 0.25)(1.03)/1.66, rounded to 10,000.
 *   Southern Pine dimension (size-specific, CF already built in):
 *     SFPA / SPIB design value tables (NDS Supplement Table 4B values).
 *   Posts & Timbers 5"x5" and larger (DF-L, Hem-Fir, Western Cedars):
 *     WWPA Product Use Manual Table 5 (NDS Supplement Table 4D values).
 *   Southern Pine timbers 5"x5"+: SPIB rule book Table 8 (Fc, E; good for wet
 *     or dry service). Emin from the NDS formula above.
 *   Microllam LVL 2.0E and Parallam PSL 1.8E (column grade):
 *     Weyerhaeuser TJ-9020 Specifier's Guide (Mar 2024), Design Stresses table.
 *   Glulam 24F-V4 DF/DF: WFP Glulam Technical Guide 2025 (Fc, Ex min, Ey min).
 * Verify against the current NDS Supplement / manufacturer literature before
 * using for a stamped design.
 */

// ---------- REFERENCE DESIGN VALUES ----------
// table: 'dim' = 2"-4" thick dimension lumber (Table 4A, CF applies)
//        'syp' = Southern Pine dimension, size-specific Fc by nominal width
//        'timber' = Posts & Timbers 5"x5"+ (Table 4D, no CF)
//        'scl' = LVL / PSL, 'glulam' = glulam
export const WOOD_COLUMN_GRADES = [
  // Dimension lumber (4x4, 4x6 posts and built-up 2x plies)
  { name: "DF-L Select Structural", table: 'dim', Fc: 1700, E: 1900000, Emin: 690000 },
  { name: "DF-L No. 1", table: 'dim', Fc: 1500, E: 1700000, Emin: 620000 },
  { name: "DF-L No. 2", table: 'dim', Fc: 1350, E: 1600000, Emin: 580000 },
  { name: "DF-L Stud", table: 'dim', Fc: 850, E: 1400000, Emin: 510000, stud: true },
  { name: "Hem-Fir Select Structural", table: 'dim', Fc: 1500, E: 1600000, Emin: 580000 },
  { name: "Hem-Fir No. 1", table: 'dim', Fc: 1350, E: 1500000, Emin: 550000 },
  { name: "Hem-Fir No. 2", table: 'dim', Fc: 1300, E: 1300000, Emin: 470000 },
  { name: "Hem-Fir Stud", table: 'dim', Fc: 800, E: 1200000, Emin: 440000, stud: true },
  { name: "SPF Select Structural", table: 'dim', Fc: 1400, E: 1500000, Emin: 550000 },
  { name: "SPF No. 1/No. 2", table: 'dim', Fc: 1150, E: 1400000, Emin: 510000 },
  { name: "Western Cedars Select Structural", table: 'dim', Fc: 1000, E: 1100000, Emin: 400000 },
  { name: "Western Cedars No. 1", table: 'dim', Fc: 825, E: 1000000, Emin: 370000 },
  { name: "Western Cedars No. 2", table: 'dim', Fc: 650, E: 1000000, Emin: 370000 },
  { name: "SYP Select Structural", table: 'syp', FcByWidth: { 4: 1900, 6: 1800, 8: 1700 }, E: 1800000, Emin: 660000 },
  { name: "SYP No. 1", table: 'syp', FcByWidth: { 4: 1650, 6: 1550, 8: 1500 }, E: 1600000, Emin: 580000 },
  { name: "SYP No. 2", table: 'syp', FcByWidth: { 4: 1450, 6: 1400, 8: 1350 }, E: 1400000, Emin: 510000 },
  { name: "SYP No. 3 / Stud", table: 'syp', FcByWidth: { 4: 850, 6: 800, 8: 775 }, E: 1300000, Emin: 470000, stud: true },

  // Posts & Timbers 5"x5" and larger (6x6, 8x8 ...)
  { name: "DF-L Select Structural (P&T)", table: 'timber', Fc: 1150, E: 1600000, Emin: 580000 },
  { name: "DF-L No. 1 (P&T)", table: 'timber', Fc: 1000, E: 1600000, Emin: 580000 },
  { name: "DF-L No. 2 (P&T)", table: 'timber', Fc: 700, E: 1300000, Emin: 470000 },
  { name: "Hem-Fir Select Structural (P&T)", table: 'timber', Fc: 975, E: 1300000, Emin: 470000 },
  { name: "Hem-Fir No. 1 (P&T)", table: 'timber', Fc: 850, E: 1300000, Emin: 470000 },
  { name: "Hem-Fir No. 2 (P&T)", table: 'timber', Fc: 575, E: 1100000, Emin: 400000 },
  { name: "Western Cedars Select Structural (P&T)", table: 'timber', Fc: 925, E: 1000000, Emin: 370000 },
  { name: "Western Cedars No. 1 (P&T)", table: 'timber', Fc: 800, E: 1000000, Emin: 370000 },
  { name: "Western Cedars No. 2 (P&T)", table: 'timber', Fc: 550, E: 800000, Emin: 290000 },
  { name: "SYP Select Structural (Timbers)", table: 'timber', Fc: 950, E: 1500000, Emin: 550000, wetOk: true },
  { name: "SYP No. 1 (Timbers)", table: 'timber', Fc: 825, E: 1500000, Emin: 550000, wetOk: true },
  { name: "SYP No. 2 (Timbers)", table: 'timber', Fc: 525, E: 1200000, Emin: 440000, wetOk: true },

  // Engineered (manufacturer values)
  { name: "Microllam LVL 2.0E", table: 'scl', Fc: 2510, E: 2000000, Emin: 1016535 },
  { name: "Parallam PSL 1.8E (Column)", table: 'scl', Fc: 2500, E: 1800000, Emin: 914880 },
  { name: "Glulam 24F-V4 DF/DF", table: 'glulam', Fc: 1650, E: 1800000, Exmin: 950000, Eymin: 850000 }
];

export const WOOD_COLUMN_FAMILIES = {
  'post': 'Solid Sawn Posts (4x4, 6x6, 8x8 ...)',
  'builtup': 'Built-Up 2x Column (2-5 plies)',
  'lvl': 'LVL Multi-Ply Column (1-3/4" plies)',
  'psl': 'Parallam PSL Column',
  'glulam': 'Glulam Column'
};

// Which grade tables each family may use
export const WOOD_COLUMN_FAMILY_TABLES = {
  'post': ['dim', 'syp', 'timber'],
  'builtup': ['dim', 'syp'],
  'lvl': ['scl-lvl'],
  'psl': ['scl-psl'],
  'glulam': ['glulam']
};

// b = thinner face, d = wider face (actual inches). nomW = nominal width for CF / SYP lookup.
export const WOOD_COLUMN_SIZES = [
  { name: "4x4", family: 'post', b: 3.5, d: 3.5, nomW: 4, table: 'dim' },
  { name: "4x6", family: 'post', b: 3.5, d: 5.5, nomW: 6, table: 'dim' },
  { name: "6x6", family: 'post', b: 5.5, d: 5.5, table: 'timber' },
  { name: "6x8", family: 'post', b: 5.5, d: 7.5, table: 'timber' },
  { name: "8x8", family: 'post', b: 7.5, d: 7.5, table: 'timber' },
  { name: "8x10", family: 'post', b: 7.5, d: 9.5, table: 'timber' },
  { name: "10x10", family: 'post', b: 9.5, d: 9.5, table: 'timber' },
  { name: "12x12", family: 'post', b: 11.5, d: 11.5, table: 'timber' },

  // Built-up: ply size (each ply 1.5" thick)
  { name: "2x4", family: 'builtup', t: 1.5, d: 3.5, nomW: 4 },
  { name: "2x6", family: 'builtup', t: 1.5, d: 5.5, nomW: 6 },
  { name: "2x8", family: 'builtup', t: 1.5, d: 7.25, nomW: 8 },

  // LVL plies (1-3/4" thick)
  { name: "1-3/4x3-1/2 LVL", family: 'lvl', t: 1.75, d: 3.5 },
  { name: "1-3/4x5-1/2 LVL", family: 'lvl', t: 1.75, d: 5.5 },
  { name: "1-3/4x7-1/4 LVL", family: 'lvl', t: 1.75, d: 7.25 },
  { name: "1-3/4x9-1/4 LVL", family: 'lvl', t: 1.75, d: 9.25 },
  { name: "1-3/4x11-1/4 LVL", family: 'lvl', t: 1.75, d: 11.25 },

  // Parallam PSL column sizes
  { name: "PSL 3-1/2x3-1/2", family: 'psl', b: 3.5, d: 3.5 },
  { name: "PSL 3-1/2x5-1/4", family: 'psl', b: 3.5, d: 5.25 },
  { name: "PSL 3-1/2x7", family: 'psl', b: 3.5, d: 7 },
  { name: "PSL 5-1/4x5-1/4", family: 'psl', b: 5.25, d: 5.25 },
  { name: "PSL 5-1/4x7", family: 'psl', b: 5.25, d: 7 },
  { name: "PSL 7x7", family: 'psl', b: 7, d: 7 },

  // Glulam (b = width, d = depth)
  { name: "Glulam 3-1/8x6", family: 'glulam', b: 3.125, d: 6 },
  { name: "Glulam 3-1/8x7-1/2", family: 'glulam', b: 3.125, d: 7.5 },
  { name: "Glulam 5-1/8x6", family: 'glulam', b: 5.125, d: 6 },
  { name: "Glulam 5-1/8x7-1/2", family: 'glulam', b: 5.125, d: 7.5 },
  { name: "Glulam 5-1/8x9", family: 'glulam', b: 5.125, d: 9 },
  { name: "Glulam 6-3/4x7-1/2", family: 'glulam', b: 6.75, d: 7.5 },
  { name: "Glulam 6-3/4x9", family: 'glulam', b: 6.75, d: 9 },
  { name: "Glulam 8-3/4x9", family: 'glulam', b: 8.75, d: 9 }
];

export const WOOD_COLUMN_PLY_RANGE = {
  'builtup': [2, 3, 4, 5],
  'lvl': [2, 3, 4]
};

export function getWoodColumnGrade(name) {
  return WOOD_COLUMN_GRADES.find(g => g.name === name) || null;
}

export function getWoodColumnSize(name) {
  return WOOD_COLUMN_SIZES.find(s => s.name === name) || null;
}

// Grades valid for a family + size (posts: 4x sizes use dimension tables,
// 5x5 and larger use Posts & Timbers).
export function gradesForWoodColumn(family, sizeName) {
  if (family === 'lvl') return WOOD_COLUMN_GRADES.filter(g => g.name.startsWith('Microllam'));
  if (family === 'psl') return WOOD_COLUMN_GRADES.filter(g => g.name.startsWith('Parallam'));
  if (family === 'glulam') return WOOD_COLUMN_GRADES.filter(g => g.table === 'glulam');
  if (family === 'builtup') {
    const size = getWoodColumnSize(sizeName);
    return WOOD_COLUMN_GRADES.filter(g => (g.table === 'dim' || g.table === 'syp') && !(g.stud && size && size.nomW > 6));
  }
  // post
  const size = getWoodColumnSize(sizeName);
  if (size && size.table === 'timber') return WOOD_COLUMN_GRADES.filter(g => g.table === 'timber');
  return WOOD_COLUMN_GRADES.filter(g => (g.table === 'dim' || g.table === 'syp') && !(g.stud && size && size.nomW > 6));
}

// NDS Table 4A size factor for Fc (WWPA Table A)
function sizeFactorFc(grade, nomW) {
  if (grade.table !== 'dim') return 1.0;
  if (grade.stud) return nomW <= 4 ? 1.05 : 1.0;
  if (nomW <= 4) return 1.15;
  if (nomW <= 6) return 1.1;
  if (nomW <= 8) return 1.05;
  if (nomW <= 12) return 1.0;
  return 0.9;
}

function referenceFc(grade, nomW) {
  if (grade.table === 'syp') {
    if (nomW <= 4) return grade.FcByWidth[4];
    if (nomW <= 6) return grade.FcByWidth[6];
    return grade.FcByWidth[8];
  }
  return grade.Fc;
}

// NDS 3.7.1 column stability factor
function columnStability(FcE, FcStar, c) {
  const a = FcE / FcStar;
  const x = (1 + a) / (2 * c);
  return x - Math.sqrt(x * x - a / c);
}

/**
 * inputs: {
 *   family, sizeName, numPlies, gradeName, connection ('nailed'|'bolted'),
 *   L_ft, Lweak_ft (optional, blank = same), K, CD, wetService (bool),
 *   P_dl_kips, P_ll_kips, P_uplift_kips
 * }
 */
export function analyzeWoodColumn(inputs) {
  const family = inputs.family || 'post';
  const size = getWoodColumnSize(inputs.sizeName) || WOOD_COLUMN_SIZES.find(s => s.family === family);
  const validGrades = gradesForWoodColumn(family, size.name);
  const grade = validGrades.find(g => g.name === inputs.gradeName) || validGrades[0];

  const isPlied = family === 'builtup' || family === 'lvl';
  const plyChoices = WOOD_COLUMN_PLY_RANGE[family] || [1];
  let n = isPlied ? (Number(inputs.numPlies) || plyChoices[0]) : 1;
  if (isPlied) n = Math.min(Math.max(n, plyChoices[0]), plyChoices[plyChoices.length - 1]);
  const connection = inputs.connection === 'bolted' ? 'bolted' : 'nailed';
  const Kf = isPlied ? (connection === 'bolted' ? 0.75 : 0.6) : 1.0;

  // Cross-section. Axis 1 = buckling across the thick (stacked-ply) direction,
  // axis 2 = buckling across the face depth.
  let dim1, dim2, sectionName;
  if (isPlied) {
    dim1 = n * size.t;      // dimension perpendicular to ply faces (plies can slip -> Kf)
    dim2 = size.d;          // ply face depth
    sectionName = `(${n}) ${size.name}${family === 'builtup' ? ` ${connection === 'bolted' ? 'Bolted' : 'Nailed'}` : ''}`;
  } else {
    dim1 = size.b;
    dim2 = size.d;
    sectionName = size.name;
  }
  const Area = dim1 * dim2;

  const L_ft = Number(inputs.L_ft) || 10;
  const Lweak_ft = Number(inputs.Lweak_ft) > 0 ? Number(inputs.Lweak_ft) : L_ft;
  const K = Number(inputs.K) || 1.0;
  const CD = Number(inputs.CD) || 1.0;
  const wet = !!inputs.wetService;

  // The weak-axis bracing length applies to the thinner dimension.
  const L1_ft = dim1 <= dim2 ? Lweak_ft : L_ft;
  const L2_ft = dim1 <= dim2 ? L_ft : Lweak_ft;
  const le1 = K * L1_ft * 12;
  const le2 = K * L2_ft * 12;
  const ratio1 = le1 / dim1;
  const ratio2 = le2 / dim2;

  const nomW = size.nomW || 0;
  const Fc = referenceFc(grade, nomW);
  const CF = sizeFactorFc(grade, nomW);

  // Wet service factors
  let CM_Fc = 1.0, CM_E = 1.0, wetNote = '';
  let wetNotAllowed = false;
  if (wet) {
    if (grade.table === 'dim' || grade.table === 'syp') {
      CM_Fc = (Fc * CF <= 750) ? 1.0 : 0.8;
      CM_E = 0.9;
    } else if (grade.table === 'timber') {
      CM_Fc = grade.wetOk ? 1.0 : 0.91;
      CM_E = 1.0;
    } else if (grade.table === 'glulam') {
      CM_Fc = 0.73;
      CM_E = 0.833;
    } else if (grade.table === 'scl') {
      wetNotAllowed = true;
      wetNote = 'LVL and untreated PSL are rated for dry use only (Weyerhaeuser TJ-9020).';
    }
  }

  const c = (grade.table === 'scl' || grade.table === 'glulam') ? 0.9 : 0.8;
  const FcStar = Fc * CD * CM_Fc * CF;

  // Emin per axis (glulam has different Emin about x and y)
  let Emin1, Emin2;
  if (grade.table === 'glulam') {
    // dim1 = width b (buckling about y-y), dim2 = depth d (about x-x)
    Emin1 = grade.Eymin; Emin2 = grade.Exmin;
  } else {
    Emin1 = Emin2 = grade.Emin;
  }
  const EminP1 = Emin1 * CM_E;
  const EminP2 = Emin2 * CM_E;

  const FcE1 = 0.822 * EminP1 / (ratio1 * ratio1);
  const FcE2 = 0.822 * EminP2 / (ratio2 * ratio2);
  const Cp1 = Kf * columnStability(FcE1, FcStar, c);
  const Cp2 = columnStability(FcE2, FcStar, c);
  const Cp = Math.min(Cp1, Cp2);
  const controllingAxis = Cp1 <= Cp2 ? 1 : 2;

  const FcPrime = FcStar * Cp;
  const P_allowable_kips = FcPrime * Area / 1000;

  const P_dl = Math.max(0, Number(inputs.P_dl_kips) || 0);
  const P_ll = Math.max(0, Number(inputs.P_ll_kips) || 0);
  const P_applied = +(P_dl + P_ll).toFixed(3);
  const P_uplift = Math.max(0, Number(inputs.P_uplift_kips) || 0);
  const fc_psi = P_applied * 1000 / Area;
  const capacityRatio = FcPrime > 0 ? fc_psi / FcPrime : 99;

  const maxRatio = Math.max(ratio1, ratio2);
  const passSlenderness = maxRatio <= 50;
  const passCompression = capacityRatio <= 1.0;

  // ASCE 7 ASD net uplift: W - 0.6D
  const P_net_tension_kips = Math.max(0, P_uplift - 0.6 * P_dl);
  const isNetTension = P_net_tension_kips > 0;

  const P_cr_kips = Math.min(FcE1, FcE2) * Area / 1000;

  const isPass = passSlenderness && passCompression && !wetNotAllowed;

  return {
    family,
    sectionName,
    gradeName: grade.name,
    numPlies: n,
    connection,
    Kf,
    dim1, dim2, Area,
    L_ft, Lweak_ft, K, CD,
    wetService: wet, CM_Fc, CM_E, wetNotAllowed, wetNote,
    Fc_ref: Fc, CF, c,
    FcStar_psi: FcStar,
    Emin1: EminP1, Emin2: EminP2,
    le1_in: le1, le2_in: le2,
    ratio1, ratio2,
    KLr_max: maxRatio,           // le/d (kept under the steel field name for the diagram)
    FcE1_psi: FcE1, FcE2_psi: FcE2,
    Cp1, Cp2, Cp, controllingAxis,
    FcPrime_psi: FcPrime,
    fc_psi,
    P_dl, P_ll, P_applied, P_uplift,
    P_allowable_kips,
    P_cr_kips,
    P_net_tension_kips, isNetTension,
    capacityRatio,
    passSlenderness, passCompression,
    isPass,
    weight_plf: Area / 144 * (grade.table === 'scl' ? 45 : 35)
  };
}

/** Smallest-area passing section in the chosen family (keeps the chosen grade if valid). */
export function findLightestWoodColumn(inputs) {
  const family = inputs.family || 'post';
  const sizes = WOOD_COLUMN_SIZES.filter(s => s.family === family);
  const plyChoices = WOOD_COLUMN_PLY_RANGE[family] || [1];
  const candidates = [];

  sizes.forEach(size => {
    const grades = gradesForWoodColumn(family, size.name);
    const keepGrade = grades.find(g => g.name === inputs.gradeName);
    // Posts switch between dimension and P&T tables by size; map the chosen
    // grade to the same species/grade in the other table where possible.
    let grade = keepGrade;
    if (!grade && inputs.gradeName) {
      const base = inputs.gradeName.replace(/ \((P&T|Timbers)\)$/, '');
      grade = grades.find(g => g.name.replace(/ \((P&T|Timbers)\)$/, '') === base) ||
              grades.find(g => g.name.startsWith(base.split(' ')[0]));
    }
    if (!grade) grade = grades[0];
    if (!grade) return;

    plyChoices.forEach(n => {
      const res = analyzeWoodColumn({ ...inputs, family, sizeName: size.name, numPlies: n, gradeName: grade.name });
      if (res.isPass) candidates.push({ size, numPlies: n, gradeName: grade.name, result: res });
    });
  });

  if (candidates.length === 0) return { found: false };
  candidates.sort((a, b) => a.result.Area - b.result.Area || b.result.capacityRatio - a.result.capacityRatio);
  const best = candidates[0];
  return { found: true, size: best.size, numPlies: best.numPlies, gradeName: best.gradeName, result: best.result };
}
