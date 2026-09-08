import React from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CornerDownRight,
  Droplets,
  Flame,
  HelpCircle,
  Sliders,
  Snowflake,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Cabeçalho */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Simulador Hidrônico HVAC — Guia de Engenharia
              </h3>
              <p className="text-xs text-slate-400">
                Princípios Físicos, Dimensionamento de Tubulações, Rejeição de Calor & Operação
              </p>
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
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-300 leading-relaxed">
          {/* Seção 1: Como Usar */}
          <div>
            <h4 className="text-sm font-semibold text-blue-300 flex items-center gap-2 mb-2">
              <CornerDownRight className="w-4 h-4 text-blue-400" />
              Como Montar e Conectar os Circuitos (Point Lock)
            </h4>
            <div className="grid md:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700">
                <div className="font-semibold text-slate-100 mb-1">1. Posicionar Equipamentos</div>
                <p className="text-slate-400">
                  Adicione Chillers, Bombas, Torres de Resfriamento, Fancoils ou Válvulas a partir da biblioteca lateral no canvas.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700">
                <div className="font-semibold text-slate-100 mb-1">2. Tubulações Retas (Point Lock)</div>
                <p className="text-slate-400">
                  Passe o mouse sobre qualquer ponto de conexão, clique e arraste a linha reta até o nó do outro equipamento. O alinhamento magnético trava o ponto perfeitamente.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700">
                <div className="font-semibold text-slate-100 mb-1">3. Simulação Dinâmica</div>
                <p className="text-slate-400">
                  Clique em tubulações para alterar diâmetro (DN25 a DN200) ou nas bombas/válvulas para variar a rotação e verificar as vazões e pressões em tempo real.
                </p>
              </div>
            </div>
          </div>

          {/* Seção 2: Hidráulica & Darcy-Weisbach */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-blue-300 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-blue-400" />
              Física de Escoamento & Equação de Darcy-Weisbach
            </h4>
            <p className="text-slate-400">
              O motor hidráulico calcula as perdas de carga distribuídas e localizadas através da equação rigorosa de{' '}
              <strong className="text-slate-200">Darcy-Weisbach</strong> com fator de atrito de Swamee-Jain:
            </p>
            <div className="p-3 rounded-lg bg-slate-950 font-mono text-[11px] text-blue-300 border border-slate-800">
              ΔP_atrito = f · (L / D) · (ρ · v² / 2) + Σ K_acessórios · (ρ · v² / 2)
            </div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>
                <strong className="text-emerald-400">Velocidade Recomendada (0,8 a 2,2 m/s):</strong> Faixa padrão de projeto ASHRAE / NBR 16401. Mantém as perdas entre 200 e 400 Pa/m.
              </li>
              <li>
                <strong className="text-red-400">Velocidade Excessiva (&gt; 2,5 m/s):</strong> Causa erosão nas paredes dos tubos, ruído acústico e alto consumo de bombeamento.
              </li>
              <li>
                <strong className="text-amber-400">Velocidade Insuficiente (&lt; 0,5 m/s):</strong> Risco de acúmulo de bolsas de ar e sedimentação nos ramais.
              </li>
            </ul>
          </div>

          {/* Seção 3: Balanço Térmico & Refrigeração */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-blue-300 flex items-center gap-2">
              <Snowflake className="w-4 h-4 text-cyan-400" />
              Balanço Térmico de Água Gelada
            </h4>
            <p className="text-slate-400">
              A transferência de calor e carga térmica atendida é governada pela equação da energia sensível:
            </p>
            <div className="p-3 rounded-lg bg-slate-950 font-mono text-[11px] text-cyan-300 border border-slate-800">
              Q_resfriamento (kW) = ṁ · Cp · ΔT = Vazão (L/s) · 4,186 kJ/(kg·K) · (T_retorno - T_ida)
            </div>
            <p className="text-slate-400">
              O regime padrão de projeto opera com <strong className="text-slate-200">7,0 °C</strong> no suprimento e <strong className="text-slate-200">12,0 °C</strong> no retorno de água gelada, gerando um <strong className="text-slate-200">ΔT de 5,0 °C</strong>.
            </p>
          </div>

          {/* Seção 4: Linha de Condensação & Torre de Resfriamento */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-orange-300 flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-400" />
              Circuito de Condensação & Rejeição de Calor
            </h4>
            <p className="text-slate-400">
              O calor total que deve ser rejeitado para a atmosfera através da torre de resfriamento é a soma da carga térmica extraída do edifício mais a potência elétrica consumida pelo compressor do chiller:
            </p>
            <div className="p-3 rounded-lg bg-slate-950 font-mono text-[11px] text-orange-300 border border-slate-800">
              Q_condensação = Q_evaporador + W_compressor = Q_evap · (1 + 1 / COP)
            </div>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>
                <strong className="text-orange-400">Água Quente do Condensador (~35 °C):</strong> Sai do feixe do condensador e segue pela tubulação para o topo da torre de resfriamento.
              </li>
              <li>
                <strong className="text-emerald-400">Resfriamento Evaporativo na Torre:</strong> A água é pulverizada sobre o enchimento enquanto ventiladores forçam a circulação de ar ambiente.
              </li>
              <li>
                <strong className="text-emerald-400">Aproximação (Approach):</strong> A temperatura da água na bacia da torre aproxima-se da temperatura de bulbo úmido do ar (T_saída = T_bu + Approach, aprox. 24°C + 4°C = 28°C a 29°C).
              </li>
              <li>
                <strong className="text-blue-400">Bomba de Água de Condensação (BAC):</strong> Recircula a água arrefecida da bacia da torre de volta para o condensador do chiller.
              </li>
            </ul>
          </div>

          {/* Seção 5: Síndrome do Baixo Delta-T */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Desacoplamento Primário-Secundário & Síndrome do Baixo ΔT
            </h4>
            <p className="text-slate-400">
              Em sistemas com circuito primário constante e secundário variável:
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-400">
              <li>
                O <strong className="text-slate-200">Circuito Primário</strong> mantém a vazão mínima de segurança nos evaporadores dos chillers.
              </li>
              <li>
                A <strong className="text-slate-200">Ponte Desacopladora (Decoupler)</strong> equaliza os fluxos quando a demanda dos fancoils diminui.
              </li>
              <li>
                <strong className="text-amber-400">Síndrome do Baixo ΔT:</strong> Ocorre quando válvulas de duas vias sobredimensionadas ou bypasses excessivos fazem a água fria retornar a 9°C em vez de 12°C, sobrecarregando o sistema e diminuindo o COP.
              </li>
            </ul>
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/80 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-slate-100 text-xs font-medium transition-colors cursor-pointer"
          >
            Entendido, voltar ao simulador
          </button>
        </div>
      </div>
    </div>
  );
};
