import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Gauge,
  Info,
  ShieldAlert,
  Snowflake,
  Waves,
  Zap,
} from 'lucide-react';
import { SimulationResult, UnitSystem } from '../types';
import {
  formatFlowShort,
  formatPower,
  formatTemperature,
} from '../utils/units';

interface DiagnosticsBarProps {
  simulation: SimulationResult | null;
  unitSystem: UnitSystem;
  onOpenValidation?: () => void;
}

export const DiagnosticsBar: React.FC<DiagnosticsBarProps> = ({ simulation, unitSystem, onOpenValidation }) => {
  const [isAlarmsExpanded, setIsAlarmsExpanded] = useState(false);
  const sys = simulation?.systemMetrics;
  const alarms = sys?.activeAlarms || [];

  // Busca chiller nos componentes do resultado
  let chillerPressureBar: number | null = null;
  let isChillerTripped = false;
  if (simulation?.components) {
    for (const cId in simulation.components) {
      const c = simulation.components[cId];
      if (c.dischargePressureBar !== undefined) {
        chillerPressureBar = c.dischargePressureBar;
        isChillerTripped = !!c.isHighPressureTrip;
        break;
      }
    }
  }

  return (
    <footer className="bg-slate-900 border-t border-slate-800 shrink-0 z-20 select-none">
      {/* Gaveta Expansível de Avisos e Alarmes */}
      {isAlarmsExpanded && alarms.length > 0 && (
        <div className="bg-amber-950/90 border-b border-amber-800/80 p-3 max-h-40 overflow-y-auto">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-2 mb-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Avisos de Diagnóstico Hidráulico & Térmico ({alarms.length})
          </div>
          <div className="space-y-1">
            {alarms.map((alarm, idx) => (
              <div key={idx} className="text-[11px] text-amber-200/90 flex items-start gap-1.5 font-mono">
                <span className="text-amber-400">•</span>
                <span>{alarm}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Barra Principal de Indicadores */}
      <div className="h-11 px-4 flex items-center justify-between text-xs">
        {/* Lado Esquerdo: Refrigeração (Água Gelada) e Rejeição Térmica (Condensação) */}
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <Snowflake className="w-4 h-4 text-cyan-400" />
            <span className="text-slate-400 text-[11px]">Refrigeração:</span>
            <span className="font-mono font-bold text-cyan-300">
              {sys ? formatPower(sys.totalCoolingKW, unitSystem) : '0.0 kW'}
            </span>
          </div>

          {/* Rejeição de Calor no Condensador / Torre */}
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-400" />
            <span className="text-slate-400 text-[11px]">Rejeição Térmica:</span>
            <span className="font-mono font-bold text-orange-300">
              {sys?.totalHeatRejectionKW ? formatPower(sys.totalHeatRejectionKW, unitSystem) : '0.0 kW'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-slate-400 text-[11px]">Potência Elétrica:</span>
            <span className="font-mono font-bold text-amber-300">
              {sys ? `${sys.totalElectricKW.toFixed(1)} kW` : '0.0 kW'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 text-[11px]">COP do Sistema:</span>
            <span className="font-mono font-bold text-emerald-400">
              {sys ? sys.systemCOP.toFixed(2) : '0.00'}
            </span>
          </div>
        </div>

        {/* Centro: Temperaturas e Circulação */}
        <div className="hidden lg:flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <Droplets className="w-4 h-4 text-blue-400" />
            <span className="text-slate-400 text-[11px]">Vazão Gelada:</span>
            <span className="font-mono font-semibold text-blue-300">
              {sys ? formatFlowShort(sys.totalCirculationLps, unitSystem) : '0.0 L/s'}
            </span>
          </div>

          {/* Vazão do Circuito de Condensação */}
          {sys?.totalCondenserFlowLps && sys.totalCondenserFlowLps > 0.1 ? (
            <div className="flex items-center gap-1.5">
              <Waves className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-400 text-[11px]">Vazão Condensação:</span>
              <span className="font-mono font-semibold text-emerald-300">
                {formatFlowShort(sys.totalCondenserFlowLps, unitSystem)}
              </span>
            </div>
          ) : null}

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 text-[11px]">Ida / Retorno (Gelada):</span>
            <span className="font-mono text-cyan-300">
              {sys ? formatTemperature(sys.averageSupplyTempC, unitSystem) : '7.0 °C'}
            </span>
            <span className="text-slate-500">/</span>
            <span className="font-mono text-teal-300">
              {sys ? formatTemperature(sys.averageReturnTempC, unitSystem) : '12.0 °C'}
            </span>
            <span className="text-slate-400 text-[10px]">
              (ΔT: <strong className={sys?.isLowDeltaTSyndrome ? 'text-amber-400' : 'text-emerald-300'}>
                {sys ? `${sys.systemDeltaTC.toFixed(1)} °C` : '5.0 °C'}
              </strong>)
            </span>
          </div>
        </div>

        {/* Lado Direito: Chiller HP, Alerta Baixo Delta T ou Botão de Alarmes */}
        <div className="flex items-center gap-2">
          {chillerPressureBar !== null && (
            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono ${
              isChillerTripped
                ? 'bg-red-950/80 border-red-600 text-red-300 animate-pulse font-bold'
                : chillerPressureBar > 13.5
                ? 'bg-amber-950/60 border-amber-600 text-amber-300'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`} title="Pressão de Descarga do Refrigerante no Condensador (HP Cutout: 16.5 bar)">
              <span className="text-[10px] text-slate-400 font-sans">Gás HP:</span>
              <span>{chillerPressureBar.toFixed(1)} bar</span>
              {isChillerTripped && <span className="text-red-400 font-bold">TRIP!</span>}
            </div>
          )}

          {sys?.isLowDeltaTSyndrome && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
              Síndrome Baixo ΔT
            </span>
          )}

          {onOpenValidation && (
            <button
              onClick={onOpenValidation}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition-colors"
              title="Abrir Memória de Cálculo e Auditoria Termodinâmica"
            >
              <Info className="w-3.5 h-3.5 text-blue-400" />
              <span>Auditoria</span>
            </button>
          )}

          {alarms.length > 0 ? (
            <button
              onClick={() => setIsAlarmsExpanded(!isAlarmsExpanded)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-950/70 hover:bg-amber-900/70 border border-amber-700/60 text-amber-300 text-xs transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>{alarms.length} Avisos</span>
              {isAlarmsExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Balanço OK</span>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
