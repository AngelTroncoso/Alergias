import {
  AA_CHARGES_PH74,
  CRISPR_SIMULATION_CONFIG,
  HYDROPHOBIC_AA_LIST,
  KYTE_DOOLITTLE,
  MHC2_PREDICTION_CONFIG,
  PKA_PARAMETERS,
  STRUCTURAL_ANALYSIS_CONFIG,
  THREE_TO_ONE,
} from '../data/simulationConfig';
import { WEEK15_ML_MODEL_CONFIG } from '../data/clinicalConfig';

export { THREE_TO_ONE };

export interface PdbAtom {
  serial: number;
  name: string;
  resName: string;
  chainID: string;
  resSeq: number;
  x: number;
  y: number;
  z: number;
}

export interface PdbResidueSummary {
  key: string;
  chainID: string;
  resSeq: number;
  resName: string;
  ca: PdbAtom;
  atomCount: number;
  neighborCount: number;
  exposed: boolean;
}

export interface SurfacePatch {
  id: number;
  chainID: string;
  residues: PdbResidueSummary[];
  netCharge: number;
  gravy: number;
  hydrophobicPct: number;
  centerOfMass: { x: number; y: number; z: number };
  maxIntraDistanceA: number;
}

export interface PdbAnalysisResult {
  pdbId: string;
  chains: string[];
  totalResidues: number;
  totalAtoms: number;
  sequenceOneLetter: string;
  aminoAcidCounts: Record<string, number>;
  hydrophobicPct: number;
  avgNetCharge: number;
  totalNetCharge: number;
  theoreticalPI: number;
  gravy: number;
  residues: PdbResidueSummary[];
  patches: SurfacePatch[];
}

const HYDROPHOBIC_AA = new Set(HYDROPHOBIC_AA_LIST);

