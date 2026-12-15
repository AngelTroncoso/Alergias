import React, { useMemo, useState } from 'react';
import { CRISPR_TARGET_LOCI } from '../data/allergenData';
import {
  CRISPR_SIMULATION_CONFIG,
  LLPC_DECAY_CONFIG,
  MRNA_LNP_CONFIG,
  PLGA_DLS_CONFIG,
} from '../data/simulationConfig';
import { designSgrnaTargets, simulateLlpcDecay } from '../utils/bioinformatics';
import { Activity, Atom, Scissors } from 'lucide-react';

export const Phase3Interventions: React.FC = () => {
  // CRISPR-Cas9 sgRNA Designer
  const [selectedLocusId, setSelectedLocusId] = useState(CRISPR_TARGET_LOCI[0].id);
  const activeLocus = useMemo(
    () => CRISPR_TARGET_LOCI.find((l) => l.id === selectedLocusId) || CRISPR_TARGET_LOCI[0],
    [selectedLocusId]
  );
  const [dnaSeq, setDnaSeq] = useState(activeLocus.sequence);

  const guides = useMemo(() => designSgrnaTargets(dnaSeq), [dnaSeq]);

  // LLPC Senolytic Decay Simulator (BCL2 inhibition / Navitoclax)
  const [initialLlpc, setInitialLlpc] = useState(LLPC_DECAY_CONFIG.defaultInitialPopulation);
  const [halfLifeDays, setHalfLifeDays] = useState(LLPC_DECAY_CONFIG.defaultHalfLifeDays);
  const [senolyticRate, setSenolyticRate] = useState(LLPC_DECAY_CONFIG.defaultSenolyticRate);

  const decaySeries = useMemo(() => {
    return LLPC_DECAY_CONFIG.simulationDays.map((d) => ({
      day: d,
      control: Math.round(simulateLlpcDecay(initialLlpc, halfLifeDays, d, 0)),
      treated: Math.round(simulateLlpcDecay(initialLlpc, halfLifeDays, d, senolyticRate)),
    }));
  }, [initialLlpc, halfLifeDays, senolyticRate]);

  // mRNA-LNP IgG4/IgE shift simulator
  const [mrnaDoseUg, setMrnaDoseUg] = useState(MRNA_LNP_CONFIG.defaultDoseUg);
  const mrnaRatio = useMemo(() => {
    const doseFactor = mrnaDoseUg / MRNA_LNP_CONFIG.referenceDoseUg;
    return MRNA_LNP_CONFIG.evaluationWeeks.map((w) => {
      const igg4 = Number(
        (MRNA_LNP_CONFIG.baselineIgg4 * Math.pow(1 + MRNA_LNP_CONFIG.igg4GrowthRate * doseFactor, w / 4)).toFixed(1)
      );
      const ige = Number(
        Math.max(
          MRNA_LNP_CONFIG.minIge,
          MRNA_LNP_CONFIG.baselineIge * Math.exp(-MRNA_LNP_CONFIG.igeDecayRate * doseFactor * w)
        ).toFixed(1)
      );
      return { week: w, igg4, ige, ratio: Number((igg4 / ige).toFixed(2)) };
    });
  }, [mrnaDoseUg]);

  // PLGA-CpG DLS size distribution
  const dlsHistogram = useMemo(() => {
    const { meanDiameterNm, stdDevNm, histogramBinsNm } = PLGA_DLS_CONFIG;
    return histogramBinsNm.map((x) => {
      const density = Math.exp(-0.5 * Math.pow((x - meanDiameterNm) / stdDevNm, 2));
      return { nm: x, pct: Number((density * 100).toFixed(1)) };
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* CRISPR-Cas9 sgRNA Designer */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Scissors className="w-5 h-5 text-violet-600" />
            Fase II: Diseño CRISPR-Cas9 (Bloqueo de Cambio de Isotipo IgE y Locus BCL2)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Escanea sitios PAM (<code className="font-mono">NGG</code>) en ambas hebras para generar guías sgRNA de 20 nt con cálculo de contenido GC y puntaje de eficiencia on-target.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Locus genómico objetivo</label>
            <select
              value={selectedLocusId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedLocusId(id);
                const found = CRISPR_TARGET_LOCI.find((l) => l.id === id);
                if (found) setDnaSeq(found.sequence);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              {CRISPR_TARGET_LOCI.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2 rounded-lg bg-violet-50/70 border border-violet-200 p-3 text-xs text-violet-900">
            <span className="font-semibold">Mecanismo terapéutico ({activeLocus.targetGene}):</span>{' '}
            {activeLocus.rationale}
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Secuencia nucleotídica (5' → 3', editable)
          </label>
          <textarea
            rows={2}
            value={dnaSeq}
            onChange={(e) => setDnaSeq(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2 font-semibold">Posición</th>
                <th className="px-3 py-2 font-semibold">Hebra</th>
                <th className="px-3 py-2 font-semibold">Secuencia sgRNA (20 nt)</th>
                <th className="px-3 py-2 font-semibold">PAM</th>
                <th className="px-3 py-2 font-semibold">% GC</th>
                <th className="px-3 py-2 font-semibold">Score On-Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {guides.slice(0, CRISPR_SIMULATION_CONFIG.maxDisplayedGuides).map((g, idx) => (
                <tr key={`${g.strand}-${g.startPos}-${idx}`}>
                  <td className="px-3 py-2 font-mono text-slate-600">{g.startPos}</td>
                  <td className="px-3 py-2 font-mono">{g.strand}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-violet-800">{g.guide20nt}</td>
                  <td className="px-3 py-2 font-mono font-bold text-slate-700">{g.pam}</td>
                  <td className="px-3 py-2 font-mono">{g.gcContent}%</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-violet-600 rounded-full"
                          style={{ width: `${g.onTargetScore}%` }}
                        />
                      </div>
                      <span className="font-mono font-semibold">{g.onTargetScore}/100</span>
                    </div>
                  </td>
                </tr>
              ))}
              {guides.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                    No se detectaron sitios PAM (NGG) en la secuencia ingresada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Senolytic LLPC Decay + mRNA-LNP & PLGA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-rose-600" />
            Eliminación Senolítica de LLPC IgE+ (Inhibición BCL2 / Navitoclax)
          </h3>
          <p className="text-xs text-slate-600 mb-4">
            Simula la cinética de decaimiento exponencial: vida media basal &gt;49 días frente a terapia senolítica combinada.
          </p>

          <div className="grid grid-cols-3 gap-3 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div>
              <label className="block text-[11px] text-slate-600">Población inicial</label>
              <input
                type="number"
                value={initialLlpc}
                onChange={(e) =>
                  setInitialLlpc(
                    Math.max(
                      LLPC_DECAY_CONFIG.minInitialPopulation,
                      Number(e.target.value) || LLPC_DECAY_CONFIG.defaultInitialPopulation
                    )
                  )
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Vida media t½ (días)</label>
              <input
                type="number"
                value={halfLifeDays}
                onChange={(e) =>
                  setHalfLifeDays(
                    Math.max(
                      LLPC_DECAY_CONFIG.minHalfLifeDays,
                      Number(e.target.value) || LLPC_DECAY_CONFIG.defaultHalfLifeDays
                    )
                  )
                }
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Eficacia senolítica ({senolyticRate})</label>
              <input
                type="range"
                min={LLPC_DECAY_CONFIG.minSenolyticRate}
                max={LLPC_DECAY_CONFIG.maxSenolyticRate}
                step={LLPC_DECAY_CONFIG.stepSenolyticRate}
                value={senolyticRate}
                onChange={(e) => setSenolyticRate(parseFloat(e.target.value))}
                className="w-full mt-2 accent-rose-600"
              />
            </div>
          </div>

          <div className="space-y-2">
            {decaySeries.map((pt) => (
              <div key={pt.day} className="text-xs">
                <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                  <span className="font-mono">Día {pt.day}</span>
                  <span className="font-mono">
                    Control: {pt.control} · +Senolítico: <strong className="text-rose-700">{pt.treated}</strong>
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-slate-400/60 absolute top-0 left-0 rounded-full"
                    style={{ width: `${(pt.control / initialLlpc) * 100}%` }}
                  />
                  <div
                    className="h-full bg-rose-600 absolute top-0 left-0 rounded-full"
                    style={{ width: `${(pt.treated / initialLlpc) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Atom className="w-4 h-4 text-emerald-600" />
                Vacuna ARNm-LNP Bivalente (Der p 1 + Der p 2)
              </h3>
              <span className="text-xs font-mono text-emerald-700">Dosis: {mrnaDoseUg} µg</span>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Desviación inmunológica Th1/Treg: incremento de IgG4 bloqueadora vs caída de IgE patogénica.
            </p>
            <input
              type="range"
              min={MRNA_LNP_CONFIG.minDoseUg}
              max={MRNA_LNP_CONFIG.maxDoseUg}
              step={MRNA_LNP_CONFIG.stepDoseUg}
              value={mrnaDoseUg}
              onChange={(e) => setMrnaDoseUg(Number(e.target.value))}
              className="w-full accent-emerald-600 mb-3"
            />
            <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
              {mrnaRatio.map((m) => (
                <div key={m.week} className="rounded border border-slate-200 p-1.5 bg-slate-50">
                  <div className="font-semibold text-slate-700">S{m.week}</div>
                  <div className="text-emerald-700 font-mono">{m.igg4}</div>
                  <div className="text-rose-600 font-mono">{m.ige}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">R:{m.ratio}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-4 text-[11px] text-slate-500 mt-2">
              <span className="text-emerald-700 font-medium">Superior: IgG4 bloqueadora</span>
              <span className="text-rose-600 font-medium">Medio: IgE patogénica</span>
              <span>Inferior: Relación IgG4/IgE</span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-semibold text-slate-900 mb-1">
              Nanopartículas Tolerogénicas PLGA + CpG (Caracterización DLS)
            </h4>
            <p className="text-[11px] text-slate-600 mb-3">
              Diámetro medio: <strong>{PLGA_DLS_CONFIG.meanDiameterNm} ± {PLGA_DLS_CONFIG.stdDevNm} nm</strong> · PDI:{' '}
              <strong>{PLGA_DLS_CONFIG.pdi}</strong> (entrega dirigida a células dendríticas pulmonares).
            </p>
            <div className="flex items-end gap-1.5 h-20 pt-2">
              {dlsHistogram.map((b) => (
                <div key={b.nm} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full bg-emerald-500/80 rounded-t" style={{ height: `${Math.max(4, b.pct * 0.56)}px` }} />
                  <span className="text-[10px] font-mono text-slate-500">{b.nm}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
