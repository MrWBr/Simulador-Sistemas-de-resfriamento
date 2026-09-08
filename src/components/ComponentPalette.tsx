import React from 'react';
import {
  Box,
  CircleDot,
  Compass,
  CornerDownRight,
  Droplets,
  Layers,
  Lock,
  Plus,
  Radio,
  Sliders,
  Snowflake,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { ComponentType } from '../types';

interface ComponentPaletteProps {
  onAddComponent: (type: ComponentType) => void;
}

interface PaletteItem {
  type: ComponentType;
  title: string;
  category: 'primary' | 'terminal' | 'valves' | 'fittings';
  description: string;
  icon: React.ReactNode;
  badge: string;
}

const PALETTE_ITEMS: PaletteItem[] = [
  {
    type: 'cooling_tower',
    title: 'Torre de Resfriamento',
    category: 'primary',
    description: 'Rejeita o calor do condensador para a atmosfera via resfriamento evaporativo',
    icon: <Waves className="w-5 h-5 text-emerald-400" />,
    badge: '45 TR (160 kW)',
  },
  {
    type: 'chiller',
    title: 'Chiller (Evap. & Cond.)',
    category: 'primary',
    description: 'Gera água gelada a 7°C no evaporador e rejeita calor no condensador a 35°C',
    icon: <Snowflake className="w-5 h-5 text-cyan-400" />,
    badge: '34 TR (120 kW)',
  },
  {
    type: 'pump',
    title: 'Bomba Centrífuga (BAG / BAC)',
    category: 'primary',
    description: 'Fornece pressão hidráulica aos circuitos, com controle de rotação (VFD)',
    icon: <Zap className="w-5 h-5 text-amber-400" />,
    badge: '18 mca Head',
  },
  {
    type: 'fancoil',
    title: 'Fancoil / Serpentina UTA',
    category: 'terminal',
    description: 'Remove calor sensível/latente do ambiente, aquecendo a água de retorno',
    icon: <Wind className="w-5 h-5 text-indigo-400" />,
    badge: '10 a 20 TR',
  },
  {
    type: 'valve_manual',
    title: 'Válvula Manual de Bloqueio',
    category: 'valves',
    description: 'Válvula gaveta/esfera para isolar ramais na prática e testar parada de fluxo',
    icon: <Lock className="w-5 h-5 text-amber-400" />,
    badge: 'Bloqueio (0-100%)',
  },
  {
    type: 'valve_control',
    title: 'Válvula de Controle 2 Vias',
    category: 'valves',
    description: 'Modula a vazão (0-100%) para atender a demanda térmica do fancoil',
    icon: <Sliders className="w-5 h-5 text-emerald-400" />,
    badge: 'Kv 18 m³/h',
  },
  {
    type: 'valve_balancing',
    title: 'Válvula de Balanceamento',
    category: 'valves',
    description: 'Regulador estático com tomadas de pressão para balancear os ramais',
    icon: <CircleDot className="w-5 h-5 text-teal-400" />,
    badge: '0 a 4 voltas',
  },
  {
    type: 'expansion_tank',
    title: 'Tanque de Expansão',
    category: 'fittings',
    description: 'Absorve dilatações térmicas e fixa a pressão estática de referência (2,0 bar)',
    icon: <Droplets className="w-5 h-5 text-blue-400" />,
    badge: 'Ref. 200 kPa',
  },
  {
    type: 'header_supply',
    title: 'Barrilete / Distribuidor',
    category: 'fittings',
    description: 'Distribuidor ou coletor com entradas e saídas configuráveis (2 a 6 ramais)',
    icon: <Layers className="w-5 h-5 text-slate-300" />,
    badge: '2-6 Ramais',
  },
];

export const ComponentPalette: React.FC<ComponentPaletteProps> = ({ onAddComponent }) => {
  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 select-none overflow-y-auto">
      {/* Cabeçalho da Biblioteca */}
      <div className="p-3 border-b border-slate-800">
        <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Box className="w-4 h-4 text-blue-400" />
          Biblioteca de Equipamentos
        </h2>
        <p className="text-[11px] text-slate-400 mt-1">
          Clique no botão (+) para adicionar componentes ao esquema.
        </p>
      </div>

      {/* Lista de Itens */}
      <div className="p-2 space-y-1.5 flex-1">
        {PALETTE_ITEMS.map((item) => (
          <div
            key={item.type}
            id={`palette-item-${item.type}`}
            onClick={() => onAddComponent(item.type)}
            className="group p-2.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 hover:border-blue-500/50 cursor-pointer transition-all hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-slate-900 border border-slate-700/80 group-hover:border-blue-500/30">
                  {item.icon}
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-200 group-hover:text-blue-300 transition-colors">
                    {item.title}
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">{item.badge}</span>
                </div>
              </div>
              <button
                className="w-5 h-5 rounded flex items-center justify-center text-slate-400 group-hover:text-blue-400 group-hover:bg-blue-900/30 transition-colors"
                title="Inserir no Canvas"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>

      {/* Instruções de Conexão com Linhas Retas & Point Lock */}
      <div className="p-3 m-2 rounded-lg bg-blue-950/40 border border-blue-800/40 text-[11px] text-blue-300/90 leading-relaxed">
        <div className="font-semibold flex items-center gap-1.5 mb-1 text-blue-200">
          <CornerDownRight className="w-3.5 h-3.5 text-blue-400" />
          Conexões com Point Lock
        </div>
        Clique e arraste a partir de qualquer ponto circular colorido na caixa de um equipamento até outro ponto. As linhas retas se prendem automaticamente com trava pontual (point lock magnético).
      </div>
    </aside>
  );
};
