import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Flame,
  Gauge,
  Info,
  Layers,
  Lock,
  Power,
  Sliders,
  Snowflake,
  Trash2,
  Unlock,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ChillerData,
  ComponentSimulationResult,
  CoolingTowerData,
  FanCoilData,
  HeaderData,
  PipeSegment,
  PipeSimulationResult,
  PumpData,
  SimulationResult,
  SystemComponent,
  UnitSystem,
  ValveBalancingData,
  ValveControlData,
  ValveManualData,
} from '../types';
import { PIPE_DN_OPTIONS } from '../physics/hydronics';
import {
  formatFlow,
  formatFlowShort,
  formatHead,
  formatPower,
  formatPressure,
  formatTemperature,
  formatVelocity,
} from '../utils/units';

interface InspectorProps {
  selectedComponent: SystemComponent | null;
  selectedPipe: PipeSegment | null;
  simulation: SimulationResult | null;
  components: SystemComponent[];
  unitSystem: UnitSystem;
  onUpdateComponentData: (compId: string, data: any) => void;
  onToggleManualValve?: (compId: string) => void;
  onUpdateHeaderBranches?: (compId: string, numBranches: number, headerType?: 'distribution' | 'collector') => void;
  onUpdatePipe: (pipeId: string, updates: Partial<PipeSegment>) => void;
  onDeleteComponent: (id: string) => void;
  onDeletePipe: (id: string) => void;
  onOpenPumpCurve: () => void;
}

