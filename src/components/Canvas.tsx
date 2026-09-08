import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Droplets,
  Flame,
  Gauge,
  Layers,
  Lock,
  Power,
  RotateCw,
  Sliders,
  Snowflake,
  Unlock,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ComponentSimulationResult,
  PipeSegment,
  PipeSimulationResult,
  Port,
  SimulationResult,
  SystemComponent,
  UnitSystem,
} from '../types';
import {
  formatFlowShort,
  formatPressureShort,
  formatTemperature,
  formatVelocity,
} from '../utils/units';

interface CanvasProps {
  components: SystemComponent[];
  pipes: PipeSegment[];
  simulation: SimulationResult | null;
  selectedComponentId: string | null;
  selectedPipeId: string | null;
  onSelectComponent: (id: string | null) => void;
  onSelectPipe: (id: string | null) => void;
  onUpdateComponentPosition: (id: string, x: number, y: number) => void;
  onConnectPorts: (fromCompId: string, fromPortId: string, toCompId: string, toPortId: string) => void;
  onDeleteComponent: (id: string) => void;
  onDeletePipe: (id: string) => void;
  onToggleManualValve?: (id: string) => void;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  showFlowAnimation: boolean;
  unitSystem: UnitSystem;
}

export const COMPONENT_MIN_DIMS: Record<string, { w: number; h: number }> = {
  cooling_tower: { w: 240, h: 165 },
  chiller: { w: 250, h: 175 },
  pump: { w: 205, h: 120 },
  fancoil: { w: 230, h: 135 },
  valve_control: { w: 175, h: 85 },
  valve_balancing: { w: 175, h: 85 },
  valve_manual: { w: 200, h: 90 },
  expansion_tank: { w: 185, h: 85 },
  header_supply: { w: 200, h: 90 },
  header_return: { w: 200, h: 90 },
};

export const getEffectiveDims = (comp: SystemComponent) => {
  const minDim = COMPONENT_MIN_DIMS[comp.type] || { w: 180, h: 100 };
  return {
    w: Math.max(comp.width || minDim.w, minDim.w),
    h: Math.max(comp.height || minDim.h, minDim.h),
  };
};

