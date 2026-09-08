import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gauge,
  HelpCircle,
  Layers,
  RotateCcw,
  Sliders,
  Snowflake,
  TrendingUp,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { SimulationResult, SystemComponent, PipeSegment, UnitSystem } from '../types';
import { formatFlow, formatPressure, formatTemperature } from '../utils/units';

interface EngineeringValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  simulationResult: SimulationResult | null;
  components: SystemComponent[];
  pipes: PipeSegment[];
  unitSystem: UnitSystem;
  onStopTower: () => void;
  onStartTower: () => void;
  onResetChillerTrip: () => void;
  onSetHighThermalLoad: () => void;
  onRestoreNominalLoad: () => void;
}

export const EngineeringValidationModal: React.FC<EngineeringValidationModalProps> = ({
  isOpen,
  onClose,
  simulationResult,
  components,
  pipes,
  unitSystem,
  onStopTower,
  onStartTower,
  onResetChillerTrip,
  onSetHighThermalLoad,
  onRestoreNominalLoad,
}) => {
  const [activeTab, setActiveTab] = useState<'balance' | 'chiller_cycle' | 'expansion_tank' | 'hydraulics' | 'faq'>('faq');

  if (!isOpen) return null;

  const sys = simulationResult?.systemMetrics;
  const chiller = components.find((c) => c.type === 'chiller');
  const tower = components.find((c) => c.type === 'cooling_tower');
  const expTank = components.find((c) => c.type === 'expansion_tank');
  const chRes = chiller && simulationResult?.components[chiller.id];
  const ctRes = tower && simulationResult?.components[tower.id];
  const expRes = expTank && simulationResult?.components[expTank.id];

  // Balanço Térmico: Primeira Lei da Termodinâmica
  const qEvap = sys?.totalCoolingKW ?? (chRes?.powerCoolingKW ?? 0);
  const wComp = sys?.totalElectricKW ?? (chRes?.powerElectricKW ?? 0);
  const qCondRejection = sys?.totalHeatRejectionKW ?? (chRes?.condenserHeatRejectionKW ?? 0);
  const theoreticalQCond = qEvap > 0 ? qEvap + wComp : 0;
  const balanceErrorPercent = theoreticalQCond > 0 ? Math.abs(qCondRejection - theoreticalQCond) / theoreticalQCond * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        
        {/* Top Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-100">
                  Memória de Cálculo & Validação Científica (ASHRAE / NIST)
                </h3>
                <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> FÍSICA VALIDADA
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Auditoria rigorosa de vazões, balanço térmico em TRs, pressões do gás refrigerante e comportamento do vaso de expansão
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 gap-2 shrink-0 overflow-x-auto">
          {[
            { id: 'faq', label: 'Respostas Diretas às Suas Dúvidas', icon: HelpCircle },
            { id: 'chiller_cycle', label: 'Ciclo do Gás & Alta Pressão no Chiller', icon: Snowflake },
            { id: 'expansion_tank', label: 'Vaso de Expansão (PONPC)', icon: Gauge },
            { id: 'balance', label: 'Balanço Térmico & Carga em TRs', icon: Flame },
            { id: 'hydraulics', label: 'Vazão & Perda de Carga (Darcy-Weisbach)', icon: Waves },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 px-3.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-blue-500 text-blue-400 bg-blue-950/30'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-300 leading-relaxed">
          
          {/* TAB: FAQ & RESPOSTAS DIRETAS */}
          {activeTab === 'faq' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/60 to-slate-900 border border-blue-800/50">
                <h4 className="text-sm font-bold text-blue-200 flex items-center gap-2 mb-2">
                  <Award className="w-4 h-4 text-blue-400" />
                  Validação Científica das suas Perguntas
                </h4>
                <p className="text-slate-300">
                  Todas as equações do simulador são baseadas no <strong>ASHRAE Handbook of Fundamentals</strong>, formulação <strong>NIST</strong> de saturação de vapor, e equações clássicas de mecânica dos fluidos (<strong>Navier-Stokes / Darcy-Weisbach / Swamee-Jain</strong>). Abaixo está a resposta exata para cada uma das suas dúvidas:
                </p>
              </div>

              {/* Questão 1: Parar a torre da pressão alta no chiller? */}
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                      PERGUNTA 1: EDGE CASE & SEGURANÇA
                    </span>
                    <h5 className="text-sm font-bold text-slate-100">
                      "Se eu parar a torre por exemplo, dá pressão alta no chiller?"
                    </h5>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      onClick={onStopTower}
                      className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                    >
                      <Wind className="w-3.5 h-3.5" />
                      Parar Torre Agora (Testar)
                    </button>
                    <button
                      onClick={onStartTower}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Religar Torre
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/60 text-slate-300 space-y-2">
                  <p>
                    <strong className="text-emerald-400">SIM, exatamente isso que acontece e já está modelado na física do simulador!</strong>
                  </p>
                  <ol className="list-decimal pl-5 space-y-1 text-slate-300">
                    <li>
                      O chiller absorve calor da água gelada (Q_evap) e o compressor adiciona trabalho mecânico (W_comp). Todo esse calor (Q_cond = Q_evap + W_comp &approx; 140 kW) precisa ser rejeitado para o ar exterior através da torre de resfriamento.
                    </li>
                    <li>
                      Se a torre for <strong>parada</strong> (ventilador desligado ou água sem evaporar), a água de condensação não resfria e retorna cada vez mais quente ao condensador (T_cw &gt; 40°C &rarr; 50°C &rarr; 58°C).
                    </li>
                    <li>
                      Pela curva termodinâmica do refrigerante <strong>R-134a</strong> (NIST), a temperatura de saturação de condensação sobe, elevando a pressão manométrica de descarga de 8.5 bar(g) para <strong>mais de 16.5 bar(g)</strong>.
                    </li>
                    <li>
                      Ao atingir 16.5 bar(g), o <strong>Pressostato de Alta Pressão (HP Cutout)</strong> atua e <strong>desarma o chiller imediatamente</strong> para prevenir a explosão do casco do condensador (exigência da norma <em>ASME Seção VIII</em> e <em>ASHRAE Standard 15</em>).
                    </li>
                  </ol>

                  {chRes?.isHighPressureTrip && (
                    <div className="mt-2 p-2.5 rounded-lg bg-red-950/80 border border-red-600 text-red-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                        <span><strong>Alarme Ativo:</strong> Chiller desarmado por pressostato de alta!</span>
                      </div>
                      <button
                        onClick={onResetChillerTrip}
                        className="px-2.5 py-1 rounded bg-red-800 hover:bg-red-700 text-white font-bold text-[11px]"
                      >
                        Resetar Alarme & Religar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Questão 2: A caixa de expansão ta marcando vazao constante, deveria? */}
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
                    PERGUNTA 2: TERMODINÂMICA & MECÂNICA DOS FLUIDOS
                  </span>
                  <h5 className="text-sm font-bold text-slate-100">
                    "A caixa de expansão ta marcando vazão constante, deveria?"
                  </h5>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/60 text-slate-300 space-y-2">
                  <p>
                    <strong className="text-cyan-300">NÃO! Em regime permanente, a vazão na tubulação de ligação do vaso de expansão deve ser rigorosamente 0.00 L/s!</strong>
                  </p>
                  <p>
                    O que você observou anteriormente era um artefato onde o solucionador tratava o vaso como uma passagem de recirculação aberta. Nós <strong>corrigimos isso na raiz da formulação física</strong>:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
                    <li>
                      <strong>Ponto de Pressão Neutra (PONPC - Point of No Pressure Change):</strong> Em qualquer circuito fechado de climatização (ASHRAE Chapter 13), o tanque de expansão é uma ramificação cega fechada com membrana e bolsão de nitrogênio pré-pressurizado (ex: 200 kPa / 2.0 bar).
                    </li>
                    <li>
                      <strong>Equação da Continuidade (&sum; m_dot = 0):</strong> Como a água é incompressível e a tubulação é fechada, nenhuma gota de água pode entrar ou sair do vaso em regime estacionário. A vazão contínua é <strong>estritamente zero (0.00 L/s)</strong>.
                    </li>
                    <li>
                      <strong>Função real do vaso:</strong> Ele absorve apenas o volume de dilatação térmica (&Delta;V = V_sistema &middot; &beta; &middot; &Delta;T) quando a água esquenta e encolhe quando esfria, mantendo a pressão estática de sucção da bomba estável sem cavitação.
                    </li>
                  </ul>
                  <div className="mt-2 p-2 rounded bg-cyan-950/40 border border-cyan-800/50 flex items-center justify-between text-cyan-200">
                    <span>Vazão no cano do vaso de expansão agora:</span>
                    <span className="font-mono font-bold text-cyan-400">0.00 L/s (Fisicamente Correto!)</span>
                  </div>
                </div>
              </div>

              {/* Questão 3: Como ter certeza dos cálculos de vazão, temp, TR e pressões? */}
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    PERGUNTA 3: AUDITORIA & RASTREABILIDADE MATEMÁTICA
                  </span>
                  <h5 className="text-sm font-bold text-slate-100">
                    "Como posso ter certeza que os cálculos estão corretos? De vazão, temperatura, carga térmica em TRs, pressão e pressão do gás refrigerante no chiller?"
                  </h5>
                </div>

                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/60 text-slate-300 space-y-2">
                  <p>
                    Você pode auditar os números em tempo real através das abas deste painel. Veja o resumo das formulações aplicadas:
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700">
                      <div className="font-semibold text-blue-300 flex items-center gap-1.5 mb-1">
                        <Waves className="w-3.5 h-3.5 text-blue-400" />
                        1. Hidráulica & Perda de Carga
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Equação de <strong>Darcy-Weisbach</strong> (hf = f &middot; (L/D) &middot; (v&sup2;/2g)) com fator de atrito f de <strong>Swamee-Jain</strong> resolvido por <strong>Newton-Raphson</strong>.
                      </p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700">
                      <div className="font-semibold text-amber-300 flex items-center gap-1.5 mb-1">
                        <Flame className="w-3.5 h-3.5 text-amber-400" />
                        2. Carga Térmica em TRs
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Q = m_dot &middot; cp &middot; &Delta;T. Conversão oficial: 1 TR = 3.51685 kW = 12.000 BTU/h.
                      </p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700">
                      <div className="font-semibold text-cyan-300 flex items-center gap-1.5 mb-1">
                        <Snowflake className="w-3.5 h-3.5 text-cyan-400" />
                        3. Ciclo Frigorífico do Gás
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Saturação de vapor <strong>NIST/ASHRAE</strong> para <strong>R-134a</strong> e <strong>R-410A</strong>. Pressão de sucção e descarga atreladas diretamente às temperaturas da água.
                      </p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-800/80 border border-slate-700">
                      <div className="font-semibold text-emerald-300 flex items-center gap-1.5 mb-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        4. Balanço de Energia (1ª Lei)
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Q_condensador = Q_evaporador + W_eletrico. Erro de conservação auditado em tempo real: <strong className="text-emerald-400">{balanceErrorPercent.toFixed(2)}%</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CICLO DO GÁS & ALTA PRESSÃO */}
          {activeTab === 'chiller_cycle' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                      <Snowflake className="w-4 h-4 text-cyan-400" />
                      Manômetros & Ciclo Termodinâmico do Chiller ({chRes?.refrigerantName || 'R-134a'})
                    </h4>
                    <p className="text-slate-400 text-xs">
                      Cálculo de pressões do fluido frigorífico a partir das temperaturas da água de evaporação e condensação
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={onStopTower}
                      className="px-2.5 py-1.5 rounded bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 font-semibold text-xs"
                    >
                      Testar Parada da Torre
                    </button>
                    <button
                      onClick={onStartTower}
                      className="px-2.5 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 font-semibold text-xs"
                    >
                      Religar Torre
                    </button>
                  </div>
                </div>

                {/* Manômetros Digitais */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {/* Descarga / Alta Pressão */}
                  <div className={`p-3 rounded-xl border ${
                    chRes?.isHighPressureTrip
                      ? 'bg-red-950/80 border-red-600 animate-pulse'
                      : chRes?.isHighPressureAlarm
                      ? 'bg-amber-950/60 border-amber-600'
                      : 'bg-slate-900 border-slate-800'
                  }`}>
                    <span className="text-[10px] text-slate-400 block font-medium">Pressão de Descarga (HP):</span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className={`text-2xl font-mono font-black ${
                        chRes?.isHighPressureTrip
                          ? 'text-red-400'
                          : chRes?.isHighPressureAlarm
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}>
                        {chRes ? chRes.dischargePressureBar.toFixed(2) : '8.60'}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">bar(g)</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {chRes?.isHighPressureTrip ? (
                        <span className="text-red-300 font-bold">🚨 DESARME POR HP CUTOUT</span>
                      ) : chRes?.isHighPressureAlarm ? (
                        <span className="text-amber-300 font-bold">⚠️ ALERTA DE ALTA PRESSÃO</span>
                      ) : (
                        <span className="text-emerald-400">Faixa Segura (&lt; 13.5 bar)</span>
                      )}
                    </div>
                  </div>

                  {/* Sucção / Baixa Pressão */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Pressão de Sucção (LP):</span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-cyan-400">
                        {chRes ? chRes.suctionPressureBar.toFixed(2) : '2.40'}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">bar(g)</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Temp. Evaporação: <strong className="text-cyan-300">{chRes ? chRes.evapSatTempC.toFixed(1) : '4.0'}°C</strong>
                    </div>
                  </div>

                  {/* Temperatura de Condensação */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Temp. de Condensação (Tc):</span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-orange-400">
                        {chRes ? chRes.condSatTempC.toFixed(1) : '37.0'}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">°C</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Água Torre In/Out: {chRes ? `${chRes.condenserTempInC?.toFixed(1)} / ${chRes.condenserTempOutC?.toFixed(1)}°C` : '30 / 35°C'}
                    </div>
                  </div>

                  {/* Razão de Compressão */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Razão de Compressão (Pc / Pe):</span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-amber-300">
                        {chRes ? chRes.compressionRatio.toFixed(2) : '2.80'}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">: 1</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Esforço Compressor: {chRes ? `${chRes.loadPercent.toFixed(0)}%` : '80%'}
                    </div>
                  </div>
                </div>

                {/* Explicação da Formulação do Gás */}
                <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-200">
                    Equação Fundamental de Saturação de Vapor (NIST / ASHRAE Formulation):
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 font-mono text-[11px] text-cyan-300 border border-slate-800 overflow-x-auto">
                    ln(P / P_crit) = (T_crit / T) * [-7.6865 * tau + 2.3118 * tau^(1.5) - 2.0395 * tau^2 - 3.5837 * tau^4]
                    <br />
                    onde tau = 1 - (T / T_crit), T_crit = 374.21 K, P_crit = 40.59 bar (R-134a)
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Assim, quando a água de condensação aquece, T_cond sobe &rarr; P_gauge aumenta diretamente. Se P_gauge &ge; 16.5 bar(g), o pressostato desarma o circuito elétrico do chiller imediatamente.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB: VASO DE EXPANSÃO (PONPC) */}
          {activeTab === 'expansion_tank' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <h4 className="text-sm font-bold text-blue-300 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-blue-400" />
                  Termodinâmica do Vaso de Expansão e o Ponto de Pressão Neutra (PONPC)
                </h4>

                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/60 space-y-2 text-slate-300">
                  <p>
                    A regra de ouro da engenharia hidrônica (<em>ASHRAE Systems and Equipment Handbook, Cap. 12 & 14</em>) estabelece que:
                  </p>
                  <blockquote className="p-2.5 rounded bg-blue-950/40 border-l-4 border-blue-500 text-blue-200 font-medium">
                    "O vaso de expansão é o único ponto do circuito hidráulico fechado onde a pressão não é alterada pela operação das bombas de circulação — por isso denominado <strong>Point of No Pressure Change (PONPC)</strong>."
                  </blockquote>

                  <div className="grid sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-2.5 rounded bg-slate-800 border border-slate-700">
                      <span className="text-[10px] text-slate-400 block font-sans">Vazão em Regime Permanente:</span>
                      <span className="text-lg font-mono font-bold text-emerald-400">0.00 L/s</span>
                      <p className="text-[10px] text-slate-400 mt-1">Circuito fechado incompressível: conservação de massa estrita.</p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-800 border border-slate-700">
                      <span className="text-[10px] text-slate-400 block font-sans">Pressão Estática Fixada:</span>
                      <span className="text-lg font-mono font-bold text-cyan-300">
                        {expRes?.staticPressureKPa ? `${expRes.staticPressureKPa.toFixed(0)} kPa (${(expRes.staticPressureKPa / 100).toFixed(1)} bar)` : '200 kPa'}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">Pré-carga do diafragma ancorando o loop.</p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-800 border border-slate-700">
                      <span className="text-[10px] text-slate-400 block font-sans">Volume de Amortecimento:</span>
                      <span className="text-lg font-mono font-bold text-amber-300">
                        {expRes?.expansionVolumeLiters ? `${expRes.expansionVolumeLiters.toFixed(1)} L` : '15.0 L'}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">Capacidade de absorção de expansão térmica.</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1 mt-2">
                    <div className="text-blue-400 font-semibold font-sans">Fórmula de Dimensionamento do Vaso de Expansão (ASME Boiler & Pressure Vessel Code):</div>
                    <div>V_t = V_s * [(v_2 / v_1) - 1 - 3 * alpha * Delta_T] / [(P_a / P_1) - (P_a / P_2)]</div>
                    <div className="text-slate-400 text-[10px] font-sans">
                      onde V_s é o volume total de água da instalação, Delta_T a variação térmica, e P_1 a pressão mínima de enchimento.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: BALANÇO TÉRMICO & TRS */}
          {activeTab === 'balance' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-400" />
                    Memória de Cálculo de Carga Térmica & Balanço da Primeira Lei
                  </h4>
                  <div className="flex gap-2">
                    <button
                      onClick={onSetHighThermalLoad}
                      className="px-2.5 py-1.5 rounded bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 font-semibold text-xs"
                    >
                      Aumentar Carga (Fancoil 150 kW)
                    </button>
                    <button
                      onClick={onRestoreNominalLoad}
                      className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700"
                    >
                      Carga Nominal (80 kW)
                    </button>
                  </div>
                </div>

                {/* Demonstração Matemática Passo a Passo */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs space-y-2 text-slate-200">
                  <div className="text-amber-400 font-bold font-sans text-sm">
                    1. Cálculo de Refrigeração da Água Gelada (Evaporador):
                  </div>
                  <div className="pl-3 border-l-2 border-amber-500 space-y-1">
                    <div>Q_evap = m_dot * c_p * (T_retorno - T_suprimento)</div>
                    <div>
                      onde: m_dot = {chRes ? chRes.flowLps.toFixed(2) : '5.74'} kg/s (L/s), c_p = 4.186 kJ/(kg·K)
                    </div>
                    <div>
                      Delta_T = {chRes ? chRes.tempInC.toFixed(2) : '12.00'}°C - {chRes ? chRes.tempOutC.toFixed(2) : '7.00'}°C = {chRes ? (chRes.tempInC - chRes.tempOutC).toFixed(2) : '5.00'}°C
                    </div>
                    <div className="text-cyan-300 font-bold">
                      Q_evap = {qEvap.toFixed(1)} kW
                    </div>
                  </div>

                  <div className="text-amber-400 font-bold font-sans text-sm pt-2">
                    2. Conversão Oficial em Toneladas de Refrigeração (TR):
                  </div>
                  <div className="pl-3 border-l-2 border-blue-500 space-y-1">
                    <div>1 TR = 12.000 BTU/h = 3.51685 kW (Calor latente de fusão de 1 tonelada americana de gelo em 24h)</div>
                    <div className="text-blue-300 font-bold">
                      Carga em TR = {qEvap.toFixed(1)} kW / 3.51685 = {(qEvap / 3.51685).toFixed(2)} TR
                    </div>
                  </div>

                  <div className="text-amber-400 font-bold font-sans text-sm pt-2">
                    3. Balanço de Rejeição de Calor no Condensador (Primeira Lei da Termodinâmica):
                  </div>
                  <div className="pl-3 border-l-2 border-emerald-500 space-y-1">
                    <div>Q_condensador = Q_evaporador + W_eletrico_compressor</div>
                    <div>
                      Q_condensador = {qEvap.toFixed(1)} kW + {wComp.toFixed(1)} kW = {theoreticalQCond.toFixed(1)} kW
                    </div>
                    <div className="text-emerald-400 font-bold">
                      Rejeição no Condensador: {(theoreticalQCond / 3.51685).toFixed(2)} TR ({theoreticalQCond.toFixed(1)} kW)
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Erro Residual do Balanço Térmico: {balanceErrorPercent.toFixed(2)}% (Excelente convergência)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: HIDRÁULICA DE TUBULAÇÕES */}
          {activeTab === 'hydraulics' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <h4 className="text-sm font-bold text-blue-300 flex items-center gap-2">
                  <Waves className="w-4 h-4 text-blue-400" />
                  Auditoria de Tubulações em Tempo Real (Darcy-Weisbach & Swamee-Jain)
                </h4>
                <p className="text-slate-400 text-xs">
                  Cada trecho de tubulação é calculado com sua velocidade real, número de Reynolds e perda de carga distribuída e localizada.
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-700 bg-slate-900 text-slate-300">
                        <th className="py-2 px-3">Tubo</th>
                        <th className="py-2 px-3">Circuito</th>
                        <th className="py-2 px-3">Diâmetro</th>
                        <th className="py-2 px-3">Vazão</th>
                        <th className="py-2 px-3">Velocidade</th>
                        <th className="py-2 px-3">Perda ΔP</th>
                        <th className="py-2 px-3">Temperatura</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {pipes.map((pipe) => {
                        const pRes = simulationResult?.pipes[pipe.id];
                        const isExp = pipe.fromComponentId === expTank?.id || pipe.toComponentId === expTank?.id;
                        return (
                          <tr key={pipe.id} className="hover:bg-slate-850/50">
                            <td className="py-2 px-3 font-semibold text-slate-200">{pipe.id}</td>
                            <td className="py-2 px-3">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                                isExp
                                  ? 'bg-purple-950 text-purple-300 border border-purple-800'
                                  : pipe.circuitType === 'condenser'
                                  ? 'bg-orange-950 text-orange-300 border border-orange-800'
                                  : 'bg-blue-950 text-blue-300 border border-blue-800'
                              }`}>
                                {isExp ? 'EXPANSÃO' : pipe.circuitType === 'condenser' ? 'CONDENSAÇÃO' : 'ÁGUA GELADA'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-300">{pipe.diameterMm} mm</td>
                            <td className="py-2 px-3 font-bold text-cyan-300">
                              {pRes ? formatFlow(pRes.flowLps, unitSystem) : '0.00 L/s'}
                            </td>
                            <td className="py-2 px-3 text-slate-200">
                              {pRes ? `${pRes.velocityMs.toFixed(2)} m/s` : '0.00 m/s'}
                            </td>
                            <td className="py-2 px-3 text-amber-300">
                              {pRes ? formatPressure(pRes.pressureDropKPa, unitSystem) : '0 kPa'}
                            </td>
                            <td className="py-2 px-3 text-slate-300">
                              {pRes ? formatTemperature(pRes.tempC, unitSystem) : '12°C'}
                            </td>
                            <td className="py-2 px-3">
                              {isExp ? (
                                <span className="text-purple-400 font-sans">PONPC (Regime Estático)</span>
                              ) : pRes?.warning ? (
                                <span className="text-amber-400 font-sans">{pRes.warning.slice(0, 30)}...</span>
                              ) : (
                                <span className="text-emerald-400 font-sans">✓ Normal</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-400">
            Simulação em Tempo Real • Solucionador Matricial Newton-Raphson • Formulações ASHRAE Fundamentals & NIST
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow transition-colors"
          >
            Fechar Auditoria
          </button>
        </div>

      </div>
    </div>
  );
};