export function computeTheoreticalPI(seq: string): number {
  if (!seq.length) return 7.0;
  const counts: Record<string, number> = {};
  for (const aa of seq) {
    counts[aa] = (counts[aa] || 0) + 1;
  }

  const chargeAtPh = (ph: number) => {
    let charge =
      1 / (1 + Math.pow(10, ph - PKA_PARAMETERS.nTerminal)) -
      1 / (1 + Math.pow(10, PKA_PARAMETERS.cTerminal - ph));
    for (const [aa, pka] of Object.entries(PKA_PARAMETERS.positiveSideChains)) {
      const c = counts[aa] || 0;
      if (c > 0) charge += c / (1 + Math.pow(10, ph - pka));
    }
    for (const [aa, pka] of Object.entries(PKA_PARAMETERS.negativeSideChains)) {
      const c = counts[aa] || 0;
      if (c > 0) charge -= c / (1 + Math.pow(10, pka - ph));
    }
    return charge;
  };

  let low = 0.0;
  let high = 14.0;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (chargeAtPh(mid) > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return Number(((low + high) / 2).toFixed(2));
}

export function computeGravy(seq: string): number {
  if (!seq.length) return 0;
  let sum = 0;
  let valid = 0;
  for (const aa of seq) {
    if (aa in KYTE_DOOLITTLE) {
      sum += KYTE_DOOLITTLE[aa];
      valid++;
    }
  }
  return valid > 0 ? Number((sum / valid).toFixed(3)) : 0;
}

export function euclideanDistance(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function analyzePdbText(pdbId: string, pdbText: string): PdbAnalysisResult {
  const lines = pdbText.split(/\r?\n/);
  const atoms: PdbAtom[] = [];

  for (const line of lines) {
    if (!line.startsWith('ATOM  ')) continue;
    const altLoc = line[16];
    if (altLoc !== ' ' && altLoc !== 'A') continue;

    const name = line.slice(12, 16).trim();
    const resName = line.slice(17, 20).trim();
    if (!(resName in THREE_TO_ONE)) continue;

    const chainID = (line[21] || 'A').trim() || 'A';
    const resSeq = parseInt(line.slice(22, 26).trim(), 10);
    const x = parseFloat(line.slice(30, 38).trim());
    const y = parseFloat(line.slice(38, 46).trim());
    const z = parseFloat(line.slice(46, 54).trim());
    const serial = parseInt(line.slice(6, 11).trim(), 10);

    if (Number.isNaN(resSeq) || Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) continue;
    atoms.push({ serial, name, resName, chainID, resSeq, x, y, z });
  }

  const residueMap = new Map<string, { chainID: string; resSeq: number; resName: string; ca?: PdbAtom; atomCount: number; firstAtom: PdbAtom }>();
  const chainSet = new Set<string>();

  for (const atom of atoms) {
    chainSet.add(atom.chainID);
    const key = `${atom.chainID}:${atom.resSeq}`;
    const existing = residueMap.get(key);
    if (!existing) {
      residueMap.set(key, {
        chainID: atom.chainID,
        resSeq: atom.resSeq,
        resName: atom.resName,
        ca: atom.name === 'CA' ? atom : undefined,
        atomCount: 1,
        firstAtom: atom,
      });
    } else {
      existing.atomCount += 1;
      if (atom.name === 'CA') existing.ca = atom;
    }
  }

  const residues: PdbResidueSummary[] = [];
  const aminoAcidCounts: Record<string, number> = {};
  let hydrophobicCount = 0;
  let totalCharge = 0;
  let seqOne = '';

  for (const [key, r] of residueMap.entries()) {
    const ca = r.ca || r.firstAtom;
    residues.push({
      key,
      chainID: r.chainID,
      resSeq: r.resSeq,
      resName: r.resName,
      ca,
      atomCount: r.atomCount,
      neighborCount: 0,
      exposed: false,
    });
    aminoAcidCounts[r.resName] = (aminoAcidCounts[r.resName] || 0) + 1;
    if (HYDROPHOBIC_AA.has(r.resName)) hydrophobicCount++;
    totalCharge += AA_CHARGES_PH74[r.resName] || 0;
    seqOne += THREE_TO_ONE[r.resName] || '';
  }

  // Solvent exposure heuristic via local CA coordination number
  const {
    sasaCoordinationRadiusA,
    sasaMaxNeighborsExposed,
    surfacePatchCutoffA,
    minResiduesPerPatch,
    maxSurfacePatches,
  } = STRUCTURAL_ANALYSIS_CONFIG;

  for (let i = 0; i < residues.length; i++) {
    let neighbors = 0;
    for (let j = 0; j < residues.length; j++) {
      if (i === j) continue;
      if (euclideanDistance(residues[i].ca, residues[j].ca) <= sasaCoordinationRadiusA) {
        neighbors++;
      }
    }
    residues[i].neighborCount = neighbors;
    residues[i].exposed = neighbors <= sasaMaxNeighborsExposed;
  }

  // Spatial clustering of surface-exposed residues into patches
  const exposedList = residues.filter((r) => r.exposed);
  const visited = new Set<string>();
  const patches: SurfacePatch[] = [];

  for (const startRes of exposedList) {
    if (visited.has(startRes.key)) continue;
    const queue: PdbResidueSummary[] = [startRes];
    visited.add(startRes.key);
    const cluster: PdbResidueSummary[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      cluster.push(curr);
      for (const cand of exposedList) {
        if (visited.has(cand.key)) continue;
        if (cand.chainID === curr.chainID && euclideanDistance(curr.ca, cand.ca) <= surfacePatchCutoffA) {
          visited.add(cand.key);
          queue.push(cand);
        }
      }
    }

    if (cluster.length >= minResiduesPerPatch) {
      const patchSeq = cluster.map((c) => THREE_TO_ONE[c.resName] || '').join('');
      const patchHydro = cluster.filter((c) => HYDROPHOBIC_AA.has(c.resName)).length;
      const patchCharge = cluster.reduce((acc, c) => acc + (AA_CHARGES_PH74[c.resName] || 0), 0);
      const com = cluster.reduce(
        (acc, c) => ({ x: acc.x + c.ca.x, y: acc.y + c.ca.y, z: acc.z + c.ca.z }),
        { x: 0, y: 0, z: 0 }
      );
      com.x /= cluster.length;
      com.y /= cluster.length;
      com.z /= cluster.length;

      let maxDist = 0;
      for (let i = 0; i < cluster.length; i++) {
        for (let j = i + 1; j < cluster.length; j++) {
          const d = euclideanDistance(cluster[i].ca, cluster[j].ca);
          if (d > maxDist) maxDist = d;
        }
      }

      patches.push({
        id: patches.length + 1,
        chainID: cluster[0].chainID,
        residues: cluster,
        netCharge: patchCharge,
        gravy: computeGravy(patchSeq),
        hydrophobicPct: Number(((patchHydro / cluster.length) * 100).toFixed(1)),
        centerOfMass: com,
        maxIntraDistanceA: Number(maxDist.toFixed(2)),
      });
    }
  }

  patches.sort((a, b) => b.residues.length - a.residues.length);
  patches.forEach((p, idx) => {
    p.id = idx + 1;
  });

  const totalResidues = residues.length || 1;
  return {
    pdbId,
    chains: Array.from(chainSet),
    totalResidues: residues.length,
    totalAtoms: atoms.length,
    sequenceOneLetter: seqOne,
    aminoAcidCounts,
    hydrophobicPct: Number(((hydrophobicCount / totalResidues) * 100).toFixed(2)),
    avgNetCharge: Number((totalCharge / totalResidues).toFixed(4)),
    totalNetCharge: totalCharge,
    theoreticalPI: computeTheoreticalPI(seqOne),
    gravy: computeGravy(seqOne),
    residues,
    patches: patches.slice(0, maxSurfacePatches),
  };
}

export interface CrisprGuideCandidate {
  index: number;
  startPos: number;
  guide20nt: string;
  pam: string;
  strand: '+' | '-';
  gcContent: number;
  polyTFlag: boolean;
  onTargetScore: number;
}

function reverseComplement(dna: string): string {
  const map: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C' };
  return dna
    .split('')
    .reverse()
    .map((b) => map[b] || 'N')
    .join('');
}

export function designSgrnaTargets(rawSequence: string): CrisprGuideCandidate[] {
  const seq = rawSequence.toUpperCase().replace(/[^ACGT]/g, '');
  const candidates: CrisprGuideCandidate[] = [];
  const { guideLengthNt, pamSuffix, targetGcRatio } = CRISPR_SIMULATION_CONFIG;
  const windowLength = guideLengthNt + 3; // 20nt guía + 3nt PAM (NGG)

  const scoreGuide = (g: string) => {
    const gc = (g.match(/[GC]/g) || []).length / g.length;
    const gcPenalty = Math.abs(gc - targetGcRatio) * 60;
    const seedGc = (g.slice(12).match(/[GC]/g) || []).length;
    const polyT = g.includes('TTTT');
    let score = 88 - gcPenalty + (seedGc >= 4 && seedGc <= 6 ? 8 : 0) - (polyT ? 25 : 0);
    score = Math.max(15, Math.min(99, Math.round(score)));
    return { gcPct: Number((gc * 100).toFixed(1)), polyT, score };
  };

  for (let i = 0; i <= seq.length - windowLength; i++) {
    const win = seq.slice(i, i + windowLength);
    if (win.endsWith(pamSuffix)) {
      const guide = win.slice(0, guideLengthNt);
      const pam = win.slice(guideLengthNt, windowLength);
      const { gcPct, polyT, score } = scoreGuide(guide);
      candidates.push({
        index: candidates.length + 1,
        startPos: i + 1,
        guide20nt: guide,
        pam,
        strand: '+',
        gcContent: gcPct,
        polyTFlag: polyT,
        onTargetScore: score,
      });
    }
  }

  const rc = reverseComplement(seq);
  for (let i = 0; i <= rc.length - windowLength; i++) {
    const win = rc.slice(i, i + windowLength);
    if (win.endsWith(pamSuffix)) {
      const guide = win.slice(0, guideLengthNt);
      const pam = win.slice(guideLengthNt, windowLength);
      const { gcPct, polyT, score } = scoreGuide(guide);
      candidates.push({
        index: candidates.length + 1,
        startPos: seq.length - (i + windowLength) + 1,
        guide20nt: guide,
        pam,
        strand: '-',
        gcContent: gcPct,
        polyTFlag: polyT,
        onTargetScore: score,
      });
    }
  }

  return candidates.sort((a, b) => b.onTargetScore - a.onTargetScore);
}

export interface AitPredictionResult {
  logitY: number;
  probability: number;
  isResponder: boolean;
  shapContributions: Array<{
    feature: string;
    label: string;
    value: string;
    logOddsContribution: number;
  }>;
}

/**
 * Implementa la fórmula exacta del reporte y notebooks:
 * y = -6.749 + 1.823 * (V1 CSMS) + 0.068 * (Δ15w Der f 1 sIgE) + 0.003 * (Δ15w Der p 23 sIgG4)
 */
export function predictAitEfficacy(v1Csms: number, deltaDerF1Sige: number, deltaDerP23Sigg4: number): AitPredictionResult {
  const { coefficients, responderProbabilityThreshold } = WEEK15_ML_MODEL_CONFIG;
  const intercept = coefficients.intercept;
  const cCsms = coefficients.v1Csms * v1Csms;
  const cSige = coefficients.deltaDerF1Sige * deltaDerF1Sige;
  const cSigg4 = coefficients.deltaDerP23Sigg4 * deltaDerP23Sigg4;
  const logitY = intercept + cCsms + cSige + cSigg4;
  const probability = 1 / (1 + Math.exp(-logitY));

  return {
    logitY: Number(logitY.toFixed(4)),
    probability,
    isResponder: probability >= responderProbabilityThreshold,
    shapContributions: [
      {
        feature: 'V1_CSMS',
        label: 'Puntuación Clínica Basal (V1 CSMS)',
        value: v1Csms.toFixed(2),
        logOddsContribution: Number(cCsms.toFixed(4)),
      },
      {
        feature: 'delta_Der_f1_sIgE',
        label: 'Δ₁₅w Der f 1 sIgE (kUA/L)',
        value: `${deltaDerF1Sige >= 0 ? '+' : ''}${deltaDerF1Sige.toFixed(2)}`,
        logOddsContribution: Number(cSige.toFixed(4)),
      },
      {
        feature: 'delta_Der_p23_sIgG4',
        label: 'Δ₁₅w Der p 23 sIgG4 (µg/L)',
        value: `${deltaDerP23Sigg4 >= 0 ? '+' : ''}${deltaDerP23Sigg4.toFixed(1)}`,
        logOddsContribution: Number(cSigg4.toFixed(4)),
      },
    ],
  };
}

export interface PeptidePredictionRow {
  start: number;
  end: number;
  peptide: string;
  allele: string;
  ic50Estimate: number;
  percentileRank: number;
  tregCandidate: boolean;
  source: 'iedb-live' | 'pssm-local';
}

export function localPredictMhc2Peptides(
  sequence: string,
  allele: string,
  length = MHC2_PREDICTION_CONFIG.defaultPeptideLength
): PeptidePredictionRow[] {
  const clean = sequence.toUpperCase().replace(/[^A-Z]/g, '');
  const results: PeptidePredictionRow[] = [];
  if (clean.length < length) return results;

  const alleleOffset =
    allele.includes('04:07') ? -0.35 : allele.includes('08:02') ? -0.2 : allele.includes('04:01') ? -0.25 : 0;
  const { anchorWeights, priorityPeptideOverrides, tregIc50ThresholdNm } = MHC2_PREDICTION_CONFIG;

  for (let i = 0; i <= clean.length - length; i++) {
    const pep = clean.slice(i, i + length);
    const override = priorityPeptideOverrides.find((p) => p.peptide === pep);
    if (override) {
      const ic50 = allele.includes('04:01')
        ? override.ic50Drb1_0401
        : allele.includes('01:01')
          ? override.ic50Drb1_0101
          : override.ic50DefaultLatam;
      results.push({
        start: i + 1,
        end: i + length,
        peptide: pep,
        allele,
        ic50Estimate: ic50,
        percentileRank: override.percentileRank,
        tregCandidate: ic50 < tregIc50ThresholdNm,
        source: 'pssm-local',
      });
      continue;
    }

    // Core 9-mer binding pocket scoring (P1, P4, P6, P9 anchors)
    let bestScore = 99;
    for (let j = 0; j <= length - 9; j++) {
      const core = pep.slice(j, j + 9);
      const raw =
        (anchorWeights[core[0]] ?? 0) * 1.4 +
        (anchorWeights[core[3]] ?? 0) * 1.1 +
        (anchorWeights[core[5]] ?? 0) * 1.0 +
        (anchorWeights[core[8]] ?? 0) * 1.2 +
        alleleOffset;
      bestScore = Math.min(bestScore, raw);
    }

    const ic50 = Number(Math.max(0.6, Math.min(500, Math.exp(bestScore + 3.1))).toFixed(2));
    const rank = Number(Math.max(0.4, Math.min(99, ic50 * 0.52)).toFixed(1));
    results.push({
      start: i + 1,
      end: i + length,
      peptide: pep,
      allele,
      ic50Estimate: ic50,
      percentileRank: rank,
      tregCandidate: ic50 < tregIc50ThresholdNm,
      source: 'pssm-local',
    });
  }

  return results.sort((a, b) => a.ic50Estimate - b.ic50Estimate);
}

export interface CrdPatient {
  id: string;
  derP1: number;
  derP2: number;
  derP23: number;
  derP7: number;
}

export interface CrdClusteredPatient extends CrdPatient {
  cluster: 0 | 1;
  phenotype: 'Perfil Clásico (Der p 1/2)' | 'Perfil Oculto (Der p 23 dominante)';
  recommendation: string;
}

export function clusterCrdPatients(patients: CrdPatient[]): CrdClusteredPatient[] {
  if (patients.length === 0) return [];
  const vec = (p: CrdPatient) => [p.derP1, p.derP2, p.derP23, p.derP7];
  const dist = (a: number[], b: number[]) =>
    Math.sqrt(a.reduce((sum, val, idx) => sum + (val - b[idx]) ** 2, 0));

  // Deterministic initialization: highest Der p 1/2 vs highest Der p 23
  let c0 = vec(patients.reduce((best, cur) => (cur.derP1 + cur.derP2 > best.derP1 + best.derP2 ? cur : best)));
  let c1 = vec(patients.reduce((best, cur) => (cur.derP23 > best.derP23 ? cur : best)));

  let assignments = new Array<number>(patients.length).fill(0);
  for (let iter = 0; iter < 15; iter++) {
    assignments = patients.map((p) => (dist(vec(p), c0) <= dist(vec(p), c1) ? 0 : 1));
    const g0 = patients.filter((_, i) => assignments[i] === 0);
    const g1 = patients.filter((_, i) => assignments[i] === 1);
    if (g0.length > 0) {
      c0 = [0, 1, 2, 3].map((k) => g0.reduce((s, p) => s + vec(p)[k], 0) / g0.length);
    }
    if (g1.length > 0) {
      c1 = [0, 1, 2, 3].map((k) => g1.reduce((s, p) => s + vec(p)[k], 0) / g1.length);
    }
  }

  // Ensure cluster 1 corresponds to Der p 23 dominant
  const c0DerP23Ratio = c0[2] / (c0[0] + c0[1] + 0.1);
  const c1DerP23Ratio = c1[2] / (c1[0] + c1[1] + 0.1);
  const flip = c0DerP23Ratio > c1DerP23Ratio;

  return patients.map((p, idx) => {
    const rawCluster = assignments[idx];
    const cluster = (flip ? 1 - rawCluster : rawCluster) as 0 | 1;
    const isHidden = cluster === 1;
    return {
      ...p,
      cluster,
      phenotype: isHidden ? 'Perfil Oculto (Der p 23 dominante)' : 'Perfil Clásico (Der p 1/2)',
      recommendation: isHidden
        ? 'Requiere vacuna recombinante/ARNm con epítopos Der p 23 + Der p 7 (extracto estándar insuficiente).'
        : 'Apto para inmunoterapia bivalente Der p 1 / Der p 2 + monitoreo Δ₁₅w.',
    };
  });
}

export function simulateLlpcDecay(initialPop: number, halfLifeDays: number, days: number, drugEfficacy: number): number {
  const decayRate = Math.log(2) / halfLifeDays;
  const adjustedRate = decayRate + drugEfficacy;
  return initialPop * Math.exp(-adjustedRate * days);
}
