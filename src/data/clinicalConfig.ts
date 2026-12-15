/**
 * Configuración centralizada de parámetros clínicos, cohorte CRD,
 * biomarcadores EAACI/GRADE y modelo predictivo de eficacia en Semana 15.
 *
 * Modifica estos valores para recalibrar umbrales, pacientes de ejemplo
 * o coeficientes del modelo sin alterar la lógica de cálculo ni el diseño visual.
 */

import type { CrdPatient } from '../utils/bioinformatics';

// ---------------------------------------------------------------------------
// 1. Protocolo de Ensayo Clínico Virtual (EAACI / GRADE)
// ---------------------------------------------------------------------------

/** Biomarcador longitudinal monitoreado durante el ensayo clínico virtual. */
export interface ClinicalBiomarker {
  /** Nombre corto del biomarcador o variable clínica. */
  name: string;
  /** Nombre completo de la visita o etapa del ensayo. */
  phase: string;
  /** Código corto de visita ('V0' tamizaje, 'S15' inducción, 'M36' mantenimiento, 'M60' post-tratamiento). */
  phaseCode: 'V0' | 'S15' | 'M36' | 'M60';
  /** Interpretación clínica del biomarcador. */
  clinicalMeaning: string;
  /** Valor de corte o criterio de éxito clínico (texto legible). */
  threshold: string;
}

/** Lista de biomarcadores clave del protocolo clínico Fase III (V0 → M60). */
export const CLINICAL_BIOMARKERS: ClinicalBiomarker[] = [
  {
    name: 'sIgE Der p 23',
    phase: 'V0 — Tamizaje',
    phaseCode: 'V0',
    clinicalMeaning: 'Sensibilización mayor infradiagnosticada en LATAM',
    threshold: '> 0.35 kUA/L',
  },
  {
    name: 'FeNO',
    phase: 'V0 — Tamizaje',
    phaseCode: 'V0',
    clinicalMeaning: 'Inflamación eosinofílica de la vía aérea',
    threshold: '> 25 ppb',
  },
  {
    name: 'ΔsIgG4 semana 15',
    phase: 'S15 — Inducción',
    phaseCode: 'S15',
    clinicalMeaning: 'Respuesta bloqueadora temprana frente a Der p 23',
    threshold: '↑ > 2× basal',
  },
  {
    name: 'Δ₁₅w Predictor ML',
    phase: 'S15 — Predicción',
    phaseCode: 'S15',
    clinicalMeaning: 'Biomarcador compuesto (AUC = 0.896) para decisión temprana',
    threshold: 'Probabilidad > 50%',
  },
  {
    name: 'Treg FoxP3+',
    phase: 'M36 — Mantenimiento',
    phaseCode: 'M36',
    clinicalMeaning: 'Tolerancia inmunológica activa establecida',
    threshold: '> 15% de CD4+',
  },
  {
    name: 'LLPC IgE+ / Provocación',
    phase: 'M60 — Post-tratamiento',
    phaseCode: 'M60',
    clinicalMeaning: 'Erradicación de memoria alérgica y remisión sostenida',
    threshold: 'Negativa sostenida',
  },
];

// ---------------------------------------------------------------------------
// 2. Modelo Predictivo Clínico Semana 15 (Regresión Logística + SHAP)
// ---------------------------------------------------------------------------

/** Perfil preconfigurado de paciente para demostración rápida en Fase IV. */
export interface PresetPatient {
  /** Nombre descriptivo mostrado en el botón de selección rápida. */
  name: string;
  /** Puntuación clínica basal de síntomas y medicación (V1 CSMS, escala 0–6). */
  csms: number;
  /** Cambio en IgE específica frente a Der f 1 a semana 15 (kUA/L). */
  deltaSige: number;
  /** Cambio en IgG4 específica frente a Der p 23 a semana 15 (µg/L). */
  deltaSigg4: number;
}

/**
 * Parámetros exactos del modelo logístico de Semana 15:
 * logit(y) = intercept + v1Csms * (V1 CSMS) + deltaDerF1Sige * (Δ₁₅w Der f 1 sIgE) + deltaDerP23Sigg4 * (Δ₁₅w Der p 23 sIgG4)
 */
