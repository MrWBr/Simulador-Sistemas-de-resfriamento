import React, { useState } from 'react';
import { Gauge, Info, Sliders, X, Zap } from 'lucide-react';
import { PumpData, SystemComponent, UnitSystem } from '../types';
import { formatFlow, formatHead } from '../utils/units';

interface PumpCurveModalProps {
  isOpen: boolean;
  onClose: () => void;
  pumps: SystemComponent[];
  unitSystem: UnitSystem;
  onUpdatePumpSpeed: (pumpId: string, speedPercent: number) => void;
  currentOperatingFlowLps: number;
  currentOperatingHeadM: number;
}

export const PumpCurveModal: React.FC<PumpCurveModalProps> = ({
  isOpen,
  onClose,
  pumps,
  unitSystem,
  onUpdatePumpSpeed,
  currentOperatingFlowLps,
  currentOperatingHeadM,
}) => {
  const [selectedPumpId, setSelectedPumpId] = useState<string>(pumps[0]?.id || '');

  if (!isOpen) return null;

  const currentPump = pumps.find((p) => p.id === selectedPumpId) || pumps[0];
  const pData = currentPump ? (currentPump.data as PumpData) : null;

  // Gerar pontos da curva H-Q
  const ratedHead = pData ? pData.ratedHeadM : 20;
  const ratedFlow = pData ? pData.ratedFlowLps : 6;
  const speedRatio = pData ? pData.speedPercent / 100 : 1.0;

  const shutoffHead = 1.25 * ratedHead * Math.pow(speedRatio, 2);
  const a = (0.25 * ratedHead) / Math.pow(ratedFlow, 2);

  // Dimensões do gráfico SVG
  const svgWidth = 540;
  const svgHeight = 280;
  const padding = { top: 30, right: 30, bottom: 45, left: 55 };

  const plotWidth = svgWidth - padding.left - padding.right;
  const plotHeight = svgHeight - padding.top - padding.bottom;

  const maxQ = ratedFlow * 1.8;
  const maxH = 1.35 * ratedHead;

  const scaleX = (q: number) => padding.left + (Math.max(0, q) / maxQ) * plotWidth;
  const scaleY = (h: number) => svgHeight - padding.bottom - (Math.max(0, h) / maxH) * plotHeight;

  // Gerar curva da bomba
  const curvePoints: [number, number][] = [];
  const numSteps = 40;
  for (let i = 0; i <= numSteps; i++) {
    const q = (i / numSteps) * maxQ;
    const h = Math.max(0, shutoffHead - a * Math.pow(q, 2));
    curvePoints.push([q, h]);
  }
  const pumpPath = curvePoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(pt[0])} ${scaleY(pt[1])}`)
    .join(' ');

  // Curva de referência 100% nominal (tracejada)
  const nominalShutoff = 1.25 * ratedHead;
  const nominalPath = curvePoints
    .map((pt, idx) => {
      const q = pt[0];
      const h = Math.max(0, nominalShutoff - a * Math.pow(q, 2));
      return `${idx === 0 ? 'M' : 'L'} ${scaleX(q)} ${scaleY(h)}`;
    })
    .join(' ');

  // Curva de resistência do sistema: H_sys = k * Q^2
  const kSys = currentOperatingFlowLps > 0.1 ? currentOperatingHeadM / Math.pow(currentOperatingFlowLps, 2) : 0.4;
  const sysPoints: [number, number][] = [];
  for (let i = 0; i <= numSteps; i++) {
    const q = (i / numSteps) * maxQ;
    const h = Math.min(maxH, kSys * Math.pow(q, 2));
    sysPoints.push([q, h]);
  }
  const sysPath = sysPoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(pt[0])} ${scaleY(pt[1])}`)
    .join(' ');

  // Coordenadas do ponto de operação real
  const opX = scaleX(currentOperatingFlowLps);
  const opY = scaleY(currentOperatingHeadM);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl">
        {/* Cabeçalho do Modal */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Curva de Desempenho H-Q & Curva do Sistema</h3>
              <p className="text-xs text-slate-400">Ponto de Operação Manométrico e Leis de Afinidade com Inversor (VFD)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 space-y-4">
          {/* Seletor de Bomba e Slider VFD */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-lg bg-slate-800/60 border border-slate-700">
            {pumps.length > 1 && (
              <div>
                <label className="text-xs text-slate-400 block mb-1">Selecionar Bomba:</label>
                <select
                  value={selectedPumpId}
                  onChange={(e) => setSelectedPumpId(e.target.value)}
                  className="bg-slate-900 text-slate-100 text-xs rounded px-2.5 py-1 border border-slate-700 cursor-pointer"
                >
                  {pumps.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {pData && (
              <div className="flex-1 max-w-xs">
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Velocidade do Inversor (VFD):</span>
                  <span className="font-mono font-bold text-amber-300">{pData.speedPercent}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  step="1"
                  value={pData.speedPercent}
                  onChange={(e) => onUpdatePumpSpeed(currentPump.id, parseInt(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            )}

            <div className="text-right text-xs">
              <span className="text-slate-400 block">Ponto de Operação Real:</span>
              <span className="font-mono font-bold text-emerald-400">
                {formatFlow(currentOperatingFlowLps, unitSystem)} @ {formatHead(currentOperatingHeadM, unitSystem)}
              </span>
            </div>
          </div>

          {/* Gráfico SVG H-Q */}
          <div className="bg-slate-950 rounded-lg p-2 border border-slate-800 flex justify-center">
            <svg width={svgWidth} height={svgHeight} className="overflow-visible select-none">
              {/* Linhas de Grade */}
              {[0.25, 0.5, 0.75, 1.0].map((frac) => {
                const y = scaleY(frac * maxH);
                return (
                  <line
                    key={`h-${frac}`}
                    x1={padding.left}
                    y1={y}
                    x2={svgWidth - padding.right}
                    y2={y}
                    stroke="#334155"
                    strokeDasharray="3 3"
                  />
                );
              })}
              {[0.25, 0.5, 0.75, 1.0].map((frac) => {
                const x = scaleX(frac * maxQ);
                return (
                  <line
                    key={`q-${frac}`}
                    x1={x}
                    y1={padding.top}
                    x2={x}
                    y2={svgHeight - padding.bottom}
                    stroke="#334155"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {/* Eixos */}
              <line
                x1={padding.left}
                y1={svgHeight - padding.bottom}
                x2={svgWidth - padding.right}
                y2={svgHeight - padding.bottom}
                stroke="#64748b"
                strokeWidth="2"
              />
              <line
                x1={padding.left}
                y1={padding.top}
                x2={padding.left}
                y2={svgHeight - padding.bottom}
                stroke="#64748b"
                strokeWidth="2"
              />

              {/* Títulos dos Eixos */}
              <text
                x={svgWidth / 2}
                y={svgHeight - 10}
                textAnchor="middle"
                className="text-[11px] fill-slate-400 font-sans font-medium"
              >
                Vazão Volumétrica Q (L/s)
              </text>
              <text
                x={-svgHeight / 2}
                y={18}
                transform="rotate(-90)"
                textAnchor="middle"
                className="text-[11px] fill-slate-400 font-sans font-medium"
              >
                Altura Manométrica H (mca)
              </text>

              {/* Curva 100% de Referência (Cinza Tracejado) */}
              <path d={nominalPath} fill="none" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />

              {/* Curva Ativa da Bomba */}
              <path d={pumpPath} fill="none" stroke="#f59e0b" strokeWidth="3" />

              {/* Curva da Resistência do Sistema */}
              <path d={sysPath} fill="none" stroke="#0284c7" strokeWidth="2.5" />

              {/* Ponto de Operação Interseção */}
              {currentOperatingFlowLps > 0.01 && (
                <g transform={`translate(${opX}, ${opY})`}>
                  <circle r="7" className="fill-emerald-400 animate-ping opacity-75" />
                  <circle r="5" className="fill-emerald-400 stroke-slate-900 stroke-2" />
                  <text
                    x="10"
                    y="-8"
                    className="text-[10px] font-mono font-bold fill-emerald-300"
                  >
                    Ponto de Operação
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Legenda & Leis de Afinidade */}
          <div className="flex items-center justify-between text-xs text-slate-400 px-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-amber-500 rounded" />
                <span>Curva da Bomba @ {pData?.speedPercent}%</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-blue-500 rounded" />
                <span>Curva do Sistema (ΔH = R·Q²)</span>
              </div>
            </div>
            <div className="text-[11px] text-slate-400">
              Lei de Afinidade: <span className="text-amber-300">P ∝ N³</span> (Reduzir a rotação economiza energia cúbica)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
