import React, { useMemo, useState } from 'react';
import {
  ALLERGEN_REFERENCES,
  LATAM_HLA_ALLELES,
  PRIORITY_PEPTIDES,
} from '../data/allergenData';
import { CRD_NEW_PATIENT_DEFAULT, SAMPLE_CRD_COHORT } from '../data/clinicalConfig';
import { MHC2_PREDICTION_CONFIG } from '../data/simulationConfig';
import {
  clusterCrdPatients,
  CrdPatient,
  localPredictMhc2Peptides,
  PeptidePredictionRow,
} from '../utils/bioinformatics';
import { Dna, Globe, Search, ShieldCheck, Users } from 'lucide-react';

export const Phase1Epitopes: React.FC = () => {
  const [selectedAllergenId, setSelectedAllergenId] = useState(ALLERGEN_REFERENCES[0].id);
  const selectedAllergen = useMemo(
    () => ALLERGEN_REFERENCES.find((a) => a.id === selectedAllergenId) || ALLERGEN_REFERENCES[0],
    [selectedAllergenId]
  );

  const { defaultPeptideLength, tregIc50ThresholdNm, tregPercentileThreshold } = MHC2_PREDICTION_CONFIG;

  const [sequence, setSequence] = useState(selectedAllergen.sequence);
  const [allele, setAllele] = useState(LATAM_HLA_ALLELES[0].allele);
  const [loadingIedb, setLoadingIedb] = useState(false);
  const [iedbMessage, setIedbMessage] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PeptidePredictionRow[]>(() =>
    localPredictMhc2Peptides(selectedAllergen.sequence, LATAM_HLA_ALLELES[0].allele, defaultPeptideLength)
  );

  // CRD Clustering state (from 7_Posibles_Soluciones.ipynb)
  const [cohort, setCohort] = useState<CrdPatient[]>(SAMPLE_CRD_COHORT);
  const [newPac, setNewPac] = useState<CrdPatient>(CRD_NEW_PATIENT_DEFAULT);

  const clusteredCohort = useMemo(() => clusterCrdPatients(cohort), [cohort]);

  const handleAllergenChange = (id: string) => {
    setSelectedAllergenId(id);
    const found = ALLERGEN_REFERENCES.find((a) => a.id === id);
    if (found) {
      setSequence(found.sequence);
      setPredictions(localPredictMhc2Peptides(found.sequence, allele, defaultPeptideLength));
      setIedbMessage(null);
    }
  };

  const handlePredict = async (tryLiveIedb: boolean) => {
    setIedbMessage(null);
    if (!tryLiveIedb) {
      setPredictions(localPredictMhc2Peptides(sequence, allele, defaultPeptideLength));
      return;
    }

    setLoadingIedb(true);
    try {
      const res = await fetch('/api/iedb/mhcii', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence, allele, length: String(defaultPeptideLength) }),
      });
      const json = await res.json();
      if (!res.ok || !Array.isArray(json.rows)) {
        throw new Error(json.error || 'Respuesta inválida de IEDB');
      }

      const mapped: PeptidePredictionRow[] = json.rows
        .map((row: Record<string, string>) => {
          const ic50 = parseFloat(row.ic50 || row.smm_ic50 || row.ann_ic50 || row.score || '50');
          const rank = parseFloat(row.percentile_rank || row.rank || '25');
          return {
            start: parseInt(row.start || '1', 10),
            end: parseInt(row.end || String(defaultPeptideLength), 10),
            peptide: row.peptide || '',
            allele: row.allele || allele,
            ic50Estimate: Number.isNaN(ic50) ? 50 : ic50,
            percentileRank: Number.isNaN(rank) ? 25 : rank,
            tregCandidate:
              (!Number.isNaN(rank) && rank <= tregPercentileThreshold) ||
              (!Number.isNaN(ic50) && ic50 < tregIc50ThresholdNm),
            source: 'iedb-live' as const,
          };
        })
        .filter((r: PeptidePredictionRow) => r.peptide)
        .sort((a: PeptidePredictionRow, b: PeptidePredictionRow) => a.percentileRank - b.percentileRank);

      setPredictions(mapped);
      setIedbMessage(`Consulta en vivo completada vía IEDB Analysis Resource (${mapped.length} péptidos evaluados).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de red';
      setPredictions(localPredictMhc2Peptides(sequence, allele, defaultPeptideLength));
      setIedbMessage(`IEDB API no respondió (${msg}). Se aplicó el modelo PSSM local de respaldo.`);
    } finally {
      setLoadingIedb(false);
    }
  };

  const addCrdPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPac.id.trim()) return;
    setCohort((prev) => [...prev, { ...newPac }]);
    setNewPac({
      id: `PAC-00${cohort.length + 2}`,
      derP1: 1.0,
      derP2: 0.8,
      derP23: 11.5,
      derP7: 2.2,
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Dna className="w-5 h-5 text-teal-600" />
              Fase I: Mapeo de Epítopos de Células T y Afinidad MHC II (LATAM)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Identificación de péptidos de 15 aminoácidos para inducción de Treg FoxP3+ sobre alelos HLA-DR prevalentes en América Latina.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handlePredict(false)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              Calcular PSSM Local
            </button>
            <button
              type="button"
              disabled={loadingIedb}
              onClick={() => handlePredict(true)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" />
              {loadingIedb ? 'Consultando IEDB...' : 'Consultar API IEDB en vivo'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alérgeno de referencia</label>
            <select
              value={selectedAllergenId}
              onChange={(e) => handleAllergenChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {ALLERGEN_REFERENCES.filter((a) => a.id !== 'g_protein_1gp2').map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {a.species} (PDB {a.pdbId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alelo MHC II (Cohorte LATAM)</label>
            <select
              value={allele}
              onChange={(e) => {
                setAllele(e.target.value);
                setPredictions(localPredictMhc2Peptides(sequence, e.target.value, defaultPeptideLength));
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {LATAM_HLA_ALLELES.map((h) => (
                <option key={h.allele} value={h.allele}>
                  {h.allele} ({h.frequencyLatam})
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Contexto epidemiológico:</span>{' '}
            {selectedAllergen.latamPrevalence}
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Secuencia proteica (1 letra, editable para análisis personalizado)
          </label>
          <textarea
            rows={2}
            value={sequence}
            onChange={(e) => setSequence(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        {iedbMessage && (
          <div className="mb-4 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-800">
            {iedbMessage}
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Posición</th>
                <th className="px-3 py-2.5 font-semibold">Péptido (15-mer)</th>
                <th className="px-3 py-2.5 font-semibold">Alelo</th>
                <th className="px-3 py-2.5 font-semibold">IC50 est. (nM)</th>
                <th className="px-3 py-2.5 font-semibold">Rango Percentil</th>
                <th className="px-3 py-2.5 font-semibold">Candidato Treg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {predictions.slice(0, 12).map((row, idx) => (
                <tr key={`${row.start}-${row.peptide}-${idx}`} className={row.tregCandidate ? 'bg-teal-50/40' : ''}>
                  <td className="px-3 py-2 font-mono text-slate-600">
                    {row.start}–{row.end}
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">{row.peptide}</td>
                  <td className="px-3 py-2 text-slate-600">{row.allele}</td>
                  <td className="px-3 py-2 font-mono">{row.ic50Estimate}</td>
                  <td className="px-3 py-2 font-mono">{row.percentileRank}%</td>
                  <td className="px-3 py-2">
                    {row.tregCandidate ? (
                      <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" /> Alta afinidad (&lt;{tregIc50ThresholdNm} nM)
                      </span>
                    ) : (
                      <span className="text-slate-400">Baja prioridad</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Priority Peptides & LATAM HLA Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            Péptidos Tolerogénicos Prioritarios (Der p 23 / Der p 2)
          </h3>
          <div className="space-y-3">
            {PRIORITY_PEPTIDES.map((p) => (
              <div key={p.peptide} className="rounded-lg border border-slate-200 p-3 bg-slate-50/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-teal-800">{p.peptide}</span>
                  <span className="text-[11px] font-medium text-slate-600">{p.allergen} · {p.conservationLatam}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{p.mechanism}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-mono text-slate-700">
                  <span>DRB1*01:01 = {p.ic50Drb1_0101} nM</span>
                  <span>DRB1*04:01 = {p.ic50Drb1_0401} nM</span>
                  <span>DRB1*04:07 = {p.ic50Drb1_0407} nM</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-600" />
            Cobertura Genómica HLA-DR en Latinoamérica
          </h3>
          <div className="space-y-2.5">
            {LATAM_HLA_ALLELES.map((h) => (
              <div key={h.allele} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-900">{h.allele}</span>
                  <span className="font-medium text-blue-700">{h.frequencyLatam}</span>
                </div>
                <div className="text-[11px] text-slate-500">{h.populations}</div>
                <div className="text-xs text-slate-600 mt-0.5">{h.notes}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CRD K-means Clustering */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
          <Users className="w-4 h-4 text-indigo-600" />
          Diagnóstico Basado en Componentes (CRD) — Clusterización K-Means (k=2)
        </h3>
        <p className="text-xs text-slate-600 mb-4">
          Replica la estrategia del cuaderno <code>7_Posibles_Soluciones.ipynb</code> para detectar fenotipos «Ocultos» dominados por Der p 23 / Der p 7 que fallan con extractos comerciales estándar.
        </p>

        <form onSubmit={addCrdPatient} className="grid grid-cols-2 sm:grid-cols-6 gap-2 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
          <div>
            <label className="block text-[11px] text-slate-600">ID Paciente</label>
            <input
              type="text"
              value={newPac.id}
              onChange={(e) => setNewPac({ ...newPac, id: e.target.value })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600">Der p 1 (kUA/L)</label>
            <input
              type="number"
              step="0.1"
              value={newPac.derP1}
              onChange={(e) => setNewPac({ ...newPac, derP1: parseFloat(e.target.value) || 0 })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600">Der p 2 (kUA/L)</label>
            <input
              type="number"
              step="0.1"
              value={newPac.derP2}
              onChange={(e) => setNewPac({ ...newPac, derP2: parseFloat(e.target.value) || 0 })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600">Der p 23 (kUA/L)</label>
            <input
              type="number"
              step="0.1"
              value={newPac.derP23}
              onChange={(e) => setNewPac({ ...newPac, derP23: parseFloat(e.target.value) || 0 })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600">Der p 7 (kUA/L)</label>
            <input
              type="number"
              step="0.1"
              value={newPac.derP7}
              onChange={(e) => setNewPac({ ...newPac, derP7: parseFloat(e.target.value) || 0 })}
              className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-1.5 px-3 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              Agregar y Clasificar
            </button>
          </div>
        </form>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2 font-semibold">Paciente</th>
                <th className="px-3 py-2 font-semibold">Der p 1</th>
                <th className="px-3 py-2 font-semibold">Der p 2</th>
                <th className="px-3 py-2 font-semibold">Der p 23</th>
                <th className="px-3 py-2 font-semibold">Der p 7</th>
                <th className="px-3 py-2 font-semibold">Fenotipo K-Means</th>
                <th className="px-3 py-2 font-semibold">Conducta terapéutica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clusteredCohort.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2 font-medium text-slate-900">{p.id}</td>
                  <td className="px-3 py-2 font-mono">{p.derP1}</td>
                  <td className="px-3 py-2 font-mono">{p.derP2}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-amber-700">{p.derP23}</td>
                  <td className="px-3 py-2 font-mono">{p.derP7}</td>
                  <td className="px-3 py-2 font-medium">
                    <span className={p.cluster === 1 ? 'text-amber-700' : 'text-teal-700'}>
                      {p.phenotype}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{p.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