export const WEEK15_ML_MODEL_CONFIG = {
  /** Coeficientes de la ecuación de regresión logística binaria validada. */
  coefficients: {
    /** Intercepto basal (β₀). */
    intercept: -6.749,
    /** Coeficiente para puntuación clínica basal (V1 CSMS). */
    v1Csms: 1.823,
    /** Coeficiente para Δ₁₅w Der f 1 sIgE (kUA/L). */
    deltaDerF1Sige: 0.068,
    /** Coeficiente para Δ₁₅w Der p 23 sIgG4 (µg/L). */
    deltaDerP23Sigg4: 0.003,
  },
  /** Umbral de probabilidad (0 a 1) para clasificar como "Paciente Respondedor" (0.5 = 50%). */
  responderProbabilityThreshold: 0.5,
  /** Métricas de desempeño clínico reportadas para el modelo validado. */
  metrics: {
    /** Área bajo la curva ROC (0 a 1). */
    aucRoc: 0.896,
    /** Sensibilidad clínica del modelo (%). */
    sensitivityPct: 84.2,
    /** Especificidad clínica del modelo (%). */
    specificityPct: 78.9,
  },
  /** Valores iniciales cargados en los controles deslizantes al abrir Fase IV. */
  sliderDefaults: {
    v1Csms: 4.5,
    deltaDerF1Sige: 10.2,
    deltaDerP23Sigg4: 150.0,
  },
  /** Límites mínimos, máximos y paso de cada control deslizante. */
  sliderRanges: {
    v1Csms: { min: 0, max: 6, step: 0.1 },
    deltaDerF1Sige: { min: -15, max: 30, step: 0.1 },
    deltaDerP23Sigg4: { min: 0, max: 400, step: 5 },
  },
};

/** Pacientes de ejemplo para probar distintos escenarios clínicos con un clic. */
export const PRESET_PATIENTS: PresetPatient[] = [
  {
    name: 'Paciente A (Respondedor Alto — Semana 15)',
    csms: 4.5,
    deltaSige: 10.2,
    deltaSigg4: 150.0,
  },
  {
    name: 'Paciente B (README Cohorte LATAM)',
    csms: 2.4,
    deltaSige: -0.38,
    deltaSigg4: 120.5,
  },
  {
    name: 'Paciente C (No Respondedor — Baja IgG4 Der p 23)',
    csms: 1.8,
    deltaSige: -1.5,
    deltaSigg4: 15.0,
  },
];

// ---------------------------------------------------------------------------
// 3. Cohorte de Diagnóstico Basado en Componentes (CRD — K-Means)
// ---------------------------------------------------------------------------

/** Cohorte inicial LATAM con valores de IgE específica en kUA/L por componente molecular. */
export const SAMPLE_CRD_COHORT: CrdPatient[] = [
  { id: 'PAC-001 (Bogotá)', derP1: 10.5, derP2: 8.2, derP23: 0.5, derP7: 0.1 },
  { id: 'PAC-002 (Medellín)', derP1: 0.2, derP2: 0.1, derP23: 15.4, derP7: 5.2 },
  { id: 'PAC-003 (Santiago)', derP1: 5.4, derP2: 4.1, derP23: 6.2, derP7: 1.1 },
  { id: 'PAC-004 (Lima)', derP1: 14.2, derP2: 11.0, derP23: 1.2, derP7: 0.4 },
  { id: 'PAC-005 (CDMX)', derP1: 0.4, derP2: 0.3, derP23: 18.7, derP7: 6.8 },
  { id: 'PAC-006 (São Paulo)', derP1: 1.1, derP2: 0.9, derP23: 12.1, derP7: 4.4 },
];

/** Valores precargados en el formulario para agregar un nuevo paciente CRD (kUA/L). */
export const CRD_NEW_PATIENT_DEFAULT: CrdPatient = {
  id: 'PAC-007',
  derP1: 0.5,
  derP2: 0.4,
  derP23: 14.2,
  derP7: 3.8,
};
