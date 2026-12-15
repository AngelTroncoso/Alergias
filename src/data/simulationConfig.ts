/**
 * Configuración centralizada de simulaciones, análisis estructural PDB,
 * tablas bioquímicas, diseño CRISPR-Cas9, cinética senolítica y nanovacunas.
 *
 * Modifica únicamente los valores numéricos o listas manteniendo el tipo de dato
 * especificado en cada comentario para evitar errores en los cálculos o la interfaz.
 */

// ---------------------------------------------------------------------------
// 1. Análisis Estructural PDB 3D y Visor Molecular
// ---------------------------------------------------------------------------

/** Configuración para la visualización 3D en Canvas (ProteinViewer3D.tsx). */
export interface Viewer3DConfig {
  /** Rotación inicial en eje X (radianes). */
  initialRotX: number;
  /** Rotación inicial en eje Y (radianes). */
  initialRotY: number;
  /** Factor de zoom inicial (1.0 = escala estándar). */
  initialZoom: number;
  /** Zoom mínimo permitido por el usuario. */
  minZoom: number;
  /** Zoom máximo permitido por el usuario. */
  maxZoom: number;
  /** Modo de color inicial: 'exposure' (SASA) o 'chain' (cadenas). */
  defaultColorMode: 'exposure' | 'chain';
  /** Paleta hexadecimal asignada por cadena cuando el modo es 'chain'. */
  chainColors: string[];
}

/** Residuos catalíticos u objetivos destacados automáticamente en el visor 3D. */
export interface CatalyticHighlightRule {
  /** Código PDB de 4 caracteres en mayúsculas al que aplica la regla (ej. '5DM2'). */
  pdbId: string;
  /** Identificador de cadena PDB (ej. 'A'). */
  chainID: string;
  /** Números de residuo (resSeq) que se resaltan en rojo (ej. [132, 170] para Cys132/His170). */
  resSeqList: number[];
  /** Etiqueta descriptiva mostrada en la leyenda del visor 3D. */
  legendLabel: string;
}

export interface StructuralAnalysisConfig {
  /** ID PDB de 4 caracteres cargado automáticamente al abrir la pestaña de Estructuras. */
  defaultPdbId: string;
  /** Regla de resaltado del sitio catalítico / residuos clave (por defecto Der p 1: 5DM2). */
  catalyticHighlight: CatalyticHighlightRule;
  /** Radio en Ångströms (Å) para contar vecinos Cα y estimar exposición al solvente (SASA). */
  sasaCoordinationRadiusA: number;
  /** Número máximo de vecinos Cα dentro del radio para considerar un residuo expuesto en superficie. */
  sasaMaxNeighborsExposed: number;
  /** Distancia máxima Cα–Cα en Ångströms (Å) para agrupar residuos expuestos en un mismo parche. */
  surfacePatchCutoffA: number;
  /** Cantidad mínima de residuos expuestos para reportar un parche candidato a epítopo. */
  minResiduesPerPatch: number;
  /** Cantidad máxima de parches de superficie mostrados en la tabla (ordenados por tamaño). */
  maxSurfacePatches: number;
  /** Umbral de distancia euclidiana en Ångströms (Å) compatible con entrecruzamiento IgE en FcεRI. */
  fceriCrosslinkingThresholdA: number;
  /** Parámetros visuales iniciales del visor molecular 3D. */
  viewer3D: Viewer3DConfig;
}

export const STRUCTURAL_ANALYSIS_CONFIG: StructuralAnalysisConfig = {
  defaultPdbId: '5DM2',
  catalyticHighlight: {
    pdbId: '5DM2',
    chainID: 'A',
    resSeqList: [132, 170],
    legendLabel: 'Sitio catalítico (Cys132 / His170)',
  },
  sasaCoordinationRadiusA: 10.0,
  sasaMaxNeighborsExposed: 16,
  surfacePatchCutoffA: 8.5,
  minResiduesPerPatch: 4,
  maxSurfacePatches: 12,
  fceriCrosslinkingThresholdA: 30,
  viewer3D: {
    initialRotX: 0.35,
    initialRotY: 0.55,
    initialZoom: 1.0,
    minZoom: 0.5,
    maxZoom: 2.4,
    defaultColorMode: 'exposure',
    chainColors: ['#0f766e', '#2563eb', '#d97706', '#7c3aed', '#db2777'],
  },
};

// ---------------------------------------------------------------------------
// 2. Tablas Bioquímicas Estándar (Propiedades Fisicoquímicas PDB)
// ---------------------------------------------------------------------------

