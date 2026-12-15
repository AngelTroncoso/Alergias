import React, { useEffect, useRef, useState } from 'react';
import { STRUCTURAL_ANALYSIS_CONFIG } from '../data/simulationConfig';
import { PdbResidueSummary, SurfacePatch } from '../utils/bioinformatics';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface ProteinViewer3DProps {
  pdbId: string;
  residues: PdbResidueSummary[];
  patches: SurfacePatch[];
  selectedPatchId: number | null;
  highlightPair?: { resA: string | null; resB: string | null };
}

const { viewer3D, catalyticHighlight } = STRUCTURAL_ANALYSIS_CONFIG;

export const ProteinViewer3D: React.FC<ProteinViewer3DProps> = ({
  pdbId,
  residues,
  patches,
  selectedPatchId,
  highlightPair,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotX, setRotX] = useState(viewer3D.initialRotX);
  const [rotY, setRotY] = useState(viewer3D.initialRotY);
  const [zoom, setZoom] = useState(viewer3D.initialZoom);
  const [colorMode, setColorMode] = useState<'chain' | 'exposure'>(viewer3D.defaultColorMode);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    if (residues.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Cargando coordenadas 3D...', width / 2, height / 2);
      return;
    }

    // Center coordinates
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const r of residues) {
      cx += r.ca.x;
      cy += r.ca.y;
      cz += r.ca.z;
    }
    cx /= residues.length;
    cy /= residues.length;
    cz /= residues.length;

    let maxRadius = 1;
    for (const r of residues) {
      const dist = Math.hypot(r.ca.x - cx, r.ca.y - cy, r.ca.z - cz);
      if (dist > maxRadius) maxRadius = dist;
    }

    const scale = (Math.min(width, height) * 0.39 * zoom) / maxRadius;
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const selectedPatchKeys = new Set(
      (patches.find((p) => p.id === selectedPatchId)?.residues || []).map((r) => r.key)
    );

    const chainIndex = new Map<string, number>();
    let nextChainIdx = 0;

    const projected = residues.map((r) => {
      if (!chainIndex.has(r.chainID)) chainIndex.set(r.chainID, nextChainIdx++);
      const x0 = r.ca.x - cx;
      const y0 = r.ca.y - cy;
      const z0 = r.ca.z - cz;

      const x1 = x0 * cosY - z0 * sinY;
      const z1 = x0 * sinY + z0 * cosY;
      const y2 = y0 * cosX - z1 * sinX;
      const z2 = y0 * cosX + z1 * sinX;

      const perspective = 1 / (1 - (z2 / (maxRadius * 4.5)));
      return {
        r,
        sx: width / 2 + x1 * scale * perspective,
        sy: height / 2 + y2 * scale * perspective,
        z: z2,
        chainIdx: chainIndex.get(r.chainID) || 0,
      };
    });

    // Draw CA backbone bonds in chain order
    ctx.lineWidth = 1.6;
    for (let i = 1; i < projected.length; i++) {
      const prev = projected[i - 1];
      const curr = projected[i];
      if (prev.r.chainID !== curr.r.chainID) continue;
      if (Math.abs(curr.r.resSeq - prev.r.resSeq) > 2) continue;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(prev.sx, prev.sy);
      ctx.lineTo(curr.sx, curr.sy);
      ctx.stroke();
    }

    // Draw highlight line if two residues are selected for Euclidean distance
    if (highlightPair?.resA && highlightPair?.resB) {
      const pA = projected.find((p) => p.r.key === highlightPair.resA);
      const pB = projected.find((p) => p.r.key === highlightPair.resB);
      if (pA && pB) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pA.sx, pA.sy);
        ctx.lineTo(pB.sx, pB.sy);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Sort back-to-front by z depth
    const sorted = [...projected].sort((a, b) => a.z - b.z);
    for (const pt of sorted) {
      const isPatch = selectedPatchKeys.has(pt.r.key);
      const isPairEnd = pt.r.key === highlightPair?.resA || pt.r.key === highlightPair?.resB;
      const isCatalytic =
        pdbId === catalyticHighlight.pdbId &&
        pt.r.chainID === catalyticHighlight.chainID &&
        catalyticHighlight.resSeqList.includes(pt.r.resSeq);

      let color = viewer3D.chainColors[pt.chainIdx % viewer3D.chainColors.length];
      if (colorMode === 'exposure') {
        color = pt.r.exposed ? '#38bdf8' : '#475569';
      }
      let radius = 3.2;
      if (isPatch) {
        color = '#f59e0b';
        radius = 5.2;
      }
      if (isCatalytic) {
        color = '#ef4444';
        radius = 6.2;
      }
      if (isPairEnd) {
        color = '#f43f5e';
        radius = 6.6;
      }

      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      if (isPatch || isCatalytic || isPairEnd) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      if (isCatalytic || isPairEnd) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText(`${pt.r.resName}${pt.r.resSeq}`, pt.sx + 8, pt.sy - 6);
      }
    }
  }, [residues, patches, selectedPatchId, rotX, rotY, zoom, colorMode, pdbId, highlightPair]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-900 overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-800/80 border-b border-slate-700 text-xs text-slate-200">
        <div className="flex items-center gap-3">
          <span className="font-mono font-semibold text-sky-300">PDB: {pdbId}</span>
          <span className="text-slate-400">Arrastra para rotar · Trazado Cα 3D</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setColorMode(colorMode === 'exposure' ? 'chain' : 'exposure')}
            className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 transition-colors"
          >
            Color: {colorMode === 'exposure' ? 'Superficie (SASA)' : 'Cadenas'}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(viewer3D.maxZoom, Number((z + 0.2).toFixed(2))))}
            className="p-1.5 rounded bg-slate-700 hover:bg-slate-600"
            title="Acercar"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(viewer3D.minZoom, Number((z - 0.2).toFixed(2))))}
            className="p-1.5 rounded bg-slate-700 hover:bg-slate-600"
            title="Alejar"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRotX(viewer3D.initialRotX);
              setRotY(viewer3D.initialRotY);
              setZoom(viewer3D.initialZoom);
            }}
            className="p-1.5 rounded bg-slate-700 hover:bg-slate-600"
            title="Restablecer vista"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className="w-full h-[320px] cursor-grab active:cursor-grabbing block"
        onMouseDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
        }}
        onMouseMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          setRotY((r) => r + dx * 0.01);
          setRotX((r) => r + dy * 0.01);
        }}
        onMouseUp={() => {
          dragRef.current.active = false;
        }}
        onMouseLeave={() => {
          dragRef.current.active = false;
        }}
      />
      <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap gap-4 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Residuos expuestos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Parche de superficie seleccionado
        </span>
        {pdbId === catalyticHighlight.pdbId && (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> {catalyticHighlight.legendLabel}
          </span>
        )}
      </div>
    </div>
  );
};