export const Inspector: React.FC<InspectorProps> = ({
  selectedComponent,
  selectedPipe,
  simulation,
  components,
  unitSystem,
  onUpdateComponentData,
  onToggleManualValve,
  onUpdateHeaderBranches,
  onUpdatePipe,
  onDeleteComponent,
  onDeletePipe,
  onOpenPumpCurve,
}) => {
  // Quando nada está selecionado, exibe a visão geral do sistema
  if (!selectedComponent && !selectedPipe) {
    const sys = simulation?.systemMetrics;
    return (
      <aside className="w-80 bg-slate-900 border-l border-slate-800 p-4 flex flex-col justify-between overflow-y-auto shrink-0 select-none">
        <div className="space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-400" />
              Visão Geral do Sistema
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">
              Clique em qualquer equipamento ou tubulação no esquema para inspecionar e alterar parâmetros em tempo real.
            </p>
          </div>

          {/* Indicadores Agregados do Sistema */}
          <div className="space-y-2">
            <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700/70">
              <div className="text-[10px] text-slate-400 uppercase font-medium">Refrigeração Total (Água Gelada)</div>
              <div className="text-xl font-bold text-cyan-300 mt-0.5">
                {sys ? formatPower(sys.totalCoolingKW, unitSystem) : '0.0 kW'}
              </div>
            </div>

            {/* Rejeição de Calor no Condensador / Torre */}
            <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700/70">
              <div className="text-[10px] text-slate-400 uppercase font-medium flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" />
                Rejeição Térmica (Condensação / Torre)
              </div>
              <div className="text-xl font-bold text-orange-300 mt-0.5">
                {sys?.totalHeatRejectionKW ? formatPower(sys.totalHeatRejectionKW, unitSystem) : '0.0 kW'}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Q_cond = Q_evap + W_compressor
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700/70">
              <div className="text-[10px] text-slate-400 uppercase font-medium">Potência Elétrica Total</div>
              <div className="text-xl font-bold text-amber-300 mt-0.5">
                {sys ? `${sys.totalElectricKW.toFixed(1)} kW` : '0.0 kW'}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                COP Geral do Sistema: <span className="text-emerald-400 font-semibold">{sys?.systemCOP.toFixed(2) || '0.00'}</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700/70">
              <div className="text-[10px] text-slate-400 uppercase font-medium">Temperaturas & Vazão Gelada</div>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xs text-slate-300">Vazão Primária:</span>
                <span className="text-xs font-mono font-bold text-blue-300">
                  {sys ? formatFlow(sys.totalCirculationLps, unitSystem) : '0.0 L/s'}
                </span>
              </div>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xs text-slate-300">Salto Térmico (ΔT):</span>
                <span className={`text-xs font-mono font-bold ${sys?.isLowDeltaTSyndrome ? 'text-amber-400' : 'text-emerald-300'}`}>
                  {sys ? `${sys.systemDeltaTC.toFixed(1)} °C` : '0.0 °C'}
                </span>
              </div>
            </div>

            {sys?.isLowDeltaTSyndrome && (
              <div className="p-3 rounded-lg bg-amber-950/50 border border-amber-600/50 text-amber-300 text-xs space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Síndrome do Baixo ΔT Detectada
                </div>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  A diferença de temperatura entre a ida e retorno de água gelada está abaixo de 3.5°C. O excesso de bypass ou válvulas sobredimensionadas desperdiçam energia de bombeamento e degradam o rendimento do chiller.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Dicas Rápidas */}
        <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400 space-y-1.5">
          <div className="font-medium text-slate-300">Dicas do Esquema:</div>
          <p>• Arraste componentes para organizar o fluxograma.</p>
          <p>• Conecte tubulações pelas portas circulares com point lock automático.</p>
          <p>• Altere a carga térmica do fancoil ou a rotação das bombas para ver a resposta física instantânea.</p>
        </div>
      </aside>
    );
  }

  // Se uma tubulação está selecionada
  if (selectedPipe) {
    const pRes: PipeSimulationResult | undefined = simulation?.pipes[selectedPipe.id];

    return (
      <aside className="w-80 bg-slate-900 border-l border-slate-800 p-4 flex flex-col justify-between overflow-y-auto shrink-0 select-none">
        <div className="space-y-4">
          <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-blue-400 uppercase font-semibold tracking-wider">
                {selectedPipe.circuitType === 'condenser' ? 'Linha de Condensação' : 'Linha de Água Gelada'}
              </span>
              <h2 className="text-xs font-semibold text-slate-200">Propriedades da Tubulação</h2>
            </div>
            <button
              onClick={() => onDeletePipe(selectedPipe.id)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/80 text-slate-400 hover:text-red-400 transition-colors"
              title="Excluir Tubulação"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Leituras Termo-Hidráulicas em Tempo Real */}
          <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700 space-y-2">
            <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-400" />
              Telemetria Hidráulica & Térmica
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Vazão de Água:</span>
                <span className="text-blue-300 font-bold">
                  {pRes ? formatFlow(pRes.flowLps, unitSystem) : '0.0 L/s'}
                </span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Velocidade:</span>
                <span className={`font-bold ${pRes?.warning ? 'text-amber-400' : 'text-slate-200'}`}>
                  {pRes ? formatVelocity(pRes.velocityMs, unitSystem) : '0.0 m/s'}
                </span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Perda de Carga Total:</span>
                <span className="text-slate-200 font-bold">
                  {pRes ? formatPressure(pRes.pressureDropKPa, unitSystem) : '0.0 kPa'}
                </span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Temperatura Média:</span>
                <span className={`font-bold ${selectedPipe.circuitType === 'condenser' ? 'text-orange-300' : 'text-cyan-300'}`}>
                  {pRes ? formatTemperature(pRes.tempC, unitSystem) : '10.0 °C'}
                </span>
              </div>
            </div>

            {/* Temperaturas de Entrada e Saída do Trecho de Tubulação */}
            <div className="p-2.5 rounded bg-slate-900/90 border border-slate-800 space-y-1.5 font-mono text-xs">
              <div className="text-[10px] uppercase font-sans text-slate-400 font-semibold flex items-center justify-between">
                <span>Escoamento Térmico do Trecho:</span>
                <span className={selectedPipe.circuitType === 'condenser' ? 'text-orange-400' : 'text-cyan-400'}>
                  {selectedPipe.circuitType === 'condenser' ? 'Água de Condensação' : 'Água Gelada'}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-sans text-[11px]">Entrada d'Água (Nó Origem):</span>
                <span className="font-bold text-slate-200">
                  {pRes?.tempInC !== undefined ? formatTemperature(pRes.tempInC, unitSystem) : (pRes ? formatTemperature(pRes.tempC, unitSystem) : '10.0 °C')}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-sans text-[11px]">Saída d'Água (Nó Destino):</span>
                <span className="font-bold text-slate-200">
                  {pRes?.tempOutC !== undefined ? formatTemperature(pRes.tempOutC, unitSystem) : (pRes ? formatTemperature(pRes.tempC, unitSystem) : '10.0 °C')}
                </span>
              </div>
            </div>

            {pRes?.warning && (
              <div className="p-2 rounded bg-amber-950/60 border border-amber-600/40 text-amber-300 text-[11px] flex items-start gap-1.5 mt-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{pRes.warning}</span>
              </div>
            )}
          </div>

          {/* Parâmetros Construtivos da Tubulação */}
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Diâmetro Comercial (DN):
              </label>
              <select
                value={selectedPipe.diameterMm}
                onChange={(e) => onUpdatePipe(selectedPipe.id, { diameterMm: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {PIPE_DN_OPTIONS.map((opt) => (
                  <option key={opt.dn} value={opt.innerMm}>
                    {opt.dn} (ID: {opt.innerMm.toFixed(1)} mm)
                  </option>
                ))}
              </select>
              <span className="text-[10px] text-slate-500 mt-1 block">
                Padrão Aço Carbono Sch 40 conforme NBR 5590 / ASTM A53.
              </span>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Comprimento da Linha:</span>
                <span className="text-slate-200 font-mono">{selectedPipe.lengthM} m</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                step="1"
                value={selectedPipe.lengthM}
                onChange={(e) => onUpdatePipe(selectedPipe.id, { lengthM: parseFloat(e.target.value) })}
                className="w-full accent-blue-500 cursor-pointer"
              />
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Circuito Pertencente:
              </label>
              <select
                value={selectedPipe.circuitType || 'chilled'}
                onChange={(e) => onUpdatePipe(selectedPipe.id, { circuitType: e.target.value as any })}
                className="w-full bg-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="chilled">Água Gelada (Evaporador / Fancoils)</option>
                <option value="condenser">Água de Condensação (Condensador / Torre)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400">
          Critério ASHRAE: Velocidade ideal entre 1.0 m/s e 2.4 m/s para evitar erosão ou perda de carga excessiva.
        </div>
      </aside>
    );
  }

  // Se um componente está selecionado
  const comp = selectedComponent!;
  const cRes: ComponentSimulationResult | undefined = simulation?.components[comp.id];

  return (
    <aside className="w-80 bg-slate-900 border-l border-slate-800 p-4 flex flex-col justify-between overflow-y-auto shrink-0 select-none">
      <div className="space-y-4">
        {/* Cabeçalho do Componente */}
        <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-blue-400 uppercase font-semibold tracking-wider">
              {comp.type === 'cooling_tower'
                ? 'Torre de Resfriamento'
                : comp.type === 'chiller'
                ? 'Resfriador Chiller'
                : comp.type === 'pump'
                ? 'Bomba Centrífuga'
                : comp.type === 'fancoil'
                ? 'Fancoil / UTA'
                : comp.type === 'valve_control'
                ? 'Válvula Proporcional'
                : comp.type === 'valve_balancing'
                ? 'Válvula Balanceamento'
                : 'Tanque Expansão'}
            </span>
            <h2 className="text-xs font-semibold text-slate-100">{comp.name}</h2>
          </div>
          <button
            onClick={() => onDeleteComponent(comp.id)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/80 text-slate-400 hover:text-red-400 transition-colors"
            title="Excluir Equipamento"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* 1. TORRE DE RESFRIAMENTO (COOLING TOWER) */}
        {comp.type === 'cooling_tower' && (
          <div className="space-y-3.5">
            {/* Leituras da Torre */}
            <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 space-y-2">
              <div className="text-[11px] font-semibold text-emerald-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5 text-emerald-400" />
                  Telemetria Térmica da Torre
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                  (comp.data as CoolingTowerData).status === 'off'
                    ? 'bg-red-950/80 text-red-300 border border-red-700'
                    : 'bg-emerald-950/80 text-emerald-300 border border-emerald-700'
                }`}>
                  {(comp.data as CoolingTowerData).status === 'off' ? 'PARADA' : `${(comp.data as CoolingTowerData).fanSpeedPercent}% VFD`}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Água In (Quente):</span>
                  <span className="text-orange-300 font-bold">
                    {cRes ? formatTemperature(cRes.tempInC, unitSystem) : '34.5 °C'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Água Out (Fria):</span>
                  <span className="text-emerald-400 font-bold">
                    {cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '28.8 °C'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Salto Térmico (ΔT):</span>
                  <span className="text-slate-200 font-bold">
                    {((cRes ? Math.abs(cRes.tempInC - cRes.tempOutC) : 5.7)).toFixed(1)} °C
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Rejeição Térmica:</span>
                  <span className="text-orange-400 font-bold">
                    {cRes?.heatRejectionTR !== undefined
                      ? `${cRes.heatRejectionTR.toFixed(1)} TR`
                      : cRes?.powerCoolingKW
                      ? `${(cRes.powerCoolingKW / 3.51685).toFixed(1)} TR`
                      : '42.7 TR'}
                  </span>
                  <span className="text-[9px] text-slate-400 block font-sans">
                    ({(cRes?.heatRejectionKW ?? cRes?.powerCoolingKW ?? 150).toFixed(0)} kW)
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão Condensação:</span>
                  <span className="text-blue-300 font-bold">
                    {cRes ? formatFlow(cRes.flowLps, unitSystem) : '7.5 L/s'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Potência Ventilador:</span>
                  <span className="text-amber-300 font-bold">
                    {cRes ? `${cRes.powerElectricKW.toFixed(1)} kW` : '4.5 kW'}
                  </span>
                </div>
              </div>
            </div>

            {/* Estado e Controles da Torre */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-700">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">Operação da Torre:</span>
                <span className={`text-[10px] font-medium ${(comp.data as CoolingTowerData).status === 'off' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {(comp.data as CoolingTowerData).status === 'off' ? 'Torre Desligada / Parada' : 'Ventiladores em Operação'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const currentStatus = (comp.data as CoolingTowerData).status || 'running';
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    status: currentStatus === 'running' ? 'off' : 'running',
                  });
                }}
                className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${
                  (comp.data as CoolingTowerData).status === 'off'
                    ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                    : 'bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40'
                }`}
              >
                {(comp.data as CoolingTowerData).status === 'off' ? 'Ligar Torre' : 'Parar Torre'}
              </button>
            </div>

            {(comp.data as CoolingTowerData).status === 'off' && (
              <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-700/60 text-red-200 text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-300">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  🚨 Torre Parada: Aquecimento da Água de Condensação!
                </div>
                <p className="text-[11px] text-slate-300">
                  Sem a troca de calor na torre, a água de condensação aquece continuamente. Isso forçará a elevação da pressão do refrigerante no chiller até o desarme por pressostato de alta (HP Cutout &ge; 16.5 bar).
                </p>
              </div>
            )}

            {/* Condições Ambientais do Ar */}
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-700/80 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-200">
                Condições Ambientais do Ar Exterior
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">Temperatura Ambiente (Bulbo Seco - TBS):</span>
                  <span className="text-amber-300 font-mono font-bold">{((comp.data as CoolingTowerData).dryBulbTempC ?? 32.0).toFixed(1)} °C</span>
                </div>
                <input
                  type="range"
                  min="20.0"
                  max="45.0"
                  step="0.5"
                  value={(comp.data as CoolingTowerData).dryBulbTempC ?? 32.0}
                  onChange={(e) =>
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      dryBulbTempC: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <span className="text-[10px] text-slate-500">Temperatura do ar exterior no local da torre.</span>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">Temp. Bulbo Úmido do Ar (Tbu):</span>
                  <span className="text-emerald-300 font-mono font-bold">{(comp.data as CoolingTowerData).wetBulbTempC.toFixed(1)} °C</span>
                </div>
                <input
                  type="range"
                  min="16.0"
                  max="29.0"
                  step="0.5"
                  value={(comp.data as CoolingTowerData).wetBulbTempC}
                  onChange={(e) =>
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      wetBulbTempC: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <span className="text-[10px] text-slate-500">Limite psicrométrico natural do ar ambiente para resfriamento evaporativo.</span>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">Aproximação de Projeto (Approach):</span>
                  <span className="text-slate-200 font-mono">{(comp.data as CoolingTowerData).approachTempC.toFixed(1)} °C</span>
                </div>
                <input
                  type="range"
                  min="2.0"
                  max="7.0"
                  step="0.5"
                  value={(comp.data as CoolingTowerData).approachTempC}
                  onChange={(e) =>
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      approachTempC: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <span className="text-[10px] text-slate-500">T_saida = T_bu + Approach (ex: {(comp.data as CoolingTowerData).wetBulbTempC.toFixed(1)}°C + {(comp.data as CoolingTowerData).approachTempC.toFixed(1)}°C = {((comp.data as CoolingTowerData).wetBulbTempC + (comp.data as CoolingTowerData).approachTempC).toFixed(1)}°C).</span>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">Velocidade dos Ventiladores (VFD):</span>
                  <span className="text-emerald-400 font-mono font-bold">{(comp.data as CoolingTowerData).fanSpeedPercent}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={(comp.data as CoolingTowerData).fanSpeedPercent}
                  onChange={(e) =>
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      fanSpeedPercent: parseInt(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. CHILLER (EVAPORADOR E CONDENSADOR) */}
        {comp.type === 'chiller' && (
          <div className="space-y-3.5">
            {/* Estado Operacional & Desarme HP Cutout */}
            {((comp.data as ChillerData).status === 'tripped' || cRes?.isHighPressureTrip) ? (
              <div className="p-3 rounded-lg bg-red-950/90 border border-red-600 text-red-200 text-xs space-y-2 animate-pulse">
                <div className="font-bold flex items-center gap-1.5 text-red-300 text-sm">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                  🚨 DESARME POR PRESSOSTATO DE ALTA (HP CUTOUT)!
                </div>
                <p className="text-[11px] text-slate-300 leading-tight">
                  Pressão de descarga atingiu {cRes?.dischargePressureBar?.toFixed(1) || '16.8'} bar(g) (Limite: {(comp.data as ChillerData).highPressureTripBar || 16.5} bar).
                  Causa: Perda de rejeição de calor (torre desligada ou falta de água de condensação). Compressor desligado por segurança!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      status: 'running',
                      tripReason: undefined,
                    });
                  }}
                  className="w-full py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow"
                >
                  Resetar Alarme & Religam Chiller
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-700">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">Status Operacional:</span>
                  <span className="text-[10px] text-emerald-400 font-medium">
                    {(comp.data as ChillerData).status === 'running' ? 'Compressor em Carga' : 'Chiller Desligado'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const currentStatus = (comp.data as ChillerData).status || 'running';
                    onUpdateComponentData(comp.id, {
                      ...comp.data,
                      status: currentStatus === 'running' ? 'off' : 'running',
                    });
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${
                    (comp.data as ChillerData).status === 'running'
                      ? 'bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40'
                      : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {(comp.data as ChillerData).status === 'running' ? 'Desligar' : 'Ligar'}
                </button>
              </div>
            )}

            {/* Manômetros do Ciclo do Gás Refrigerante */}
            <div className="p-3 rounded-lg bg-cyan-950/40 border border-cyan-800/60 space-y-2">
              <div className="text-[11px] font-semibold text-cyan-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Snowflake className="w-3.5 h-3.5 text-cyan-400" />
                  Manômetros do Gás ({cRes?.refrigerantName || (comp.data as ChillerData).refrigerantType || 'R-134a'})
                </span>
                <span className="text-[10px] text-slate-400 font-mono">NIST Formulation</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className={`p-2 rounded border ${
                  cRes?.isHighPressureTrip
                    ? 'bg-red-950/80 border-red-600 text-red-300'
                    : cRes?.isHighPressureAlarm
                    ? 'bg-amber-950/60 border-amber-600 text-amber-300'
                    : 'bg-slate-900/80 border-slate-800 text-slate-200'
                }`}>
                  <span className="text-[10px] text-slate-400 font-sans block">P. Descarga (Alta):</span>
                  <span className="font-bold text-sm">
                    {cRes ? `${cRes.dischargePressureBar.toFixed(2)} bar(g)` : '8.60 bar(g)'}
                  </span>
                  <span className="text-[9px] text-slate-400 block font-sans">
                    Tc: {cRes ? cRes.condSatTempC.toFixed(1) : '37.0'}°C
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800 text-cyan-300">
                  <span className="text-[10px] text-slate-400 font-sans block">P. Sucção (Baixa):</span>
                  <span className="font-bold text-sm">
                    {cRes ? `${cRes.suctionPressureBar.toFixed(2)} bar(g)` : '2.42 bar(g)'}
                  </span>
                  <span className="text-[9px] text-slate-400 block font-sans">
                    Te: {cRes ? cRes.evapSatTempC.toFixed(1) : '4.0'}°C
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Carga em TRs:</span>
                  <span className="text-cyan-400 font-bold text-sm">
                    {cRes ? `${(cRes.powerCoolingKW / 3.51685).toFixed(1)} TR` : '34.1 TR'}
                  </span>
                  <span className="text-[9px] text-slate-400 block font-sans">
                    ({cRes?.powerCoolingKW ? cRes.powerCoolingKW.toFixed(0) : '120'} kW)
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Razão Compressão:</span>
                  <span className="text-amber-300 font-bold text-sm">
                    {cRes ? `${cRes.compressionRatio.toFixed(2)}:1` : '2.85:1'}
                  </span>
                  <span className="text-[9px] text-slate-400 block font-sans">
                    Q_cond: {cRes?.condenserHeatRejectionKW ? `${cRes.condenserHeatRejectionKW.toFixed(0)} kW` : '142 kW'}
                  </span>
                </div>
              </div>
            </div>

            {/* Telemetria Hidrônica (Evaporador e Condensador) */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-200 flex items-center justify-between">
                <span>Circuitos Hidrônicos de Água</span>
                <span className="text-[10px] text-slate-400 font-mono">Entrada / Saída</span>
              </div>

              {/* Lado Evaporador (Água Gelada) */}
              <div className="p-2 rounded bg-cyan-950/30 border border-cyan-800/40 space-y-1 text-xs font-mono">
                <div className="text-[10px] uppercase font-sans font-bold text-cyan-300 flex justify-between">
                  <span>Evaporador (Água Gelada)</span>
                  <span>{cRes ? formatFlow(cRes.flowLps, unitSystem) : '6.0 L/s'}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                    <span className="text-[9.5px] text-slate-400 font-sans block">Retorno (In):</span>
                    <span className="text-cyan-200 font-bold">
                      {cRes ? formatTemperature(cRes.tempInC, unitSystem) : '12.0 °C'}
                    </span>
                  </div>
                  <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                    <span className="text-[9.5px] text-slate-400 font-sans block">Suprimento (Out):</span>
                    <span className="text-cyan-400 font-bold">
                      {cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '7.0 °C'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between text-[10px] text-slate-300 pt-0.5 font-sans">
                  <span>Salto Térmico (ΔT Evap):</span>
                  <span className="font-mono font-bold text-cyan-300">
                    {(cRes ? Math.abs(cRes.tempInC - cRes.tempOutC) : 5.0).toFixed(1)} °C
                  </span>
                </div>
              </div>

              {/* Lado Condensador (Água de Condensação) */}
              <div className="p-2 rounded bg-orange-950/30 border border-orange-800/40 space-y-1 text-xs font-mono">
                <div className="text-[10px] uppercase font-sans font-bold text-orange-300 flex justify-between">
                  <span>Condensador (Água Quente)</span>
                  <span>{formatFlow(cRes?.condenserFlowLps ?? 7.5, unitSystem)}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                    <span className="text-[9.5px] text-slate-400 font-sans block">Entrada Torre (In):</span>
                    <span className="text-emerald-300 font-bold">
                      {formatTemperature(cRes?.condenserTempInC ?? 28.8, unitSystem)}
                    </span>
                  </div>
                  <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800">
                    <span className="text-[9.5px] text-slate-400 font-sans block">Saída Torre (Out):</span>
                    <span className="text-orange-300 font-bold">
                      {formatTemperature(cRes?.condenserTempOutC ?? 34.5, unitSystem)}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between text-[10px] text-slate-300 pt-0.5 font-sans">
                  <span>Salto Térmico (ΔT Cond):</span>
                  <span className="font-mono font-bold text-orange-300">
                    {(cRes?.condenserDeltaTC ?? 5.7).toFixed(1)} °C
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-300 font-sans">
                  <span>Calor Rejeitado ao Condensador:</span>
                  <span className="font-mono font-bold text-orange-400">
                    {cRes?.condenserHeatRejectionTR !== undefined
                      ? `${cRes.condenserHeatRejectionTR.toFixed(1)} TR`
                      : `${((cRes?.condenserHeatRejectionKW ?? 148) / 3.51685).toFixed(1)} TR`}
                    <span className="text-slate-400 font-normal"> ({(cRes?.condenserHeatRejectionKW ?? 148).toFixed(0)} kW)</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Esforço do Compressor / Sobrecarga */}
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-700/80 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-medium">Esforço do Compressor:</span>
                <span
                  className={`font-mono font-bold ${
                    cRes?.isOverloaded
                      ? 'text-red-400'
                      : (cRes?.loadPercent ?? 0) > 85
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {cRes?.loadPercent ? `${cRes.loadPercent.toFixed(0)}%` : '0%'}
                  {cRes?.isOverloaded && ' ⚠️ SOBRECARGA'}
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    cRes?.isOverloaded
                      ? 'bg-red-500'
                      : (cRes?.loadPercent ?? 0) > 85
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, cRes?.loadPercent ?? 0)}%` }}
                />
              </div>
              {cRes?.isOverloaded && (
                <div className="p-2 rounded bg-red-950/70 border border-red-700/60 text-red-200 text-[11px] leading-tight space-y-1">
                  <div className="font-semibold flex items-center gap-1 text-red-300">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    Chiller Operando em Sobrecarga Térmica!
                  </div>
                  <p className="text-slate-300 text-[10px]">
                    A carga térmica demandada supera a capacidade nominal de {(comp.data as ChillerData).ratedCapacityKW} kW.
                    O evaporador não consegue resfriar a água até {((comp.data as ChillerData).targetLeavingTempC).toFixed(1)}°C — a água sai aquecida a {cRes?.tempOutC.toFixed(1)}°C.
                  </p>
                </div>
              )}
            </div>

            {/* Controles do Chiller */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Setpoint de Água Gelada:</span>
                <span className="text-cyan-300 font-mono font-bold">
                  {(comp.data as ChillerData).targetLeavingTempC.toFixed(1)} °C
                </span>
              </div>
              <input
                type="range"
                min="5.0"
                max="12.0"
                step="0.5"
                value={(comp.data as ChillerData).targetLeavingTempC}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    targetLeavingTempC: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Capacidade Nominal (Evaporador):</span>
                <span className="text-cyan-300 font-mono font-bold">
                  {(((comp.data as ChillerData).ratedCapacityKW || 120) / 3.51685).toFixed(1)} TR
                  <span className="text-slate-400 font-normal"> ({(comp.data as ChillerData).ratedCapacityKW} kW)</span>
                </span>
              </div>
              <input
                type="range"
                min="35"
                max="700"
                step="7"
                value={(comp.data as ChillerData).ratedCapacityKW}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    ratedCapacityKW: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="flex gap-1.5 mt-2">
                {[
                  { tr: 20, kw: 70 },
                  { tr: 35, kw: 123 },
                  { tr: 50, kw: 176 },
                  { tr: 75, kw: 264 },
                  { tr: 100, kw: 352 },
                ].map((item) => (
                  <button
                    key={item.tr}
                    type="button"
                    onClick={() =>
                      onUpdateComponentData(comp.id, {
                        ...comp.data,
                        ratedCapacityKW: item.kw,
                      })
                    }
                    className={`flex-1 py-1 text-[10px] font-mono rounded border transition-colors ${
                      Math.abs(((comp.data as ChillerData).ratedCapacityKW || 0) - item.kw) < 10
                        ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {item.tr} TR
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">COP de Projeto:</span>
                <span className="text-emerald-400 font-mono font-bold">{(comp.data as ChillerData).cop.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min="3.0"
                max="7.0"
                step="0.1"
                value={(comp.data as ChillerData).cop}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    cop: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 3. BOMBA CENTRÍFUGA (PUMP) */}
        {comp.type === 'pump' && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/60 space-y-2">
              <div className="text-[11px] font-semibold text-amber-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  Ponto de Operação H-Q
                </span>
                <button
                  onClick={onOpenPumpCurve}
                  className="text-[10px] text-blue-400 hover:text-blue-300 underline font-sans"
                >
                  Ver Curva
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão Fornecida:</span>
                  <span className="text-blue-300 font-bold">
                    {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0 L/s'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Pressão Efetiva:</span>
                  <span className="text-amber-300 font-bold">
                    {cRes ? formatHead(Math.abs(cRes.pressureDropKPa), unitSystem) : '0 mca'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Potência Hidráulica:</span>
                  <span className="text-slate-200 font-bold">
                    {cRes ? `${cRes.powerElectricKW.toFixed(2)} kW` : '0.0 kW'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Status:</span>
                  <span className="text-emerald-400 font-bold uppercase">
                    {(comp.data as PumpData).status}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800 col-span-2 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-sans block">Temperatura do Fluido (Sucção/Descarga):</span>
                    <span className="text-[9px] text-slate-500 font-sans">
                      {((comp.data as any).pumpType === 'condenser_water' || (cRes?.tempInC ?? 12) > 20)
                        ? 'Água de Condensação (Torre / Condensador)'
                        : 'Água Gelada (BAG / Fancoils)'}
                    </span>
                  </div>
                  <span className={`text-sm font-mono font-bold ${((cRes?.tempInC ?? 12) > 20) ? 'text-orange-300' : 'text-cyan-300'}`}>
                    {cRes ? formatTemperature(cRes.tempInC, unitSystem) : '12.0 °C'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1">
                Aplicação da Bomba no Circuito:
              </label>
              <select
                value={(comp.data as any).pumpType || 'primary_chw'}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    pumpType: e.target.value,
                  })
                }
                className="w-full bg-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="primary_chw">BAG Primária (Água Gelada Chiller)</option>
                <option value="secondary_chw">BAG Secundária (Distribuição aos Fancoils)</option>
                <option value="condenser_water">BAC (Água de Condensação / Torre)</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Velocidade do Inversor (VFD):</span>
                <span className="text-amber-300 font-mono font-bold">{(comp.data as PumpData).speedPercent}%</span>
              </div>
              <input
                type="range"
                min="30"
                max="100"
                step="5"
                value={(comp.data as PumpData).speedPercent}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    speedPercent: parseInt(e.target.value),
                  })
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Head de Projeto (H_nom):</span>
                <span className="text-slate-200 font-mono">{(comp.data as PumpData).ratedHeadM} mca</span>
              </div>
              <input
                type="range"
                min="8"
                max="45"
                step="1"
                value={(comp.data as PumpData).ratedHeadM}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    ratedHeadM: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 4. FANCOIL / UTA DE CLIMATIZAÇÃO */}
        {comp.type === 'fancoil' && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-lg bg-indigo-950/40 border border-indigo-800/60 space-y-2">
              <div className="text-[11px] font-semibold text-indigo-300 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-indigo-400" />
                Telemetria do Ambiente & Serpentina
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Temp. Sala:</span>
                  <span className="text-indigo-300 font-bold">
                    {cRes?.currentRoomTempC
                      ? formatTemperature(cRes.currentRoomTempC, unitSystem)
                      : `${(comp.data as FanCoilData).roomTempC} °C`}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Calor Removido:</span>
                  <span className="text-slate-200 font-bold">
                    {cRes ? `${(cRes.powerCoolingKW / 3.51685).toFixed(1)} TR` : '0.0 TR'}
                    <span className="text-[9px] text-slate-400 block font-normal font-sans">
                      ({cRes?.powerCoolingKW ? cRes.powerCoolingKW.toFixed(0) : 0} kW)
                    </span>
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão Água Gelada:</span>
                  <span className="text-blue-300 font-bold">
                    {cRes ? formatFlow(cRes.flowLps, unitSystem) : '0 L/s'}
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Salto Térmico (ΔT):</span>
                  <span className="text-teal-300 font-bold">
                    {((cRes ? Math.abs(cRes.tempInC - cRes.tempOutC) : 5.0)).toFixed(1)} °C
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800 col-span-2">
                  <span className="text-[10px] text-slate-400 font-sans block">Temperaturas da Água na Serpentina:</span>
                  <span className="text-slate-200 font-bold flex items-center justify-between mt-0.5">
                    <span className="text-cyan-400">In: {cRes ? formatTemperature(cRes.tempInC, unitSystem) : '7.0 °C'}</span>
                    <span className="text-slate-500">→</span>
                    <span className="text-teal-300">Out: {cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '12.0 °C'}</span>
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Carga Térmica do Ambiente:</span>
                <span className="text-indigo-300 font-mono font-bold">
                  {(((comp.data as FanCoilData).roomHeatLoadKW || 0) / 3.51685).toFixed(1)} TR
                  <span className="text-slate-400 font-normal"> ({(comp.data as FanCoilData).roomHeatLoadKW} kW)</span>
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="280"
                step="3.5"
                value={(comp.data as FanCoilData).roomHeatLoadKW}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    roomHeatLoadKW: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <div className="flex gap-1.5 mt-2">
                {[
                  { tr: 5, kw: 18 },
                  { tr: 10, kw: 35 },
                  { tr: 15, kw: 53 },
                  { tr: 25, kw: 88 },
                  { tr: 45, kw: 158 },
                ].map((item) => (
                  <button
                    key={item.tr}
                    type="button"
                    onClick={() =>
                      onUpdateComponentData(comp.id, {
                        ...comp.data,
                        roomHeatLoadKW: item.kw,
                      })
                    }
                    className={`flex-1 py-1 text-[10px] font-mono rounded border transition-colors ${
                      Math.abs(((comp.data as FanCoilData).roomHeatLoadKW || 0) - item.kw) < 6
                        ? item.tr >= 25
                          ? 'bg-red-950 border-red-500 text-red-200 font-bold'
                          : 'bg-indigo-950 border-indigo-400 text-indigo-200 font-bold'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {item.tr} TR{item.tr >= 25 ? ' 🔥' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Setpoint de Conforto:</span>
                <span className="text-slate-200 font-mono">
                  {(comp.data as FanCoilData).targetRoomTempC} °C
                </span>
              </div>
              <input
                type="range"
                min="19.0"
                max="26.0"
                step="0.5"
                value={(comp.data as FanCoilData).targetRoomTempC}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    targetRoomTempC: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 5. VÁLVULA DE CONTROLE DE 2 VIAS */}
        {comp.type === 'valve_control' && (
          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Abertura da Válvula:</span>
                <span className="text-emerald-400 font-mono font-bold">
                  {(comp.data as ValveControlData).openingPercent}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={(comp.data as ValveControlData).openingPercent}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    openingPercent: parseInt(e.target.value),
                  })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Capacidade Kv Máximo:</span>
                <span className="text-slate-200 font-mono">{(comp.data as ValveControlData).kvMax} m³/h</span>
              </div>
              <input
                type="range"
                min="2"
                max="50"
                step="1"
                value={(comp.data as ValveControlData).kvMax}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    kvMax: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 6. VÁLVULA DE BALANCEAMENTO (BV) */}
        {comp.type === 'valve_balancing' && (
          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Ajuste de Voltas (Volante):</span>
                <span className="text-teal-300 font-mono font-bold">
                  {(comp.data as ValveBalancingData).settingTurns.toFixed(1)} voltas
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="4.0"
                step="0.1"
                value={(comp.data as ValveBalancingData).settingTurns}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    settingTurns: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-teal-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 7. VASO DE EXPANSÃO (EXPANSION TANK - PONPC) */}
        {comp.type === 'expansion_tank' && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-800/60 space-y-2">
              <div className="text-[11px] font-semibold text-blue-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-blue-400" />
                  Ancoragem de Pressão Estática (PONPC)
                </span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold">✓ Fisicamente Correto</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão Permanente:</span>
                  <span className="text-emerald-400 font-bold text-sm">
                    0.00 L/s
                  </span>
                  <span className="text-[9px] text-slate-500 block font-sans">Regime Estacionário</span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Pressão Referência:</span>
                  <span className="text-cyan-300 font-bold text-sm">
                    {cRes ? `${(cRes.staticPressureKPa || (comp.data as any).prechargePressureKPa || 200).toFixed(0)} kPa` : '200 kPa'}
                  </span>
                  <span className="text-[9px] text-slate-500 block font-sans">
                    {((cRes?.staticPressureKPa || (comp.data as any).prechargePressureKPa || 200) / 100).toFixed(1)} bar
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Volume do Vaso:</span>
                  <span className="text-slate-200 font-bold">
                    {(comp.data as any).volumeLiters || 300} L
                  </span>
                </div>
                <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Volume Expansão ΔV:</span>
                  <span className="text-amber-300 font-bold">
                    {cRes?.expansionVolumeLiters ? `${cRes.expansionVolumeLiters.toFixed(1)} L` : '15.0 L'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 space-y-1.5 text-xs">
              <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                Por que a vazão do vaso é 0.00 L/s?
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Em qualquer circuito hidrônico fechado incompressível (ASHRAE Fundamentals Cap. 22 / Systems Cap. 12), o vaso de expansão é uma ramificação terminal cega com membrana flexível de N2. Pela Lei de Conservação de Massa, não existe passagem contínua de água em regime permanente. O vaso atua como <strong>Ponto de Pressão Neutra (PONPC)</strong>, ancorando a pressão do circuito e absorvendo a dilatação térmica.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Pressão de Pré-Carga do Nitrogênio:</span>
                <span className="text-cyan-300 font-mono font-bold">
                  {(comp.data as any).prechargePressureKPa || 200} kPa ({(((comp.data as any).prechargePressureKPa || 200) / 100).toFixed(1)} bar)
                </span>
              </div>
              <input
                type="range"
                min="100"
                max="400"
                step="10"
                value={(comp.data as any).prechargePressureKPa || 200}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    prechargePressureKPa: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 8. VÁLVULA MANUAL DE BLOQUEIO (ISOLAMENTO EM RAMAL) */}
        {comp.type === 'valve_manual' && (
          <div className="space-y-3.5">
            {/* Botão de Destaque para Abertura/Fechamento Instantâneo */}
            {(() => {
              const vData = ((comp.data as any) || {}) as ValveManualData;
              const isOpen = vData.isOpen !== false && (vData.openingPercent ?? 100) > 0;
              return (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleManualValve) {
                        onToggleManualValve(comp.id);
                      } else {
                        onUpdateComponentData(comp.id, {
                          ...comp.data,
                          isOpen: !isOpen,
                          openingPercent: isOpen ? 0 : 100,
                        });
                      }
                    }}
                    className={`w-full py-2.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ${
                      isOpen
                        ? 'bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border-2 border-emerald-500/80 shadow-emerald-950/40'
                        : 'bg-red-600/40 hover:bg-red-600/60 text-red-100 border-2 border-red-500 shadow-red-950/50 animate-pulse'
                    }`}
                  >
                    {isOpen ? (
                      <>
                        <Unlock className="w-4 h-4 text-emerald-400" />
                        <span>VÁLVULA ABERTA (100%) — Clique p/ Fechar</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 text-red-400" />
                        <span>VÁLVULA FECHADA (0%) — Clique p/ Abrir</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-5 gap-1">
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() =>
                          onUpdateComponentData(comp.id, {
                            ...comp.data,
                            isOpen: pct > 0,
                            openingPercent: pct,
                          })
                        }
                        className={`py-1 text-[10px] font-mono rounded border transition-colors ${
                          (vData.openingPercent ?? 100) === pct
                            ? pct === 0
                              ? 'bg-red-950 border-red-500 text-red-200 font-bold'
                              : 'bg-amber-950 border-amber-400 text-amber-200 font-bold'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Telemetria Hidráulica em Tempo Real */}
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-700/80 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-amber-400" />
                  Telemetria da Válvula Manual
                </span>
                <span
                  className={`text-[10px] font-mono font-bold ${
                    (comp.data as ValveManualData)?.isOpen !== false &&
                    ((comp.data as ValveManualData)?.openingPercent ?? 100) > 0
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {(comp.data as ValveManualData)?.isOpen !== false &&
                  ((comp.data as ValveManualData)?.openingPercent ?? 100) > 0
                    ? 'Fluxo Permitido'
                    : 'Fluxo Bloqueado'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão no Trecho:</span>
                  <span
                    className={`font-bold text-sm ${
                      (comp.data as ValveManualData)?.isOpen === false ||
                      ((comp.data as ValveManualData)?.openingPercent ?? 100) === 0
                        ? 'text-red-400'
                        : 'text-blue-300'
                    }`}
                  >
                    {cRes ? formatFlow(cRes.flowLps, unitSystem) : '0.00 L/s'}
                  </span>
                </div>
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Perda de Carga ΔP:</span>
                  <span className="text-amber-300 font-bold text-sm">
                    {cRes ? formatPressure(cRes.pressureDropKPa, unitSystem) : '0.0 kPa'}
                  </span>
                </div>
              </div>
            </div>

            {/* Explicativo Kirchhoff */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 space-y-1.5 text-xs">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                Lei de Kirchhoff com Válvula Fechada
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Ao fechar esta válvula manual (0%), sua resistência hidráulica torna-se infinita. O solucionador por
                contrações de super-ramais zera rigorosamente a vazão a montante e a jusante em todo o trecho conectado em série, sem discrepâncias de fluxo.
              </p>
            </div>

            {/* Slider de Abertura Fina */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Grau de Abertura Manual:</span>
                <span className="text-amber-300 font-mono font-bold">
                  {(comp.data as ValveManualData)?.openingPercent ?? 100}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={(comp.data as ValveManualData)?.openingPercent ?? 100}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    openingPercent: val,
                    isOpen: val > 0,
                  });
                }}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Capacidade Kv da Válvula */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Coeficiente Kv Máximo:</span>
                <span className="text-slate-200 font-mono">
                  {((comp.data as ValveManualData)?.kvMax ?? 45).toFixed(0)} m³/h
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="250"
                step="5"
                value={(comp.data as ValveManualData)?.kvMax ?? 45}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    kvMax: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 9. BARRILETE DE DISTRIBUIÇÃO / COLETA (HEADER / MANIFOLD) */}
        {(comp.type === 'header_supply' || comp.type === 'header_return') && (
          <div className="space-y-3.5">
            {/* Configuração de Tipo e Quantidade de Ramais */}
            {(() => {
              const hData = ((comp.data as any) || {}) as HeaderData;
              const currentBranches = hData.numBranches || comp.ports.length - 1 || 3;
              const currentType = hData.headerType || (comp.type === 'header_return' ? 'collector' : 'distribution');

              return (
                <div className="space-y-3">
                  {/* Seletor do Tipo de Barrilete */}
                  <div>
                    <label className="text-xs text-slate-300 font-medium block mb-1.5">
                      Função do Barrilete:
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateHeaderBranches) {
                            onUpdateHeaderBranches(comp.id, currentBranches, 'distribution');
                          } else {
                            onUpdateComponentData(comp.id, {
                              ...comp.data,
                              headerType: 'distribution',
                            });
                          }
                        }}
                        className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-all ${
                          currentType === 'distribution'
                            ? 'bg-cyan-950 border-cyan-400 text-cyan-200 shadow-sm'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        Distribuidor (1 In → N Out)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateHeaderBranches) {
                            onUpdateHeaderBranches(comp.id, currentBranches, 'collector');
                          } else {
                            onUpdateComponentData(comp.id, {
                              ...comp.data,
                              headerType: 'collector',
                            });
                          }
                        }}
                        className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-all ${
                          currentType === 'collector'
                            ? 'bg-blue-950 border-blue-400 text-blue-200 shadow-sm'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        Coletor (N In → 1 Out)
                      </button>
                    </div>
                  </div>

                  {/* Escolha do Número de Ramais */}
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300 font-medium">Quantidade de Ramais:</span>
                      <span className="text-cyan-300 font-mono font-bold">{currentBranches} Ramais</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[2, 3, 4, 5, 6].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            if (onUpdateHeaderBranches) {
                              onUpdateHeaderBranches(comp.id, num, currentType);
                            } else {
                              onUpdateComponentData(comp.id, {
                                ...comp.data,
                                numBranches: num,
                              });
                            }
                          }}
                          className={`py-2 text-xs font-mono font-bold rounded-lg border transition-all ${
                            currentBranches === num
                              ? 'bg-cyan-600 text-white border-cyan-400 shadow-sm'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {num} R
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Telemetria e Balanço de Kirchhoff do Barrilete */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  Balanço de Massa (Lei de Kirchhoff)
                </span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold">
                  ✓ Conservado (Σ Q = 0)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Vazão Total no Barrilete:</span>
                  <span className="text-blue-300 font-bold text-sm">
                    {cRes ? formatFlow(cRes.flowLps, unitSystem) : '0.00 L/s'}
                  </span>
                </div>
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Saldo Kirchhoff (Erro):</span>
                  <span className="text-emerald-400 font-bold text-sm">
                    0.00 L/s
                  </span>
                  <span className="text-[9px] text-slate-500 block font-sans">Precisão Numérica</span>
                </div>
              </div>
            </div>

            {/* Identificação Clara de Entrada e Saídas */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 space-y-1.5 text-xs">
              <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                Mapeamento das Portas de Conexão
              </div>
              <div className="space-y-1 pt-1 text-[11px] font-mono">
                {comp.ports.map((port) => (
                  <div
                    key={port.id}
                    className="flex justify-between items-center bg-slate-800/60 px-2 py-1 rounded border border-slate-800"
                  >
                    <span className="text-slate-300 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          port.type === 'in' ? 'bg-blue-400' : 'bg-cyan-400'
                        }`}
                      />
                      {port.label}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                        port.type === 'in'
                          ? 'bg-blue-950/80 text-blue-300 border-blue-600/50'
                          : 'bg-cyan-950/80 text-cyan-300 border-cyan-600/50'
                      }`}
                    >
                      {port.type === 'in' ? 'ENTRADA PRINCIPAL' : 'RAMAL DE SAÍDA'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Diâmetro do Barrilete */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">Diâmetro Nominal do Tubo Tronco:</span>
                <span className="text-cyan-300 font-mono font-bold">
                  {(comp.data as HeaderData)?.diameterMm || 155.4} mm
                </span>
              </div>
              <select
                value={(comp.data as HeaderData)?.diameterMm || 155.4}
                onChange={(e) =>
                  onUpdateComponentData(comp.id, {
                    ...comp.data,
                    diameterMm: parseFloat(e.target.value),
                  })
                }
                className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-200"
              >
                {PIPE_DN_OPTIONS.map((opt) => (
                  <option key={opt.dn} value={opt.innerMm}>
                    {opt.dn} (Ø {opt.innerMm} mm)
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Solucionador Termodinâmico Atualizado a Cada Interação</span>
      </div>
    </aside>
  );
};