/** Mapa estándar de códigos de aminoácidos de 3 letras (PDB) a 1 letra. */
export const THREE_TO_ONE: Record<string, string> = {
  ALA: 'A',
  ARG: 'R',
  ASN: 'N',
  ASP: 'D',
  CYS: 'C',
  GLN: 'Q',
  GLU: 'E',
  GLY: 'G',
  HIS: 'H',
  ILE: 'I',
  LEU: 'L',
  LYS: 'K',
  MET: 'M',
  PHE: 'F',
  PRO: 'P',
  SER: 'S',
  THR: 'T',
  TRP: 'W',
  TYR: 'Y',
  VAL: 'V',
};

/** Conjunto de aminoácidos clasificados como hidrofóbicos (código PDB de 3 letras). */
export const HYDROPHOBIC_AA_LIST: string[] = [
  'ALA',
  'VAL',
  'LEU',
  'ILE',
  'MET',
  'PHE',
  'TRP',
  'PRO',
  'TYR',
];

/** Cargas netas aproximadas por residuo a pH fisiológico 7.4 (unidades de carga elemental). */
export const AA_CHARGES_PH74: Record<string, number> = {
  ARG: 1,
  LYS: 1,
  ASP: -1,
  GLU: -1,
};

/** Escala de hidropatía Kyte-Doolittle utilizada para calcular el índice GRAVY (igual a BioPython ProtParam). */
export const KYTE_DOOLITTLE: Record<string, number> = {
  A: 1.8,
  R: -4.5,
  N: -3.5,
  D: -3.5,
  C: 2.5,
  Q: -3.5,
  E: -3.5,
  G: -0.4,
  H: -3.2,
  I: 4.5,
  L: 3.8,
  K: -3.9,
  M: 1.9,
  F: 2.8,
  P: -1.6,
  S: -0.8,
  T: -0.7,
  W: -0.9,
  Y: -1.3,
  V: 4.2,
};

/** Valores pKa usados en la bisección Henderson-Hasselbalch para el punto isoeléctrico teórico (pI). */
export const PKA_PARAMETERS = {
  /** pKa del extremo N-terminal. */
  nTerminal: 7.5,
  /** pKa del extremo C-terminal. */
  cTerminal: 3.55,
  /** Cadenas laterales básicas con carga positiva. */
  positiveSideChains: { K: 10.0, R: 12.0, H: 5.98 } as Record<string, number>,
  /** Cadenas laterales ácidas con carga negativa. */
  negativeSideChains: { D: 4.05, E: 4.45, C: 9.0, Y: 10.0 } as Record<string, number>,
};

// ---------------------------------------------------------------------------
// 3. Predicción Local de Epítopos MHC II (Respaldo PSSM)
// ---------------------------------------------------------------------------

export interface PriorityPeptideOverride {
  /** Secuencia exacta del péptido de 15 aminoácidos. */
  peptide: string;
  /** IC50 en nM para alelo HLA-DRB1*04:01. */
  ic50Drb1_0401: number;
  /** IC50 en nM para alelo HLA-DRB1*01:01. */
  ic50Drb1_0101: number;
  /** IC50 en nM para otros alelos LATAM (ej. *04:07). */
  ic50DefaultLatam: number;
  /** Rango percentil asignado (%). */
  percentileRank: number;
}

export const MHC2_PREDICTION_CONFIG = {
  /** Longitud estándar de los péptidos MHC clase II en aminoácidos (por defecto 15-mer). */
  defaultPeptideLength: 15,
  /** Umbral de IC50 en nanomolar (nM) por debajo del cual un péptido se clasifica como candidato Treg. */
  tregIc50ThresholdNm: 10.0,
  /** Umbral máximo de rango percentil (%) en resultados en vivo de IEDB para marcar candidato Treg. */
  tregPercentileThreshold: 10,
  /** Pesos de anclaje por aminoácido en el núcleo 9-mer (posiciones P1, P4, P6, P9); menor = mayor afinidad. */
  anchorWeights: {
    Y: -1.8,
    F: -1.7,
    W: -1.5,
    L: -1.3,
    I: -1.2,
    V: -1.0,
    M: -0.9,
    R: -0.7,
    K: -0.5,
    A: -0.4,
    T: -0.2,
    S: -0.1,
    N: 0.1,
    Q: 0.2,
    C: -0.3,
    H: 0.0,
    G: 0.4,
    P: 0.9,
    D: 1.1,
    E: 1.1,
  } as Record<string, number>,
  /** Valores IC50 validados en literatura/notebooks para péptidos prioritarios de Der p 23. */
  priorityPeptideOverrides: [
    {
      peptide: 'CPSRFGYFADPKDPH',
      ic50Drb1_0401: 0.8,
      ic50Drb1_0101: 1.2,
      ic50DefaultLatam: 2.4,
      percentileRank: 0.7,
    },
    {
      peptide: 'CPGNTRWNEDEETCT',
      ic50Drb1_0401: 2.1,
      ic50Drb1_0101: 5.5,
      ic50DefaultLatam: 4.3,
      percentileRank: 2.4,
    },
  ] as PriorityPeptideOverride[],
};

