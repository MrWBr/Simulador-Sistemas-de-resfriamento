import React from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Flame,
  Gauge,
  HelpCircle,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Thermometer,
  Trash2,
  Waves,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { UnitSystem } from '../types';

interface ToolbarProps {
  isRunning: boolean;
  onToggleRunning: () => void;
  unitSystem: UnitSystem;
  onToggleUnits: () => void;
  onLoadTemplate: (templateKey: string) => void;
  onClear: () => void;
  onResetZoom: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  showFlowAnimation: boolean;
  onToggleFlowAnimation: () => void;
  onOpenHelp: () => void;
  onOpenPumpCurve: () => void;
  onOpenValidation?: () => void;
  activeAlarmsCount: number;
  selectedTemplate: string;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  isRunning,
  onToggleRunning,
  unitSystem,
  onToggleUnits,
  onLoadTemplate,
  onClear,
  onResetZoom,
  onZoomIn,
  onZoomOut,
  showFlowAnimation,
  onToggleFlowAnimation,
  onOpenHelp,
  onOpenPumpCurve,
  onOpenValidation,
  activeAlarmsCount,
  selectedTemplate,
}) => {
  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between select-none z-30 shrink-0">
      {/* Identidade Visual & Título */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
          <Activity className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold text-slate-100 tracking-tight">Simulador Hidrônico HVAC</h1>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-950 text-blue-400 border border-blue-800">
              ÁGUA GELADA & CONDENSAÇÃO
            </span>
          </div>
          <p className="text-[11px] text-slate-400">Simulação Termo-Hidráulica com Remoção de Calor em Tempo Real</p>
        </div>
      </div>

      {/* Controles Centrais: Simulação, Presets, Animação */}
      <div className="flex items-center gap-2">
        {/* Play/Pause */}
        <button
          id="btn-toggle-sim"
          onClick={onToggleRunning}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all shadow-sm ${
            isRunning
              ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
              : 'bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40'
          }`}
          title={isRunning ? 'Pausar Simulação' : 'Iniciar Simulação'}
        >
          {isRunning ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>Simulando</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Pausado</span>
            </>
          )}
        </button>

        {/* Seletor de Esquemas Prontos (Presets) */}
        <div className="flex items-center gap-1 bg-slate-800/80 rounded-lg p-1 border border-slate-700">
          <span className="text-[11px] text-slate-400 px-2 font-medium">Esquema:</span>
          <select
            id="select-preset-template"
            value={selectedTemplate}
            onChange={(e) => onLoadTemplate(e.target.value)}
            className="bg-slate-900 text-slate-200 text-xs rounded px-2.5 py-1 border border-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="cag_condenser">CAG Completa (Chiller + Torre + Condensação)</option>
            <option value="primary_secondary">Primário-Secundário Desacoplado</option>
            <option value="variable_primary">Primário Variável (VPF Modulante)</option>
            <option value="simple_loop">Circuito Simples Chiller & Fancoil</option>
          </select>
        </div>

        {/* Curva de Bomba H-Q */}
        <button
          id="btn-pump-curve"
          onClick={onOpenPumpCurve}
          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors"
          title="Inspecionar Curva de Operação H-Q da Bomba"
        >
          <Gauge className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden sm:inline">Curva da Bomba</span>
        </button>

        {/* Memória de Cálculo & Validação Científica */}
        {onOpenValidation && (
          <button
            id="btn-engineering-validation"
            onClick={onOpenValidation}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-600/50 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
            title="Abrir Memória de Cálculo, Auditoria de Fórmulas e Comportamento dos Equipamentos"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Auditoria & Fórmulas</span>
          </button>
        )}

        {/* Animação do Fluxo */}
        <button
          id="btn-flow-particles"
          onClick={onToggleFlowAnimation}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
            showFlowAnimation
              ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
              : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
          }`}
          title="Alternar Animação de Fluxo de Água nas Tubulações"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Animação Fluxo</span>
        </button>
      </div>

      {/* Controles da Direita: Unidades, Zoom, Alarmes, Ajuda, Limpar */}
      <div className="flex items-center gap-2">
        {/* Contador de Avisos/Alarmes */}
        {activeAlarmsCount > 0 && (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-950/60 border border-amber-600/50 text-amber-300 text-xs animate-pulse"
            title={`${activeAlarmsCount} avisos termo-hidráulicos ativos`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-semibold">{activeAlarmsCount}</span>
          </div>
        )}

        {/* Alternância de Unidades (Métrico / Imperial) */}
        <button
          id="btn-unit-toggle"
          onClick={onToggleUnits}
          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition-colors"
          title={`Alternar entre unidades Métricas e Imperiais (Atual: ${unitSystem.toUpperCase()})`}
        >
          {unitSystem === 'metric' ? 'Métrico (L/s, kPa, °C)' : 'Imperial (GPM, PSI, °F)'}
        </button>

        {/* Controles de Zoom do Canvas */}
        <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
          <button
            id="btn-zoom-in"
            onClick={onZoomIn}
            className="p-1 hover:bg-slate-700 rounded text-slate-300"
            title="Aproximar Zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-zoom-out"
            onClick={onZoomOut}
            className="p-1 hover:bg-slate-700 rounded text-slate-300"
            title="Afastar Zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-zoom-reset"
            onClick={onResetZoom}
            className="p-1 hover:bg-slate-700 rounded text-slate-300"
            title="Redefinir Zoom & Posição"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Modal de Ajuda / Teoria */}
        <button
          id="btn-help"
          onClick={onOpenHelp}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          title="Guia de Engenharia & Ajuda do Simulador"
        >
          <HelpCircle className="w-4 h-4 text-blue-400" />
        </button>

        {/* Limpar Canvas */}
        <button
          id="btn-clear-canvas"
          onClick={onClear}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 hover:text-red-300 text-slate-400 border border-slate-700 transition-colors"
          title="Limpar Esquema do Canvas"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
