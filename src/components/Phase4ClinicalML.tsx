import React, { useMemo, useState } from 'react';
import { CLINICAL_BIOMARKERS, PRESET_PATIENTS, WEEK15_ML_MODEL_CONFIG } from '../data/clinicalConfig';
import { predictAitEfficacy } from '../utils/bioinformatics';
import { BarChart3, CheckCircle2, ClipboardList, XCircle } from 'lucide-react';

export const Phase4ClinicalML: React.FC = () => {
  const { coefficients, metrics, responderProbabilityThreshold, sliderDefaults, sliderRanges } =
    WEEK15_ML_MODEL_CONFIG;

  const [v1Csms, setV1Csms] = useState(sliderDefaults.v1Csms);
  const [deltaDerF1Sige, setDeltaDerF1Sige] = useState(sliderDefaults.deltaDerF1Sige);
  const [deltaDerP23Sigg4, setDeltaDerP23Sigg4] = useState(sliderDefaults.deltaDerP23Sigg4);

  const prediction = useMemo(
    () => predictAitEfficacy(v1Csms, deltaDerF1Sige, deltaDerP23Sigg4),
    [v1Csms, deltaDerF1Sige, deltaDerP23Sigg4]
  );

  const absIntercept = Math.abs(coefficients.intercept);

  const maxAbsShap = useMemo(() => {
    const vals = prediction.shapContributions.map((c) => Math.abs(c.logOddsContribution));
    return Math.max(1, ...vals, absIntercept);
  }, [prediction, absIntercept]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              Fase IV: Predictor Clínico ML de Eficacia en Semana 15 (AUC = {metrics.aucRoc}) y Explicabilidad SHAP
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Implementa el modelo validado del pipeline:{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                y = {coefficients.intercept} + {coefficients.v1Csms}·(V1 CSMS) + {coefficients.deltaDerF1Sige}·(Δ₁₅w Der f 1 sIgE) +{' '}
                {coefficients.deltaDerP23Sigg4}·(Δ₁₅w Der p 23 sIgG4)
              </code>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_PATIENTS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setV1Csms(p.csms);
                  setDeltaDerF1Sige(p.deltaSige);
                  setDeltaDerP23Sigg4(p.deltaSigg4);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
              >
                {p.name.split('(')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-5 space-y-4 bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Puntuación Clínica Basal (V1 CSMS)</span>
                <span className="font-mono text-indigo-700">{v1Csms.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={sliderRanges.v1Csms.min}
                max={sliderRanges.v1Csms.max}
                step={sliderRanges.v1Csms.step}
                value={v1Csms}
                onChange={(e) => setV1Csms(parseFloat(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>{sliderRanges.v1Csms.min.toFixed(1)} (Leve)</span>
                <span>{sliderRanges.v1Csms.max.toFixed(1)} (Severo)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Δ₁₅w Der f 1 sIgE (kUA/L)</span>
                <span className="font-mono text-indigo-700">{deltaDerF1Sige.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={sliderRanges.deltaDerF1Sige.min}
                max={sliderRanges.deltaDerF1Sige.max}
                step={sliderRanges.deltaDerF1Sige.step}
                value={deltaDerF1Sige}
                onChange={(e) => setDeltaDerF1Sige(parseFloat(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>{sliderRanges.deltaDerF1Sige.min} kUA/L</span>
                <span>+{sliderRanges.deltaDerF1Sige.max} kUA/L</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                <span>Δ₁₅w Der p 23 sIgG4 (µg/L)</span>
                <span className="font-mono text-indigo-700">{deltaDerP23Sigg4.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={sliderRanges.deltaDerP23Sigg4.min}
                max={sliderRanges.deltaDerP23Sigg4.max}
                step={sliderRanges.deltaDerP23Sigg4.step}
                value={deltaDerP23Sigg4}
                onChange={(e) => setDeltaDerP23Sigg4(parseFloat(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>{sliderRanges.deltaDerP23Sigg4.min} µg/L</span>
                <span>{sliderRanges.deltaDerP23Sigg4.max} µg/L</span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Sensibilidad del modelo</div>
                <div className="font-mono font-semibold text-slate-900">{metrics.sensitivityPct}%</div>
              </div>
              <div>
                <div className="text-slate-500">Especificidad del modelo</div>
                <div className="font-mono font-semibold text-slate-900">{metrics.specificityPct}%</div>
              </div>
            </div>
          </div>

          {/* Prediction & SHAP Waterfall */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                prediction.isResponder
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {prediction.isResponder ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-7 h-7 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-600">
                    Clasificación Clínica (Umbral {Math.round(responderProbabilityThreshold * 100)}%)
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {prediction.isResponder
                      ? 'Paciente Respondedor — Continuar Protocolo Curativo'
                      : 'No Respondedor Probable — Reevaluar Dosis / Extracto Der p 23'}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Logit(y) = <span className="font-mono font-semibold">{prediction.logitY}</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-600">Probabilidad de Tolerancia</div>
                <div
                  className={`text-3xl font-mono font-bold ${
                    prediction.isResponder ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {(prediction.probability * 100).toFixed(2)}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Explicabilidad SHAP (Contribución Aditiva en Log-Odds)
              </h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs">
                  <div className="w-56 text-slate-600">Intercepto basal (β₀)</div>
                  <div className="flex-1 h-4 bg-slate-100 rounded relative overflow-hidden">
                    <div
                      className="h-full bg-slate-500 rounded"
                      style={{ width: `${(absIntercept / maxAbsShap) * 100}%` }}
                    />
                  </div>
                  <div className="w-20 text-right font-mono text-slate-700">{coefficients.intercept}</div>
                </div>
                {prediction.shapContributions.map((c) => {
                  const positive = c.logOddsContribution >= 0;
                  const widthPct = Math.min(100, (Math.abs(c.logOddsContribution) / maxAbsShap) * 100);
                  return (
                    <div key={c.feature} className="flex items-center gap-3 text-xs">
                      <div className="w-56">
                        <div className="font-medium text-slate-800">{c.label}</div>
                        <div className="text-[11px] font-mono text-slate-500">Valor: {c.value}</div>
                      </div>
                      <div className="flex-1 h-4 bg-slate-100 rounded relative overflow-hidden">
                        <div
                          className={`h-full rounded ${positive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                          style={{ width: `${Math.max(2, widthPct)}%` }}
                        />
                      </div>
                      <div
                        className={`w-20 text-right font-mono font-semibold ${
                          positive ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {positive ? '+' : ''}
                        {c.logOddsContribution.toFixed(3)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Phase III Clinical Trial Protocol & Biomarkers */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
          <ClipboardList className="w-4 h-4 text-teal-600" />
          Fase III: Protocolo de Ensayo Clínico Virtual (Guías EAACI & GRADE)
        </h3>
        <p className="text-xs text-slate-600 mb-4">
          Seguimiento longitudinal desde el tamizaje inicial (V0) hasta la erradicación de memoria alérgica LLPC IgE+ (M60).
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {CLINICAL_BIOMARKERS.map((b) => (
            <div key={b.name} className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/70">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-slate-900">{b.name}</span>
                <span className="font-mono font-semibold text-teal-700">{b.phaseCode}</span>
              </div>
              <div className="text-[11px] text-slate-500 mb-1.5">{b.phase}</div>
              <p className="text-xs text-slate-700">{b.clinicalMeaning}</p>
              <div className="mt-2 pt-2 border-t border-slate-200 text-xs flex justify-between">
                <span className="text-slate-500">Umbral clínico</span>
                <span className="font-mono font-semibold text-slate-900">{b.threshold}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