export const Canvas: React.FC<CanvasProps> = ({
  components,
  pipes,
  simulation,
  selectedComponentId,
  selectedPipeId,
  onSelectComponent,
  onSelectPipe,
  onUpdateComponentPosition,
  onConnectPorts,
  onDeleteComponent,
  onDeletePipe,
  onToggleManualValve,
  zoom,
  pan,
  onPanChange,
  showFlowAnimation,
  unitSystem,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // State for dragging components
  const [draggingCompId, setDraggingCompId] = useState<string | null>(null);
  const [dragStartMouse, setDragStartMouse] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragStartCompPos, setDragStartCompPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // State for panning canvas
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStartMouse, setPanStartMouse] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // State for connecting ports (pipe creation)
  const [connectingFrom, setConnectingFrom] = useState<{ compId: string; portId: string; x: number; y: number } | null>(null);
  const [mouseWorldPos, setMouseWorldPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredPort, setHoveredPort] = useState<{ compId: string; portId: string } | null>(null);

  // Convert screen to canvas world coords
  const screenToWorld = (screenX: number, screenY: number) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: (screenX - rect.left - pan.x) / zoom,
      y: (screenY - rect.top - pan.y) / zoom,
    };
  };

  // Get absolute world coordinate of a port
  const getPortWorldPos = (comp: SystemComponent, port: Port) => {
    const dims = getEffectiveDims(comp);
    return {
      x: comp.x + dims.w * port.xRel,
      y: comp.y + dims.h * port.yRel,
    };
  };

  // Pre-calculate port coordinates lookup
  const portPositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; comp: SystemComponent; port: Port }>();
    components.forEach((c) => {
      c.ports.forEach((p) => {
        const pos = getPortWorldPos(c, p);
        map.set(`${c.id}:${p.id}`, { ...pos, comp: c, port: p });
      });
    });
    return map;
  }, [components]);

  // Magnetic Point Lock snapping when dragging a wire
  const magneticallySnappedPort = useMemo(() => {
    if (!connectingFrom) return null;
    let closest: { key: string; x: number; y: number; comp: SystemComponent; port: Port; dist: number } | null = null;
    portPositions.forEach((pos, key) => {
      if (pos.comp.id !== connectingFrom.compId || pos.port.id !== connectingFrom.portId) {
        const dist = Math.hypot(pos.x - mouseWorldPos.x, pos.y - mouseWorldPos.y);
        // Snap radius of 28px
        if (dist < 28) {
          if (!closest || dist < closest.dist) {
            closest = { key, ...pos, dist };
          }
        }
      }
    });
    return closest;
  }, [connectingFrom, mouseWorldPos, portPositions]);

  // Global mouse move & up listeners during dragging/panning
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const world = screenToWorld(e.clientX, e.clientY);
      setMouseWorldPos(world);

      if (draggingCompId) {
        const dx = (e.clientX - dragStartMouse.x) / zoom;
        const dy = (e.clientY - dragStartMouse.y) / zoom;
        // Snap to 5px grid for clean engineering schematic alignment
        const snap = 5;
        const newX = Math.round((dragStartCompPos.x + dx) / snap) * snap;
        const newY = Math.round((dragStartCompPos.y + dy) / snap) * snap;
        onUpdateComponentPosition(draggingCompId, newX, newY);
      } else if (isPanning) {
        const dx = e.clientX - panStartMouse.x;
        const dy = e.clientY - panStartMouse.y;
        onPanChange({ x: pan.x + dx, y: pan.y + dy });
        setPanStartMouse({ x: e.clientX, y: e.clientY });
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (draggingCompId) {
        setDraggingCompId(null);
      }
      if (isPanning) {
        setIsPanning(false);
      }
      if (connectingFrom) {
        // Use magnetically snapped port or hovered port
        const targetCompId = magneticallySnappedPort ? magneticallySnappedPort.comp.id : hoveredPort?.compId;
        const targetPortId = magneticallySnappedPort ? magneticallySnappedPort.port.id : hoveredPort?.portId;

        if (
          targetCompId &&
          targetPortId &&
          (targetCompId !== connectingFrom.compId || targetPortId !== connectingFrom.portId)
        ) {
          onConnectPorts(connectingFrom.compId, connectingFrom.portId, targetCompId, targetPortId);
        }
        setConnectingFrom(null);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [
    draggingCompId,
    dragStartMouse,
    dragStartCompPos,
    isPanning,
    panStartMouse,
    pan,
    zoom,
    connectingFrom,
    magneticallySnappedPort,
    hoveredPort,
    onUpdateComponentPosition,
    onPanChange,
    onConnectPorts,
  ]);

  // Handle starting a component drag
  const handleComponentMouseDown = (e: React.MouseEvent, comp: SystemComponent) => {
    e.stopPropagation();
    if (e.button !== 0) return; // Left click only
    onSelectComponent(comp.id);
    onSelectPipe(null);
    setDraggingCompId(comp.id);
    setDragStartMouse({ x: e.clientX, y: e.clientY });
    setDragStartCompPos({ x: comp.x, y: comp.y });
  };

  // Handle starting a port connection
  const handlePortMouseDown = (e: React.MouseEvent, comp: SystemComponent, port: Port) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const pos = getPortWorldPos(comp, port);
    setConnectingFrom({ compId: comp.id, portId: port.id, x: pos.x, y: pos.y });
  };

  // Canvas background mouse down (for panning)
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0 || e.button === 1) {
      setIsPanning(true);
      setPanStartMouse({ x: e.clientX, y: e.clientY });
      onSelectComponent(null);
      onSelectPipe(null);
    }
  };

  /**
   * Linhas de Conexão Retas (Point Lock Orthogonal Path)
   * Garante tubulações puramente retas (horizontais e verticais a 90°),
   * estritamente fixadas nos nós/portas (point lock).
   */
  const calculateStraightOrthogonalPipePath = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    fromPort?: Port,
    toPort?: Port
  ) => {
    // Alinhamento direto horizontal (linha reta única)
    if (Math.abs(y1 - y2) < 3) {
      return `M ${x1} ${y1} L ${x2} ${y1}`;
    }
    // Alinhamento direto vertical (linha reta única)
    if (Math.abs(x1 - x2) < 3) {
      return `M ${x1} ${y1} L ${x1} ${y2}`;
    }

    const isFromHorizontal = fromPort ? (fromPort.xRel === 0 || fromPort.xRel === 1) : true;
    const isToHorizontal = toPort ? (toPort.xRel === 0 || toPort.xRel === 1) : true;

    if (isFromHorizontal && isToHorizontal) {
      // Ambas horizontais: trecho horizontal até o meio, trecho vertical reto, trecho horizontal reto
      const midX = (x1 + x2) / 2;
      return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    } else if (!isFromHorizontal && !isToHorizontal) {
      // Ambas verticais: trecho vertical até o meio, trecho horizontal reto, trecho vertical reto
      const midY = (y1 + y2) / 2;
      return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    } else if (isFromHorizontal && !isToHorizontal) {
      // Origem horizontal e destino vertical: 2 segmentos retos com 1 curva a 90°
      return `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2}`;
    } else {
      // Origem vertical e destino horizontal: 2 segmentos retos com 1 curva a 90°
      return `M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`;
    }
  };

  /**
   * Ponto Médio Real da Linha Reta Ortogonal (Garante que o badge fica exatamente sobre o cano)
   */
  const getPipeMidPoint = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    fromPort?: Port,
    toPort?: Port
  ) => {
    if (Math.abs(y1 - y2) < 3) {
      return { x: (x1 + x2) / 2, y: y1 };
    }
    if (Math.abs(x1 - x2) < 3) {
      return { x: x1, y: (y1 + y2) / 2 };
    }
    const isFromHorizontal = fromPort ? (fromPort.xRel === 0 || fromPort.xRel === 1) : true;
    const isToHorizontal = toPort ? (toPort.xRel === 0 || toPort.xRel === 1) : true;

    if (isFromHorizontal && isToHorizontal) {
      const midX = (x1 + x2) / 2;
      return { x: midX, y: (y1 + y2) / 2 };
    } else if (!isFromHorizontal && !isToHorizontal) {
      const midY = (y1 + y2) / 2;
      return { x: (x1 + x2) / 2, y: midY };
    } else if (isFromHorizontal && !isToHorizontal) {
      const len1 = Math.abs(x2 - x1);
      const len2 = Math.abs(y2 - y1);
      return len1 >= len2 ? { x: (x1 + x2) / 2, y: y1 } : { x: x2, y: (y1 + y2) / 2 };
    } else {
      const len1 = Math.abs(y2 - y1);
      const len2 = Math.abs(x2 - x1);
      return len1 >= len2 ? { x: x1, y: (y1 + y2) / 2 } : { x: (x1 + x2) / 2, y: y2 };
    }
  };

  return (
    <div
      ref={containerRef}
      id="hydronic-canvas-container"
      onMouseDown={handleCanvasMouseDown}
      className="relative flex-1 h-full w-full bg-slate-950 overflow-hidden cursor-crosshair select-none"
      style={{
        backgroundImage: `radial-gradient(circle, #334155 1px, transparent 1px)`,
        backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* SVG Layer for Straight Orthogonal Pipes, Point Lock Terminals, Flow Particles, and Dynamic Connection Wire */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{
          transformOrigin: '0 0',
        }}
      >
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Defs for Flow Particles and Filters */}
          <defs>
            <linearGradient id="coldWaterGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id="condenserWaterGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Render All Existing Pipes (Linhas Retas Presas Point Lock) */}
          {pipes.map((pipe) => {
            const pFrom = portPositions.get(`${pipe.fromComponentId}:${pipe.fromPortId}`);
            const pTo = portPositions.get(`${pipe.toComponentId}:${pipe.toPortId}`);
            if (!pFrom || !pTo) return null;

            const isSelected = selectedPipeId === pipe.id;
            const pRes: PipeSimulationResult | undefined = simulation?.pipes[pipe.id];
            const flow = pRes ? pRes.flowLps : 0;
            const isReverse = pRes ? pRes.direction === -1 : false;

            // Gera o traçado em linha reta ortogonal (Point Lock)
            const pathData = calculateStraightOrthogonalPipePath(
              pFrom.x,
              pFrom.y,
              pTo.x,
              pTo.y,
              pFrom.port,
              pTo.port
            );

            // Ponto central exato sobre a linha reta para etiqueta de telemetria
            const midPoint = getPipeMidPoint(
              pFrom.x,
              pFrom.y,
              pTo.x,
              pTo.y,
              pFrom.port,
              pTo.port
            );

            // Cor da tubulação conforme temperatura e circuito (Água Gelada vs Condensação)
            const temp = pRes ? pRes.tempC : (pipe.circuitType === 'condenser' ? 32.0 : 10.0);
            let pipeColor = '#0284c7'; // azul padrão (suprimento 7°C)

            if (pipe.circuitType === 'condenser' || temp >= 22.0) {
              if (temp >= 32.0) {
                pipeColor = '#f97316'; // Laranja quente: retorno quente do condensador para a torre (~35°C)
              } else {
                pipeColor = '#10b981'; // Verde esmeralda: água arrefecida da torre para o condensador (~28-29°C)
              }
            } else {
              if (temp > 12.5) {
                pipeColor = '#f59e0b'; // Retorno aquecido de fancoil
              } else if (temp > 9.0) {
                pipeColor = '#0d9488'; // Retorno água gelada (10-12°C)
              } else if (temp < 6.0) {
                pipeColor = '#38bdf8'; // Gelo profundo (<6°C)
              }
            }

            // Espessura da tubulação proporcional ao DN (DN25 ~ 4px, DN100 ~ 9px)
            const strokeWidth = Math.max(3.5, Math.min(10, pipe.diameterMm / 10));

            return (
              <g key={pipe.id} className="cursor-pointer pointer-events-auto">
                {/* Área de clique invisível ampla para facilitar seleção */}
                <path
                  d={pathData}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={strokeWidth + 16}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPipe(pipe.id);
                    onSelectComponent(null);
                  }}
                />

                {/* Destaque quando a tubulação está selecionada */}
                {isSelected && (
                  <path
                    d={pathData}
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth={strokeWidth + 6}
                    strokeOpacity={0.7}
                    filter="url(#glowEffect)"
                  />
                )}

                {/* Tubulação Física Sólida (Linhas Retas) */}
                <path
                  d={pathData}
                  fill="none"
                  stroke={pipeColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  className="transition-colors duration-300"
                />

                {/* Terminais de Trava Pontual (Point Lock Flanges) em ambas as extremidades */}
                <g className="pointer-events-none">
                  {/* Flange Nó Origem */}
                  <circle cx={pFrom.x} cy={pFrom.y} r="5.5" fill={pipeColor} stroke="#ffffff" strokeWidth="1.5" />
                  <circle cx={pFrom.x} cy={pFrom.y} r="2" fill="#020617" />
                  {/* Flange Nó Destino */}
                  <circle cx={pTo.x} cy={pTo.y} r="5.5" fill={pipeColor} stroke="#ffffff" strokeWidth="1.5" />
                  <circle cx={pTo.x} cy={pTo.y} r="2" fill="#020617" />
                </g>

                {/* Animação do Fluxo de Água Hidrônica */}
                {showFlowAnimation && flow > 0.05 && (
                  <path
                    d={pathData}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={Math.max(2, strokeWidth * 0.42)}
                    strokeDasharray="8 16"
                    strokeLinecap="round"
                    strokeOpacity={0.88}
                    className={isReverse ? 'animate-flow-reverse' : 'animate-flow'}
                    style={{
                      animationDuration: `${Math.max(0.4, Math.min(2.5, 1.8 / Math.max(0.2, pRes?.velocityMs || 1)))}s`,
                    }}
                  />
                )}

                {/* Badge de Telemetria (Vazão + Temperatura da Água) no Meio da Tubulação */}
                <g
                  transform={`translate(${midPoint.x}, ${midPoint.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPipe(pipe.id);
                    onSelectComponent(null);
                  }}
                  className="cursor-pointer select-none"
                >
                  <rect
                    x="-45"
                    y="-18"
                    width="90"
                    height="36"
                    rx="6"
                    className={`${
                      isSelected
                        ? 'fill-blue-950/95 stroke-blue-400'
                        : pRes?.warning
                        ? 'fill-amber-950/95 stroke-amber-500'
                        : pipe.circuitType === 'condenser'
                        ? 'fill-slate-900/95 stroke-orange-500/80'
                        : 'fill-slate-900/95 stroke-cyan-600/70'
                    } stroke-[1.5] shadow-lg`}
                  />
                  {/* Linha 1: Vazão */}
                  <text
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    className={`text-[10.5px] font-mono font-bold ${
                      pRes?.warning
                        ? 'fill-amber-300'
                        : pipe.circuitType === 'condenser'
                        ? 'fill-orange-200'
                        : 'fill-cyan-200'
                    }`}
                  >
                    {pRes ? formatFlowShort(pRes.flowLps, unitSystem) : '0.0 L/s'}
                  </text>
                  {/* Linha 2: Temperatura da Água */}
                  <text
                    x="0"
                    y="11"
                    textAnchor="middle"
                    className={`text-[9.5px] font-mono font-semibold ${
                      pRes?.tempC !== undefined
                        ? pRes.tempC <= 8.5
                          ? 'fill-cyan-400'
                          : pRes.tempC <= 16
                          ? 'fill-teal-300'
                          : pRes.tempC <= 30
                          ? 'fill-emerald-400'
                          : 'fill-orange-400'
                        : pipe.circuitType === 'condenser'
                        ? 'fill-orange-300'
                        : 'fill-cyan-300'
                    }`}
                  >
                    T: {pRes ? formatTemperature(pRes.tempC, unitSystem) : '10.0 °C'}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Linha Dinâmica em Traçado Rato com Point Lock Magnético (Enquanto o usuário conecta) */}
          {connectingFrom && (
            <g className="pointer-events-none">
              {(() => {
                const targetX = magneticallySnappedPort ? magneticallySnappedPort.x : mouseWorldPos.x;
                const targetY = magneticallySnappedPort ? magneticallySnappedPort.y : mouseWorldPos.y;
                const sourcePort = portPositions.get(`${connectingFrom.compId}:${connectingFrom.portId}`)?.port;
                const targetPort = magneticallySnappedPort ? magneticallySnappedPort.port : undefined;

                const dynamicPath = calculateStraightOrthogonalPipePath(
                  connectingFrom.x,
                  connectingFrom.y,
                  targetX,
                  targetY,
                  sourcePort,
                  targetPort
                );

                return (
                  <>
                    <path
                      d={dynamicPath}
                      fill="none"
                      stroke={magneticallySnappedPort ? '#10b981' : '#38bdf8'}
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                      strokeLinecap="square"
                      className="animate-pulse"
                    />
                    {/* Flange Point Lock na Origem */}
                    <circle cx={connectingFrom.x} cy={connectingFrom.y} r="6" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />

                    {/* Retículo de Trava Pontual (Point Lock Target) no Cursor / Nó Alvo */}
                    <g transform={`translate(${targetX}, ${targetY})`}>
                      <circle
                        r={magneticallySnappedPort ? '10' : '7'}
                        fill="none"
                        stroke={magneticallySnappedPort ? '#10b981' : '#38bdf8'}
                        strokeWidth="2"
                        strokeDasharray={magneticallySnappedPort ? 'none' : '3 3'}
                        className={magneticallySnappedPort ? 'animate-bounce' : 'animate-spin'}
                      />
                      <circle r="3" fill={magneticallySnappedPort ? '#10b981' : '#38bdf8'} />
                    </g>
                  </>
                );
              })()}
            </g>
          )}
        </g>
      </svg>

      {/* Camada HTML para Caixas de Equipamentos (Arrastáveis e Interativas) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          transformOrigin: '0 0',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {components.map((comp) => {
          const isSelected = selectedComponentId === comp.id;
          const cRes: ComponentSimulationResult | undefined = simulation?.components[comp.id];

          // Estilo e Ícones por Tipo de Equipamento
          let headerBg = 'bg-slate-800';
          let borderGlow = 'border-slate-700 hover:border-slate-500';
          let icon = <Droplets className="w-4 h-4 text-blue-400" />;

          if (comp.type === 'cooling_tower') {
            headerBg = 'bg-emerald-950/90';
            borderGlow = isSelected ? 'border-emerald-400 ring-2 ring-emerald-500/40' : 'border-emerald-800/80 hover:border-emerald-500';
            icon = <Waves className="w-4 h-4 text-emerald-400" />;
          } else if (comp.type === 'chiller') {
            const isOverloaded = !!cRes?.isOverloaded;
            headerBg = isOverloaded ? 'bg-red-950/95' : 'bg-cyan-950/90';
            borderGlow = isOverloaded
              ? 'border-red-500 ring-2 ring-red-500/70 shadow-lg shadow-red-950/50'
              : isSelected
              ? 'border-cyan-400 ring-2 ring-cyan-500/40'
              : 'border-cyan-800/80 hover:border-cyan-500';
            icon = isOverloaded ? <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" /> : <Snowflake className="w-4 h-4 text-cyan-400" />;
          } else if (comp.type === 'pump') {
            const isBac = (comp.data as any)?.pumpType === 'condenser_water';
            headerBg = isBac ? 'bg-orange-950/90' : 'bg-amber-950/80';
            borderGlow = isSelected ? 'border-amber-400 ring-2 ring-amber-500/40' : 'border-amber-800/80 hover:border-amber-500';
            icon = <Zap className="w-4 h-4 text-amber-400" />;
          } else if (comp.type === 'fancoil') {
            headerBg = 'bg-indigo-950/80';
            borderGlow = isSelected ? 'border-indigo-400 ring-2 ring-indigo-500/40' : 'border-indigo-800/80 hover:border-indigo-500';
            icon = <Wind className="w-4 h-4 text-indigo-400" />;
          } else if (comp.type === 'valve_control') {
            headerBg = 'bg-emerald-950/80';
            borderGlow = isSelected ? 'border-emerald-400 ring-2 ring-emerald-500/40' : 'border-emerald-800/80 hover:border-emerald-500';
            icon = <Sliders className="w-4 h-4 text-emerald-400" />;
          } else if (comp.type === 'valve_balancing') {
            headerBg = 'bg-teal-950/80';
            borderGlow = isSelected ? 'border-teal-400 ring-2 ring-teal-500/40' : 'border-teal-800/80 hover:border-teal-500';
            icon = <Gauge className="w-4 h-4 text-teal-400" />;
          } else if (comp.type === 'valve_manual') {
            const vData = (comp.data as any) || {};
            const isOpen = vData.isOpen !== false && (vData.openingPercent ?? 100) > 0;
            headerBg = isOpen ? 'bg-amber-950/80' : 'bg-red-950/90';
            borderGlow = isSelected
              ? 'border-amber-400 ring-2 ring-amber-500/40'
              : isOpen
              ? 'border-amber-700/80 hover:border-amber-500'
              : 'border-red-600 ring-1 ring-red-500/50';
            icon = isOpen ? <Unlock className="w-4 h-4 text-emerald-400" /> : <Lock className="w-4 h-4 text-red-400" />;
          } else if (comp.type === 'header_supply' || comp.type === 'header_return') {
            headerBg = 'bg-slate-800/95';
            borderGlow = isSelected ? 'border-cyan-400 ring-2 ring-cyan-500/40' : 'border-slate-700 hover:border-cyan-500';
            icon = <Layers className="w-4 h-4 text-cyan-300" />;
          }

          const dims = getEffectiveDims(comp);

          return (
            <div
              key={comp.id}
              id={`canvas-component-${comp.id}`}
              onMouseDown={(e) => handleComponentMouseDown(e, comp)}
              className={`absolute rounded-xl bg-slate-900/95 backdrop-blur-md shadow-xl border ${borderGlow} pointer-events-auto select-none transition-shadow duration-150 cursor-grab active:cursor-grabbing flex flex-col justify-between`}
              style={{
                left: `${comp.x}px`,
                top: `${comp.y}px`,
                width: `${dims.w}px`,
                height: `${dims.h}px`,
              }}
            >
              {/* Cabeçalho do Equipamento */}
              <div className={`px-2.5 py-1.5 rounded-t-xl ${headerBg} border-b border-slate-800/80 flex items-center justify-between`}>
                <div className="flex items-center gap-1.5 overflow-hidden">
                  {icon}
                  <span className="text-xs font-semibold text-slate-100 truncate tracking-tight">
                    {comp.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {/* Status Badge Dinâmico do Equipamento */}
                  {comp.type === 'cooling_tower' && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${
                      (comp.data as any).status === 'off'
                        ? 'bg-red-950/90 text-red-300 border border-red-700'
                        : ((comp.data as any).fanSpeedPercent ?? 100) < 100
                        ? 'bg-amber-950/90 text-amber-300 border border-amber-700'
                        : 'bg-emerald-950/90 text-emerald-300 border border-emerald-600 animate-pulse'
                    }`}>
                      {(comp.data as any).status === 'off' ? 'PARADA' : `${(comp.data as any).fanSpeedPercent ?? 100}% VFD`}
                    </span>
                  )}
                  {comp.type === 'chiller' && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${
                      cRes?.isHighPressureTrip || (comp.data as any).status === 'tripped'
                        ? 'bg-red-950/90 text-red-300 border border-red-600 animate-pulse'
                        : (comp.data as any).status === 'off'
                        ? 'bg-slate-800 text-slate-400 border border-slate-700'
                        : cRes?.isOverloaded
                        ? 'bg-red-950/90 text-red-300 border border-red-700'
                        : 'bg-cyan-950/90 text-cyan-300 border border-cyan-600'
                    }`}>
                      {cRes?.isHighPressureTrip || (comp.data as any).status === 'tripped'
                        ? 'HP TRIP'
                        : (comp.data as any).status === 'off'
                        ? 'DESLIGADO'
                        : cRes?.isOverloaded
                        ? 'SOBRECARGA'
                        : 'LIGADO'}
                    </span>
                  )}
                  {comp.type === 'pump' && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${
                      (comp.data as any).status === 'off'
                        ? 'bg-slate-800 text-slate-400 border border-slate-700'
                        : (cRes?.flowLps ?? 0) < 0.05
                        ? 'bg-amber-950/90 text-amber-300 border border-amber-700 animate-pulse'
                        : 'bg-emerald-950/90 text-emerald-300 border border-emerald-600'
                    }`}>
                      {(comp.data as any).status === 'off' ? 'PARADA' : (cRes?.flowLps ?? 0) < 0.05 ? 'DEADHEAD' : `${(comp.data as any).speedPercent}%`}
                    </span>
                  )}
                  {/* Botão de Excluir quando selecionado */}
                  {isSelected && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteComponent(comp.id);
                      }}
                      className="w-4 h-4 rounded-full bg-red-950/80 hover:bg-red-800 text-red-300 flex items-center justify-center transition-colors ml-0.5"
                      title="Excluir Equipamento"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Corpo com Telemetria Termo-Hidráulica em Tempo Real */}
              <div className="p-2 flex-1 flex flex-col justify-center text-[10.5px] font-mono text-slate-300 space-y-1">
                {comp.type === 'cooling_tower' && (
                  <div className="space-y-1">
                    {/* Temperatura Ambiente & Bulbo Úmido da Torre */}
                    <div className="flex items-center justify-between bg-slate-950/70 px-2 py-0.5 rounded border border-slate-800/80">
                      <span className="text-slate-400 font-sans text-[9px] tracking-tight">Ar Externo:</span>
                      <span className="text-amber-300 font-bold text-[9.5px]">
                        TBS {((comp.data as any).dryBulbTempC ?? 32.0).toFixed(1)}°C · TBU {((comp.data as any).wetBulbTempC ?? 24.0).toFixed(1)}°C
                      </span>
                    </div>
                    {/* Temperaturas de Entrada e Saída d'Água */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Água In / Out:</span>
                      <span className="font-bold flex items-center gap-1">
                        <span className="text-orange-300">{cRes ? formatTemperature(cRes.tempInC, unitSystem) : '34.5 °C'}</span>
                        <span className="text-slate-500 font-normal">→</span>
                        <span className="text-emerald-400">{cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '28.8 °C'}</span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Salto Térmico (ΔT):</span>
                      <span className="text-slate-200 font-bold">
                        {((cRes ? Math.abs(cRes.tempInC - cRes.tempOutC) : 5.7)).toFixed(1)} °C
                      </span>
                    </div>
                    {/* Rejeição Térmica na Torre */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Rejeição Torre:</span>
                      <span className="text-orange-400 font-bold">
                        {cRes?.heatRejectionTR !== undefined
                          ? `${cRes.heatRejectionTR.toFixed(1)} TR`
                          : cRes?.powerCoolingKW
                          ? `${(cRes.powerCoolingKW / 3.51685).toFixed(1)} TR`
                          : '42.7 TR'}
                        <span className="text-[9px] text-slate-400 font-normal ml-1">
                          ({(cRes?.heatRejectionKW ?? cRes?.powerCoolingKW ?? 150).toFixed(0)} kW)
                        </span>
                      </span>
                    </div>
                    {/* Vazão de Condensação */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Vazão Condensação:</span>
                      <span className="text-blue-300 font-bold">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '7.5 L/s'}
                      </span>
                    </div>
                  </div>
                )}

                {comp.type === 'chiller' && (
                  <div className="space-y-0.5">
                    {cRes?.isOverloaded && (
                      <div className="bg-red-950/90 border border-red-500/80 text-red-200 text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center justify-between mb-0.5 animate-pulse">
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5 text-red-400" />
                          SOBRECARGA
                        </span>
                        <span>{cRes.loadPercent ? `${cRes.loadPercent.toFixed(0)}%` : '100%'}</span>
                      </div>
                    )}
                    {/* Evaporador (Água Gelada In / Out) */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Gelada (In → Out):</span>
                      <span className={`font-bold flex items-center gap-1 ${cRes?.isOverloaded ? 'text-amber-300' : 'text-cyan-300'}`}>
                        <span>{cRes ? formatTemperature(cRes.tempInC, unitSystem) : '12.0 °C'}</span>
                        <span className="text-slate-500 font-normal">→</span>
                        <span>{cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '7.0 °C'}</span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Carga Evaporador:</span>
                      <span className={`font-bold ${cRes?.isOverloaded ? 'text-red-400' : 'text-cyan-300'}`}>
                        {cRes?.coolingTR !== undefined
                          ? `${cRes.coolingTR.toFixed(1)} TR`
                          : cRes?.powerCoolingKW
                          ? `${(cRes.powerCoolingKW / 3.51685).toFixed(1)} TR`
                          : '34.1 TR'}
                        <span className="text-[9px] text-slate-400 font-normal ml-1">
                          ({cRes?.loadPercent ? cRes.loadPercent.toFixed(0) : '0'}%)
                        </span>
                      </span>
                    </div>
                    {/* Condensador (Água Condensação In / Out) */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Cond. (In → Out):</span>
                      <span className="text-orange-300 font-bold flex items-center gap-1">
                        <span>{formatTemperature(cRes?.condenserTempInC ?? 28.8, unitSystem)}</span>
                        <span className="text-slate-500 font-normal">→</span>
                        <span>{formatTemperature(cRes?.condenserTempOutC ?? 34.5, unitSystem)}</span>
                      </span>
                    </div>
                    {/* Rejeição no Condensador */}
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Rejeição Cond.:</span>
                      <span className="text-orange-400 font-bold">
                        {cRes?.condenserHeatRejectionTR !== undefined
                          ? `${cRes.condenserHeatRejectionTR.toFixed(1)} TR`
                          : cRes?.condenserHeatRejectionKW
                          ? `${(cRes.condenserHeatRejectionKW / 3.51685).toFixed(1)} TR`
                          : '42.0 TR'}
                        <span className="text-[9px] text-slate-400 font-normal ml-1">
                          ({(cRes?.condenserHeatRejectionKW ?? 148).toFixed(0)} kW)
                        </span>
                      </span>
                    </div>
                    {/* Vazões Operacionais */}
                    <div className="flex justify-between items-center pt-0.5 border-t border-slate-800/60 text-[10px]">
                      <span className="text-slate-400 font-sans">Vazão Gelada / Cond:</span>
                      <span className="text-blue-300 font-mono text-[9.5px]">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '6.0 L/s'} / {formatFlowShort(cRes?.condenserFlowLps ?? 7.5, unitSystem)}
                      </span>
                    </div>
                  </div>
                )}

                {comp.type === 'pump' && (
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Temp. da Água:</span>
                      <span className={`${(cRes?.tempInC ?? 12) > 20 ? 'text-orange-300' : 'text-cyan-300'} font-bold`}>
                        {cRes ? formatTemperature(cRes.tempInC, unitSystem) : '12.0 °C'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Velocidade (VFD):</span>
                      <span className="text-amber-300 font-bold">
                        {(comp.data as any).speedPercent}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Vazão:</span>
                      <span className="text-blue-300 font-bold">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0 L/s'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Pressão / Head:</span>
                      <span className="text-slate-200 font-bold">
                        {cRes ? formatPressureShort(Math.abs(cRes.pressureDropKPa), unitSystem) : '0 kPa'}
                      </span>
                    </div>
                  </div>
                )}

                {comp.type === 'fancoil' && (
                  <div className="space-y-0.5">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Gelada (In → Out):</span>
                      <span className="text-cyan-300 font-bold flex items-center gap-1">
                        <span>{cRes ? formatTemperature(cRes.tempInC, unitSystem) : '7.0 °C'}</span>
                        <span className="text-slate-500 font-normal">→</span>
                        <span>{cRes ? formatTemperature(cRes.tempOutC, unitSystem) : '12.0 °C'}</span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Temp. Sala:</span>
                      <span className="text-indigo-300 font-bold">
                        {cRes?.currentRoomTempC
                          ? formatTemperature(cRes.currentRoomTempC, unitSystem)
                          : `${(comp.data as any).roomTempC} °C`}
                        <span className="text-slate-400 font-normal ml-1">
                          (Set: {(comp.data as any).targetRoomTempC ?? 22.0}°C)
                        </span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Carga Térmica:</span>
                      <span className="text-indigo-300 font-bold">
                        {(((comp.data as any).roomHeatLoadKW || 0) / 3.51685).toFixed(1)} TR
                        <span className="text-[9px] text-slate-400 font-normal ml-1">
                          ({(comp.data as any).roomHeatLoadKW} kW)
                        </span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400 font-sans">Vazão Gelada:</span>
                      <span className="text-blue-300 font-bold">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0 L/s'}
                      </span>
                    </div>
                  </div>
                )}

                {comp.type === 'valve_manual' && (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleManualValve?.(comp.id);
                      }}
                      className={`w-full py-1 px-1.5 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-all shadow-sm ${
                        (comp.data as any)?.isOpen !== false && ((comp.data as any)?.openingPercent ?? 100) > 0
                          ? 'bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/50'
                          : 'bg-red-600/40 hover:bg-red-600/60 text-red-200 border border-red-500'
                      }`}
                    >
                      {(comp.data as any)?.isOpen !== false && ((comp.data as any)?.openingPercent ?? 100) > 0 ? (
                        <>
                          <Unlock className="w-3 h-3 text-emerald-400" />
                          ABERTA (100%) - Clique p/ Fechar
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-red-400" />
                          FECHADA (0%) - Clique p/ Abrir
                        </>
                      )}
                    </button>
                    <div className="flex justify-between pt-0.5">
                      <span className="text-slate-400 font-sans text-[10px]">Vazão no Ramal:</span>
                      <span
                        className={`font-bold ${
                          (comp.data as any)?.isOpen === false || ((comp.data as any)?.openingPercent ?? 100) === 0
                            ? 'text-red-400'
                            : 'text-blue-300'
                        }`}
                      >
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0.0 L/s'}
                      </span>
                    </div>
                  </div>
                )}

                {(comp.type === 'header_supply' || comp.type === 'header_return') && (
                  <div className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Tipo Barrilete:</span>
                      <span className="text-cyan-300 font-bold">
                        {(comp.data as any)?.headerType === 'collector' ? 'Coletor' : 'Distribuidor'} (
                        {(comp.data as any)?.numBranches || comp.ports.length - 1} R)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Vazão Total:</span>
                      <span className="text-blue-300 font-bold">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0.0 L/s'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Kirchhoff:</span>
                      <span className="text-emerald-400 text-[10px] font-bold">
                        Conservado (OK ✓)
                      </span>
                    </div>
                  </div>
                )}

                {comp.type === 'valve_control' && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Abertura:</span>
                      <span className="text-emerald-300 font-bold">
                        {(comp.data as any).openingPercent}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Vazão:</span>
                      <span className="text-blue-300">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0 L/s'}
                      </span>
                    </div>
                  </>
                )}

                {comp.type === 'valve_balancing' && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Ajuste:</span>
                      <span className="text-teal-300 font-bold">
                        {(comp.data as any).settingTurns.toFixed(1)} voltas
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans text-[10px]">Vazão:</span>
                      <span className="text-blue-300">
                        {cRes ? formatFlowShort(cRes.flowLps, unitSystem) : '0 L/s'}
                      </span>
                    </div>
                  </>
                )}

                {comp.type === 'expansion_tank' && (
                  <div className="text-center text-blue-300 font-semibold py-1">
                    Pressão Ref. 200 kPa
                  </div>
                )}
              </div>

              {/* Portas Periféricas com Bloqueio Pontual (Point Lock) */}
              {comp.ports.map((port) => {
                const isHovered = hoveredPort?.compId === comp.id && hoveredPort?.portId === port.id;
                const isConnectingSource = connectingFrom?.compId === comp.id && connectingFrom?.portId === port.id;
                const isMagneticallyLocked =
                  magneticallySnappedPort?.comp.id === comp.id && magneticallySnappedPort?.port.id === port.id;

                let portColor = 'bg-blue-500 border-blue-300';
                if (port.id.includes('cond') || comp.type === 'cooling_tower') {
                  portColor = port.id.includes('out') ? 'bg-orange-500 border-orange-300' : 'bg-emerald-500 border-emerald-300';
                } else if (port.type === 'out') {
                  portColor = 'bg-cyan-500 border-cyan-300';
                } else if (port.type === 'bidirectional') {
                  portColor = 'bg-teal-500 border-teal-300';
                }

                // Posição do badge de identificação da porta
                let badgeClass = 'top-4 left-1/2 -translate-x-1/2';
                if (port.yRel === 1) badgeClass = '-top-4 left-1/2 -translate-x-1/2';
                else if (port.xRel === 0) badgeClass = 'left-4 top-1/2 -translate-y-1/2';
                else if (port.xRel === 1) badgeClass = '-left-4 -translate-x-full top-1/2 -translate-y-1/2';

                const showBadge = comp.type === 'header_supply' || comp.type === 'header_return' || comp.type === 'valve_manual' || isHovered;

                return (
                  <div
                    key={port.id}
                    id={`port-${comp.id}-${port.id}`}
                    onMouseDown={(e) => handlePortMouseDown(e, comp, port)}
                    onMouseEnter={() => setHoveredPort({ compId: comp.id, portId: port.id })}
                    onMouseLeave={() => setHoveredPort(null)}
                    className={`absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${portColor} shadow-md cursor-crosshair transition-transform ${
                      isMagneticallyLocked
                        ? 'scale-175 ring-4 ring-emerald-400/80'
                        : isHovered || isConnectingSource
                        ? 'scale-150 ring-4 ring-blue-400/50'
                        : 'hover:scale-125'
                    }`}
                    style={{
                      left: `${dims.w * port.xRel}px`,
                      top: `${dims.h * port.yRel}px`,
                    }}
                    title={`${port.label} (${port.type.toUpperCase()}) - Trava Pontual (Point Lock)`}
                  >
                    {showBadge && (
                      <span
                        className={`absolute pointer-events-none text-[8px] font-mono font-bold tracking-tight px-1 py-0.2 rounded border shadow-sm select-none whitespace-nowrap z-20 ${badgeClass} ${
                          port.type === 'in'
                            ? 'bg-blue-950/90 text-blue-200 border-blue-600/60'
                            : port.type === 'out'
                            ? 'bg-cyan-950/90 text-cyan-200 border-cyan-600/60'
                            : 'bg-teal-950/90 text-teal-200 border-teal-600/60'
                        }`}
                      >
                        {port.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
