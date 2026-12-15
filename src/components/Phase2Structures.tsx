import React, { useEffect, useMemo, useState } from 'react';
import { ALLERGEN_REFERENCES } from '../data/allergenData';
import { STRUCTURAL_ANALYSIS_CONFIG } from '../data/simulationConfig';
import { analyzePdbText, euclideanDistance, PdbAnalysisResult } from '../utils/bioinformatics';
import { ProteinViewer3D } from './ProteinViewer3D';
import { Box, Layers, Ruler, Search } from 'lucide-react';

export const Phase2Structures: React.FC = () => {
  const { defaultPdbId, catalyticHighlight, fceriCrosslinkingThresholdA, minResiduesPerPatch } =
    STRUCTURAL_ANALYSIS_CONFIG;

  const [pdbInput, setPdbInput] = useState(defaultPdbId);
  const [activePdbId, setActivePdbId] = useState(defaultPdbId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PdbAnalysisResult | null>(null);
  const [selectedPatchId, setSelectedPatchId] = useState<number | null>(null);
  const [resAKey, setResAKey] = useState<string>('');
  const [resBKey, setResBKey] = useState<string>('');

  const loadPdb = async (id: string) => {
    const clean = id.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(clean)) {
      setError('El ID PDB debe tener exactamente 4 caracteres (ej. 5DM2, 1DF1, 1POA, 1K6U, 1GP2).');
      return;
    }
    setLoading(true);
    setError(null);
    setActivePdbId(clean);
    try {
      const res = await fetch(`/api/pdb/${clean}`);
      const json = await res.json();
      if (!res.ok || !json.content) {
        throw new Error(json.error || `Error descargando ${clean}`);
      }
      const parsed = analyzePdbText(clean, json.content);
      setAnalysis(parsed);
      setSelectedPatchId(parsed.patches[0]?.id ?? null);

      // Par de distancia euclidiana por defecto (ej. Cys132 y His170 para 5DM2)
      if (clean === catalyticHighlight.pdbId && catalyticHighlight.resSeqList.length >= 2) {
        const resA = parsed.residues.find(
          (r) => r.chainID === catalyticHighlight.chainID && r.resSeq === catalyticHighlight.resSeqList[0]
        );
        const resB = parsed.residues.find(
          (r) => r.chainID === catalyticHighlight.chainID && r.resSeq === catalyticHighlight.resSeqList[1]
        );
        setResAKey(resA?.key || parsed.residues[0]?.key || '');
        setResBKey(resB?.key || parsed.residues[Math.min(20, parsed.residues.length - 1)]?.key || '');
      } else if (parsed.patches[0]?.residues.length >= 2) {
        const pRes = parsed.patches[0].residues;
        setResAKey(pRes[0].key);
        setResBKey(pRes[pRes.length - 1].key);
      } else {
        setResAKey(parsed.residues[0]?.key || '');
        setResBKey(parsed.residues[Math.min(10, parsed.residues.length - 1)]?.key || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error analizando estructura PDB');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPdb(defaultPdbId);
  }, [defaultPdbId]);

  const pairwiseDistance = useMemo(() => {
    if (!analysis || !resAKey || !resBKey) return null;
    const rA = analysis.residues.find((r) => r.key === resAKey);
    const rB = analysis.residues.find((r) => r.key === resBKey);
    if (!rA || !rB) return null;
    return Number(euclideanDistance(rA.ca, rB.ca).toFixed(2));
  }, [analysis, resAKey, resBKey]);

  const topAminoAcids = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(analysis.aminoAcidCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [analysis]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Box className="w-5 h-5 text-sky-600" />
              Análisis Estructural 3D, Parches de Superficie y Propiedades PDB
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Descarga estructuras reales desde RCSB PDB y calcula hidrofobicidad, carga neta a pH 7.4, pI teórico, GRAVY, parches expuestos y distancias euclidianas (Cα–Cα).
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPdb(pdbInput);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={4}
              value={pdbInput}
              onChange={(e) => setPdbInput(e.target.value.toUpperCase())}
              placeholder={defaultPdbId}
              className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? 'Cargando...' : 'Cargar PDB'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {ALLERGEN_REFERENCES.map((item) => (
            <button
              key={item.pdbId}
              type="button"
              onClick={() => {
                setPdbInput(item.pdbId);
                loadPdb(item.pdbId);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                activePdbId === item.pdbId
                  ? 'bg-sky-50 border-sky-500 text-sky-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="font-mono font-semibold">{item.pdbId}</span> · {item.name}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {analysis && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <ProteinViewer3D
                pdbId={analysis.pdbId}
                residues={analysis.residues}
                patches={analysis.patches}
                selectedPatchId={selectedPatchId}
                highlightPair={{ resA: resAKey, resB: resBKey }}
              />

              {/* Euclidean distance calculator (Cross-linking FcεRI check from 02_Preguntas & 01_Análisis) */}
              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
                <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 mb-2">
                  <Ruler className="w-4 h-4 text-rose-600" />
                  Distancia Euclidiana Cα–Cα y Verificación de Entrecruzamiento IgE (FcεRI)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Residuo A</label>
                    <select
                      value={resAKey}
                      onChange={(e) => setResAKey(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono bg-white"
                    >
                      {analysis.residues.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.chainID}:{r.resName}{r.resSeq}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Residuo B</label>
                    <select
                      value={resBKey}
                      onChange={(e) => setResBKey(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono bg-white"
                    >
                      {analysis.residues.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.chainID}:{r.resName}{r.resSeq}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200 px-3 py-1.5">
                    <div className="text-[11px] text-slate-500">Distancia Euclidiana</div>
                    <div className="text-base font-mono font-bold text-rose-600">
                      {pairwiseDistance !== null ? `${pairwiseDistance} Å` : '—'}
                    </div>
                  </div>
                </div>
                {pairwiseDistance !== null && (
                  <p className="text-[11px] text-slate-600 mt-2">
                    {pairwiseDistance >= fceriCrosslinkingThresholdA
                      ? `Geometría compatible con entrecruzamiento bivalente de dos moléculas IgE en FcεRI (≥ ${fceriCrosslinkingThresholdA} Å).`
                      : `Distancia inferior al umbral óptimo de entrecruzamiento bivalente IgE-FcεRI (~${fceriCrosslinkingThresholdA}–50 Å); útil para evaluar sitios crípticos o catalíticos.`}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              {/* Physicochemical metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Residuos / Átomos</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono">
                    {analysis.totalResidues} <span className="text-xs text-slate-500">/ {analysis.totalAtoms}</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="text-[11px] text-slate-500">% Hidrofóbicos</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono">{analysis.hydrophobicPct}%</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Punto Isoeléctrico (pI)</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono">{analysis.theoreticalPI}</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Carga Neta (pH 7.4)</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono">
                    {analysis.totalNetCharge > 0 ? `+${analysis.totalNetCharge}` : analysis.totalNetCharge}{' '}
                    <span className="text-xs text-slate-500">({analysis.avgNetCharge}/res)</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 bg-slate-50 col-span-2 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-slate-500">Índice GRAVY (Hidropatía Global)</div>
                    <div className="text-base font-semibold text-slate-900 font-mono">{analysis.gravy}</div>
                  </div>
                  <span className="text-xs text-slate-600">
                    {analysis.gravy < 0 ? 'Superficie hidrofílica soluble' : 'Dominio hidrofóbico'}
                  </span>
                </div>
              </div>

              {/* Top Amino Acids bar distribution */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-semibold text-slate-800 mb-2.5">
                  Composición de Aminoácidos (Top 10)
                </h4>
                <div className="space-y-1.5">
                  {topAminoAcids.map(([aa, count]) => {
                    const pct = (count / analysis.totalResidues) * 100;
                    return (
                      <div key={aa} className="flex items-center gap-2 text-xs">
                        <span className="w-9 font-mono text-slate-700">{aa}</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.min(100, pct * 4)}%` }} />
                        </div>
                        <span className="w-12 text-right font-mono text-slate-600">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Surface Patches Table */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-600" />
                  Parches de Superficie Expuestos (Candidatos a Epítopo)
                </h4>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {analysis.patches.map((patch) => (
                    <button
                      key={patch.id}
                      type="button"
                      onClick={() => setSelectedPatchId(patch.id)}
                      className={`w-full text-left py-2 px-2.5 rounded transition-colors text-xs ${
                        selectedPatchId === patch.id ? 'bg-amber-50 text-amber-950' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>
                          Parche #{patch.id} (Cad. {patch.chainID} · {patch.residues.length} res)
                        </span>
                        <span className="font-mono text-[11px]">GRAVY {patch.gravy}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex gap-3">
                        <span>Carga: {patch.netCharge > 0 ? `+${patch.netCharge}` : patch.netCharge}</span>
                        <span>Hidrofóbicos: {patch.hydrophobicPct}%</span>
                        <span>Diámetro: {patch.maxIntraDistanceA} Å</span>
                      </div>
                    </button>
                  ))}
                  {analysis.patches.length === 0 && (
                    <p className="text-xs text-slate-500 py-2">
                      No se detectaron parches expuestos de ≥{minResiduesPerPatch} residuos.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
