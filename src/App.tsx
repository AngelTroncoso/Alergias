import React, { useState } from 'react';
import { Phase1Epitopes } from './components/Phase1Epitopes';
import { Phase2Structures } from './components/Phase2Structures';
import { Phase3Interventions } from './components/Phase3Interventions';
import { Phase4ClinicalML } from './components/Phase4ClinicalML';
import { DatasetsExplorer } from './components/DatasetsExplorer';
import { BarChart3, Box, Database, Dna, Scissors } from 'lucide-react';

type TabId = 'epitopes' | 'structures' | 'interventions' | 'clinical' | 'datasets';

const TABS: Array<{ id: TabId; label: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'epitopes', label: 'Fase I · Epítopos & CRD', subtitle: 'IEDB / HLA LATAM', icon: Dna },
  { id: 'structures', label: 'Estructuras PDB 3D', subtitle: 'SASA · pI · GRAVY', icon: Box },
  { id: 'interventions', label: 'Fase II · CRISPR & LNP', subtitle: 'sgRNA · LLPC · ARNm', icon: Scissors },
  { id: 'clinical', label: 'Fase III/IV · Predictor ML', subtitle: 'AUC 0.896 · SHAP', icon: BarChart3 },
  { id: 'datasets', label: 'Datasets & APIs', subtitle: 'PubChem · Rfam', icon: Database },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('epitopes');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold text-sm">
                AC
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">AllerCure-LATAM</h1>
                <p className="text-xs text-slate-500">
                  Pipeline traslacional para inmunoterapia curativa de ácaros (<em>Dermatophagoides</em>) en Latinoamérica
                </p>
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono">
            Der p 1 · Der p 2 · Der p 23 · Der p 7
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-left border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-teal-600 text-teal-800 bg-teal-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-teal-600' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs font-semibold">{tab.label}</div>
                  <div className="text-[10px] text-slate-500">{tab.subtitle}</div>
                </div>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'epitopes' && <Phase1Epitopes />}
        {activeTab === 'structures' && <Phase2Structures />}
        {activeTab === 'interventions' && <Phase3Interventions />}
        {activeTab === 'clinical' && <Phase4ClinicalML />}
        {activeTab === 'datasets' && <DatasetsExplorer />}
      </main>
    </div>
  );
}

export default App;
