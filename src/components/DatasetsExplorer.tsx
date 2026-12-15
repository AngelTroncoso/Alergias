import React, { useState } from 'react';
import { DATASETS_EXPLORER_CONFIG } from '../data/allergenData';
import { Database, FlaskConical, Info, Search } from 'lucide-react';

export const DatasetsExplorer: React.FC = () => {
  // Rfam Family Query (from 01_1_analisis_con_rfam.ipynb)
  const [rfamId, setRfamId] = useState(DATASETS_EXPLORER_CONFIG.defaultRfamId);
  const [rfamData, setRfamData] = useState<Record<string, unknown> | null>(null);
  const [rfamLoading, setRfamLoading] = useState(false);
  const [rfamError, setRfamError] = useState<string | null>(null);

  // PubChem PUG REST Query (from 00_Datasets.ipynb)
  const [compound, setCompound] = useState(DATASETS_EXPLORER_CONFIG.defaultPubchemCompound);
  const [pubchemData, setPubchemData] = useState<Record<string, unknown> | null>(null);
  const [pubchemLoading, setPubchemLoading] = useState(false);
  const [pubchemError, setPubchemError] = useState<string | null>(null);

  const queryRfam = async (e: React.FormEvent) => {
    e.preventDefault();
    setRfamLoading(true);
    setRfamError(null);
    try {
      const res = await fetch(`/api/rfam/${encodeURIComponent(rfamId.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error consultando Rfam');
      setRfamData(json.data?.rfam || json.data);
    } catch (err) {
      setRfamError(err instanceof Error ? err.message : 'Error de red con Rfam');
      setRfamData(null);
    } finally {
      setRfamLoading(false);
    }
  };

  const queryPubChem = async (nameOverride?: string) => {
    const target = (nameOverride ?? compound).trim();
    if (!target) return;
    setPubchemLoading(true);
    setPubchemError(null);
    try {
      const res = await fetch(`/api/pubchem/${encodeURIComponent(target)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error consultando PubChem');
      const props = json.data?.PropertyTable?.Properties?.[0] || null;
      setPubchemData(props);
    } catch (err) {
      setPubchemError(err instanceof Error ? err.message : 'Error de red con PubChem');
      setPubchemData(null);
    } finally {
      setPubchemLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PubChem PUG REST */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
            <FlaskConical className="w-4 h-4 text-teal-600" />
            Explorador Quimioinformático PubChem (PUG REST)
          </h3>
          <p className="text-xs text-slate-600 mb-3">
            Consulta propiedades moleculares en vivo desde NCBI PubChem (migrado de <code className="font-mono">00_Datasets.ipynb</code>).
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              queryPubChem();
            }}
            className="flex gap-2 mb-3"
          >
            <input
              type="text"
              value={compound}
              onChange={(e) => setCompound(e.target.value)}
              placeholder="navitoclax, aspirin, cetirizine..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="submit"
              disabled={pubchemLoading}
              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" />
              {pubchemLoading ? 'Buscando...' : 'Consultar'}
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {DATASETS_EXPLORER_CONFIG.pubchemPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCompound(preset);
                  queryPubChem(preset);
                }}
                className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 capitalize"
              >
                {preset}
              </button>
            ))}
          </div>

          {pubchemError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{pubchemError}</div>
          )}

          {pubchemData && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">CID PubChem:</span>
                <span className="font-mono font-semibold">{String(pubchemData.CID ?? '—')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fórmula Molecular:</span>
                <span className="font-mono font-semibold">{String(pubchemData.MolecularFormula ?? '—')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Peso Molecular:</span>
                <span className="font-mono">{String(pubchemData.MolecularWeight ?? '—')} g/mol</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">XLogP:</span>
                <span className="font-mono">{String(pubchemData.XLogP ?? '—')}</span>
              </div>
              <div>
                <span className="text-slate-500 block">IUPAC:</span>
                <span className="font-mono text-[11px] text-slate-800 break-all">
                  {String(pubchemData.IUPACName ?? '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">SMILES Canónico:</span>
                <span className="font-mono text-[11px] text-slate-800 break-all">
                  {String(pubchemData.CanonicalSMILES ?? '—')}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Rfam RNA Family Explorer */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
            <Database className="w-4 h-4 text-blue-600" />
            Explorador de Familias de ARN Rfam
          </h3>
          <p className="text-xs text-slate-600 mb-3">
            Consulta metadatos de familias Rfam en vivo (migrado de <code className="font-mono">01_1_analisis_con_rfam.ipynb</code>, ej. <code className="font-mono">RF00360</code>).
          </p>

          <form onSubmit={queryRfam} className="flex gap-2 mb-3">
            <input
              type="text"
              value={rfamId}
              onChange={(e) => setRfamId(e.target.value.toUpperCase())}
              placeholder="RF00360"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={rfamLoading}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" />
              {rfamLoading ? 'Consultando...' : 'Consultar'}
            </button>
          </form>

          {rfamError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{rfamError}</div>
          )}

          {rfamData && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Acceso / ID:</span>
                <span className="font-mono font-semibold">
                  {String(rfamData.acc ?? rfamId)} ({String(rfamData.id ?? '—')})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Descripción:</span>
                <span className="text-slate-900 font-medium">{String(rfamData.description ?? '—')}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Comentario científico:</span>
                <p className="text-slate-700 text-[11px] leading-relaxed max-h-36 overflow-y-auto">
                  {String(rfamData.comment ?? 'Sin comentarios adicionales.')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Migration Transparency Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-2">
          <Info className="w-4 h-4 text-slate-600" />
          Alcance de la Migración desde Google Colab / Jupyter Notebooks
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-slate-800 mb-1">Módulos migrados a esta aplicación web:</div>
            <ul className="list-disc list-inside space-y-1">
              <li>Mapeo de epítopos MHC II (API IEDB + respaldo PSSM y alelos HLA-DR LATAM)</li>
              <li>Descarga y análisis estructural PDB 3D (hidrofobicidad, carga neta, pI, GRAVY, parches y distancias Cα–Cα)</li>
              <li>Diseño de guías sgRNA CRISPR-Cas9 (PAM NGG) y cinética senolítica LLPC IgE+</li>
              <li>Predictor clínico Semana 15 (AUC 0.896), explicabilidad SHAP y clusterización CRD K-Means</li>
              <li>Consultas en vivo a RCSB PDB, IEDB, Rfam y PubChem PUG REST</li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-1">Procesos omitidos por entorno web Node.js:</div>
            <ul className="list-disc list-inside space-y-1">
              <li>Descargas masivas FTP/Parquet de ChEMBL SQLite y Open Targets EVA (~GBs)</li>
              <li>Ejecución de paquetes nativos de Colab/Linux (DSSP binario vía <code>apt-get</code>, <code>alphagenome_research</code> y <code>FlowKit</code>)</li>
              <li>Renderizado directo de los reportes PDF estáticos adjuntos en el repositorio original</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