// ---------------------------------------------------------------------------
// 4. Parámetros de Fase II: CRISPR-Cas9, LLPC, ARNm-LNP y PLGA+CpG DLS
// ---------------------------------------------------------------------------

/** Parámetros del diseñador de guías sgRNA CRISPR-Cas9 (NGG). */
export const CRISPR_SIMULATION_CONFIG = {
  /** Longitud de la secuencia guía en nucleótidos (nt). */
  guideLengthNt: 20,
  /** Terminación del motivo PAM para SpCas9 ('GG' corresponde a NGG). */
  pamSuffix: 'GG',
  /** Contenido GC óptimo objetivo como fracción decimal (0.55 = 55%). */
  targetGcRatio: 0.55,
  /** Número máximo de guías mostradas en la tabla de resultados. */
  maxDisplayedGuides: 10,
};

/** Parámetros del simulador de decaimiento senolítico de células plasmáticas IgE+ (LLPC). */
export const LLPC_DECAY_CONFIG = {
  /** Población inicial por defecto de células LLPC IgE+ (conteo celular). */
  defaultInitialPopulation: 1000,
  /** Población mínima permitida en el input numérico. */
  minInitialPopulation: 100,
  /** Vida media basal por defecto en días (>49 días para LLPC vs ~3 días para SLPC). */
  defaultHalfLifeDays: 49,
  /** Vida media mínima permitida en días (3 días = vida media de SLPC). */
  minHalfLifeDays: 3,
  /** Tasa adicional de muerte celular inducida por senolítico (ej. Navitoclax, días⁻¹). */
  defaultSenolyticRate: 0.05,
  /** Límite inferior del deslizador de eficacia senolítica (días⁻¹). */
  minSenolyticRate: 0.01,
  /** Límite superior del deslizador de eficacia senolítica (días⁻¹). */
  maxSenolyticRate: 0.12,
  /** Paso del deslizador de eficacia senolítica. */
  stepSenolyticRate: 0.01,
  /** Puntos temporales en días evaluados en las barras comparativas. */
  simulationDays: [0, 30, 60, 90, 120, 180, 240, 300, 365],
};

/** Parámetros de cinética inmunológica para vacuna ARNm-LNP bivalente (Der p 1 + Der p 2). */
export const MRNA_LNP_CONFIG = {
  /** Dosis inicial por defecto en microgramos (µg). */
  defaultDoseUg: 30,
  /** Dosis mínima del deslizador (µg). */
  minDoseUg: 10,
  /** Dosis máxima del deslizador (µg). */
  maxDoseUg: 60,
  /** Incremento del deslizador (µg). */
  stepDoseUg: 5,
  /** Dosis de referencia para normalizar el factor multiplicativo de respuesta (µg). */
  referenceDoseUg: 30,
  /** Nivel basal proyectado de IgG4 bloqueadora (unidades relativas). */
  baselineIgg4: 10,
  /** Tasa de incremento de IgG4 por intervalo de 4 semanas a dosis de referencia. */
  igg4GrowthRate: 0.35,
  /** Nivel basal proyectado de IgE patogénica (unidades relativas). */
  baselineIge: 120,
  /** Piso mínimo de IgE patogénica en la curva proyectada. */
  minIge: 12,
  /** Tasa de caída exponencial semanal de IgE a dosis de referencia. */
  igeDecayRate: 0.045,
  /** Semanas evaluadas en la tabla de seguimiento inmunológico. */
  evaluationWeeks: [0, 4, 8, 12, 15, 24, 36],
};

/** Parámetros de caracterización DLS (Dynamic Light Scattering) de nanopartículas PLGA + CpG. */
export const PLGA_DLS_CONFIG = {
  /** Diámetro hidrodinámico medio en nanómetros (nm). */
  meanDiameterNm: 175.3,
  /** Desviación estándar de la distribución gaussiana de tamaño en nm. */
  stdDevNm: 6.58,
  /** Índice de polidispersidad (PDI, adimensional). */
  pdi: 0.258,
  /** Puntos centrales en nm para el histograma de distribución de tamaño. */
  histogramBinsNm: [155, 160, 165, 170, 175, 180, 185, 190, 195],
};
