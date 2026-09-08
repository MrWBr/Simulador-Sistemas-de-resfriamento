import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ComponentType,
  HeaderData,
  PipeSegment,
  Port,
  SimulationResult,
  SystemComponent,
  UnitSystem,
  ValveManualData,
} from './types';
import { solveHydronicNetwork } from './physics/hydronics';
import {
  getCentralPlantWithCondenserTemplate,
  getPrimarySecondaryTemplate,
  getSimpleLoopTemplate,
  getVariablePrimaryTemplate,
} from './physics/templates';
import { Toolbar } from './components/Toolbar';
import { ComponentPalette } from './components/ComponentPalette';
import { Canvas } from './components/Canvas';
import { Inspector } from './components/Inspector';
import { DiagnosticsBar } from './components/DiagnosticsBar';
import { PumpCurveModal } from './components/PumpCurveModal';
import { HelpModal } from './components/HelpModal';
import { EngineeringValidationModal } from './components/EngineeringValidationModal';

export default function App() {
  // Inicializa diretamente com o template da CAG Completa com Linha de Condensação e Torre
  const initialTopo = useMemo(() => getCentralPlantWithCondenserTemplate(), []);
  const [components, setComponents] = useState<SystemComponent[]>(initialTopo.components);
  const [pipes, setPipes] = useState<PipeSegment[]>(initialTopo.pipes);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('cag_condenser');

  // Seleção no Canvas
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedPipeId, setSelectedPipeId] = useState<string | null>(null);

  // Estados da simulação
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [showFlowAnimation, setShowFlowAnimation] = useState<boolean>(true);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);

  // Visão do Canvas (Zoom e Pan)
  const [zoom, setZoom] = useState<number>(0.92);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 40, y: 25 });

  // Modais
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isPumpCurveOpen, setIsPumpCurveOpen] = useState<boolean>(false);
  const [isValidationOpen, setIsValidationOpen] = useState<boolean>(false);

  // Executa o Solucionador Termo-Hidráulico
  const runSolver = useCallback(() => {
    if (components.length === 0) {
      setSimulation(null);
      return;
    }
    const result = solveHydronicNetwork(components, pipes);
    setSimulation(result);
  }, [components, pipes]);

  // Dispara a simulação sempre que a topologia for modificada
  useEffect(() => {
    runSolver();
  }, [runSolver]);

  // Loop periódico de atualização de malhas automáticas de controle
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      let hasAutoFCU = false;
      components.forEach((c) => {
        if (c.type === 'fancoil' && (c.data as any).isAutoControlled) {
          hasAutoFCU = true;
        }
      });
      if (hasAutoFCU) {
        runSolver();
      }
    }, 1200);

    return () => clearInterval(interval);
  }, [isRunning, components, runSolver]);

  // Tecla de atalho (Delete / Backspace para excluir itens selecionados)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
          return;
        }
        if (selectedComponentId) {
          handleDeleteComponent(selectedComponentId);
        } else if (selectedPipeId) {
          handleDeletePipe(selectedPipeId);
        }
      } else if (e.key === 'Escape') {
        setSelectedComponentId(null);
        setSelectedPipeId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedComponentId, selectedPipeId]);

  // Adicionar novo equipamento da biblioteca ao canvas
  const handleAddComponent = (type: ComponentType) => {
    const newId = `${type}_${Date.now()}`;
    const posX = Math.round((-pan.x + 350) / 10) * 10;
    const posY = Math.round((-pan.y + 200) / 10) * 10;

    let newComp: SystemComponent;

    switch (type) {
      case 'cooling_tower':
        newComp = {
          id: newId,
          type: 'cooling_tower',
          name: 'Torre Resfriamento TR-0' + (components.filter((c) => c.type === 'cooling_tower').length + 1),
          x: posX,
          y: posY,
          width: 240,
          height: 165,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'Cond. Quente IN', xRel: 0.5, yRel: 0 },
            { id: 'out', componentId: newId, type: 'out', label: 'Água Resfriada OUT', xRel: 0.5, yRel: 1 },
          ],
          data: {
            status: 'running',
            ratedHeatRejectionKW: 160,
            fanPowerKW: 4.5,
            fanSpeedPercent: 100,
            approachTempC: 4.0,
            wetBulbTempC: 24.0,
            rangeDeltaTC: 5.5,
            designFlowLps: 7.5,
          },
        };
        break;

      case 'chiller':
        newComp = {
          id: newId,
          type: 'chiller',
          name: 'Chiller CH-0' + (components.filter((c) => c.type === 'chiller').length + 1),
          x: posX,
          y: posY,
          width: 250,
          height: 175,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'Retorno IN', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'Gelada OUT', xRel: 1, yRel: 0.5 },
            { id: 'c_in', componentId: newId, type: 'in', label: 'Cond IN', xRel: 0.35, yRel: 0 },
            { id: 'c_out', componentId: newId, type: 'out', label: 'Cond OUT', xRel: 0.65, yRel: 0 },
          ],
          data: {
            ratedCapacityKW: 120,
            targetLeavingTempC: 7.0,
            cop: 5.4,
            minFlowLps: 2.2,
            internalResistance: 0.8,
            status: 'running',
            condenserType: 'water_cooled',
          },
        };
        break;

      case 'pump':
        newComp = {
          id: newId,
          type: 'pump',
          name: 'Bomba P-0' + (components.filter((c) => c.type === 'pump').length + 1),
          x: posX,
          y: posY,
          width: 205,
          height: 120,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'Sucção', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'Recalque', xRel: 1, yRel: 0.5 },
          ],
          data: {
            ratedHeadM: 20.0,
            ratedFlowLps: 6.0,
            speedPercent: 100,
            efficiency: 0.78,
            status: 'running',
            pumpType: 'primary_chw',
          },
        };
        break;

      case 'fancoil':
        newComp = {
          id: newId,
          type: 'fancoil',
          name: 'Fancoil FCU-0' + (components.filter((c) => c.type === 'fancoil').length + 1),
          x: posX,
          y: posY,
          width: 230,
          height: 135,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'Gelada IN', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'Retorno OUT', xRel: 1, yRel: 0.5 },
          ],
          data: {
            roomHeatLoadKW: 35,
            roomTempC: 24.5,
            designDeltaTC: 5.5,
            valvePositionPercent: 85,
            internalResistance: 1.1,
            isAutoControlled: true,
            targetRoomTempC: 22.0,
          },
        };
        break;

      case 'valve_control':
        newComp = {
          id: newId,
          type: 'valve_control',
          name: 'Válvula Modulante V-' + (components.filter((c) => c.type === 'valve_control').length + 1),
          x: posX,
          y: posY,
          width: 175,
          height: 85,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
          ],
          data: {
            valveType: 'modulating_2way',
            openingPercent: 100,
            kvMax: 18,
            characteristic: 'equal_percentage',
          },
        };
        break;

      case 'valve_balancing':
        newComp = {
          id: newId,
          type: 'valve_balancing',
          name: 'Válvula Balanceamento BV-' + (components.filter((c) => c.type === 'valve_balancing').length + 1),
          x: posX,
          y: posY,
          width: 175,
          height: 85,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
          ],
          data: {
            settingTurns: 2.5,
            kvMax: 12.0,
          },
        };
        break;

      case 'expansion_tank':
        newComp = {
          id: newId,
          type: 'expansion_tank',
          name: 'Tanque Expansão ET-01',
          x: posX,
          y: posY,
          width: 185,
          height: 85,
          ports: [
            { id: 'in', componentId: newId, type: 'bidirectional', label: 'Conexão', xRel: 0.5, yRel: 0 },
          ],
          data: {
            prechargePressureKPa: 200,
            volumeLiters: 300,
          },
        };
        break;

      case 'valve_manual':
        newComp = {
          id: newId,
          type: 'valve_manual',
          name: 'Válvula Manual MV-' + (components.filter((c) => c.type === 'valve_manual').length + 1),
          x: posX,
          y: posY,
          width: 200,
          height: 90,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
            { id: 'out', componentId: newId, type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
          ],
          data: {
            isOpen: true,
            openingPercent: 100,
            kvMax: 25,
            valveType: 'ball',
          },
        };
        break;

      case 'header_supply':
      default:
        newComp = {
          id: newId,
          type: 'header_supply',
          name: 'Barrilete Distribuidor (3 Ramais)',
          x: posX,
          y: posY,
          width: 190,
          height: 80,
          ports: [
            { id: 'in', componentId: newId, type: 'in', label: 'ENTRADA (IN)', xRel: 0, yRel: 0.5 },
            { id: 'p1', componentId: newId, type: 'out', label: 'RAMAL 1 (OUT)', xRel: 0.25, yRel: 1 },
            { id: 'p2', componentId: newId, type: 'out', label: 'RAMAL 2 (OUT)', xRel: 0.5, yRel: 1 },
            { id: 'p3', componentId: newId, type: 'out', label: 'RAMAL 3 (OUT)', xRel: 0.75, yRel: 1 },
          ],
          data: {
            headerType: 'distribution',
            numBranches: 3,
            numPorts: 4,
            lengthM: 3.5,
            diameterMm: 155.4,
          },
        };
        break;
    }

    setComponents((prev) => [...prev, newComp]);
    setSelectedComponentId(newId);
    setSelectedPipeId(null);
  };

  // Conexão entre portas com Point Lock e detecção automática de circuito
  const handleConnectPorts = (
    fromCompId: string,
    fromPortId: string,
    toCompId: string,
    toPortId: string
  ) => {
    if (fromCompId === toCompId && fromPortId === toPortId) return;

    const exists = pipes.some(
      (p) =>
        (p.fromComponentId === fromCompId &&
          p.fromPortId === fromPortId &&
          p.toComponentId === toCompId &&
          p.toPortId === toPortId) ||
        (p.fromComponentId === toCompId &&
          p.fromPortId === toPortId &&
          p.toComponentId === fromCompId &&
          p.toPortId === fromPortId)
    );
    if (exists) return;

    // Detectar se é circuito de condensação
    const fromComp = components.find((c) => c.id === fromCompId);
    const toComp = components.find((c) => c.id === toCompId);
    const isCondenser =
      fromPortId.startsWith('c_') ||
      toPortId.startsWith('c_') ||
      fromComp?.type === 'cooling_tower' ||
      toComp?.type === 'cooling_tower' ||
      (fromComp?.data as any)?.pumpType === 'condenser_water' ||
      (toComp?.data as any)?.pumpType === 'condenser_water';

    const newPipe: PipeSegment = {
      id: `pipe_${Date.now()}`,
      fromComponentId: fromCompId,
      fromPortId: fromPortId,
      toComponentId: toCompId,
      toPortId: toPortId,
      circuitType: isCondenser ? 'condenser' : 'chilled',
      diameterMm: isCondenser ? 69.1 : 53.1, // DN65 para condensação, DN50 para gelada
      lengthM: 8,
      roughnessMm: 0.045,
      insulation: isCondenser ? 'uninsulated' : 'standard',
    };

    setPipes((prev) => [...prev, newPipe]);
    setSelectedPipeId(newPipe.id);
    setSelectedComponentId(null);
  };

  const handleUpdateComponentPosition = (id: string, x: number, y: number) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, x, y } : c)));
  };

  const handleUpdateComponentData = (compId: string, updates: any) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id === compId) {
          return {
            ...c,
            data: { ...c.data, ...updates },
          };
        }
        return c;
      })
    );
  };

  const handleToggleManualValve = (compId: string) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id !== compId) return c;
        const vData = (c.data || {}) as ValveManualData;
        const willOpen = vData.isOpen === false;
        return {
          ...c,
          data: {
            ...vData,
            isOpen: willOpen,
            openingPercent: willOpen ? 100 : 0,
          },
        };
      })
    );
  };

  const handleUpdateHeaderBranches = (
    compId: string,
    numBranches: number,
    headerType?: 'distribution' | 'collector'
  ) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id !== compId) return c;
        const currentData = (c.data || {}) as HeaderData;
        const isCollector = headerType === 'collector' || currentData.headerType === 'collector';
        const branches = Math.max(2, Math.min(6, Math.round(numBranches)));
        const width = Math.max(180, 50 * (branches + 1));

        const newPorts: Port[] = [];
        if (!isCollector) {
          // Distribuidor: Entrada principal à esquerda (IN), ramais na base (OUT)
          newPorts.push({
            id: 'in',
            componentId: c.id,
            type: 'in',
            label: 'ENTRADA (IN)',
            xRel: 0,
            yRel: 0.5,
          });
          for (let i = 1; i <= branches; i++) {
            newPorts.push({
              id: `p${i}`,
              componentId: c.id,
              type: 'out',
              label: `RAMAL ${i} (OUT)`,
              xRel: Number((i / (branches + 1)).toFixed(2)),
              yRel: 1.0,
            });
          }
        } else {
          // Coletor: Ramais na base (IN), saída principal à direita (OUT)
          for (let i = 1; i <= branches; i++) {
            newPorts.push({
              id: `p${i}`,
              componentId: c.id,
              type: 'in',
              label: `RAMAL ${i} (IN)`,
              xRel: Number((i / (branches + 1)).toFixed(2)),
              yRel: 1.0,
            });
          }
          newPorts.push({
            id: 'out',
            componentId: c.id,
            type: 'out',
            label: 'SAÍDA (OUT)',
            xRel: 1.0,
            yRel: 0.5,
          });
        }

        return {
          ...c,
          name: isCollector
            ? `Barrilete Coletor (${branches} Ramais)`
            : `Barrilete Distribuidor (${branches} Ramais)`,
          width,
          ports: newPorts,
          data: {
            ...currentData,
            headerType: isCollector ? 'collector' : 'distribution',
            numBranches: branches,
            numPorts: branches + 1,
          },
        };
      })
    );
  };

  const handleUpdatePipe = (pipeId: string, updates: Partial<PipeSegment>) => {
    setPipes((prev) => prev.map((p) => (p.id === pipeId ? { ...p, ...updates } : p)));
  };

  const handleDeleteComponent = (id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setPipes((prev) => prev.filter((p) => p.fromComponentId !== id && p.toComponentId !== id));
    if (selectedComponentId === id) setSelectedComponentId(null);
  };

  const handleDeletePipe = (id: string) => {
    setPipes((prev) => prev.filter((p) => p.id !== id));
    if (selectedPipeId === id) setSelectedPipeId(null);
  };

  const handleLoadTemplate = (templateKey: string) => {
    setSelectedTemplate(templateKey);
    let topo;
    if (templateKey === 'cag_condenser') {
      topo = getCentralPlantWithCondenserTemplate();
    } else if (templateKey === 'variable_primary') {
      topo = getVariablePrimaryTemplate();
    } else if (templateKey === 'simple_loop') {
      topo = getSimpleLoopTemplate();
    } else {
      topo = getPrimarySecondaryTemplate();
    }
    setComponents(topo.components);
    setPipes(topo.pipes);
    setSelectedComponentId(null);
    setSelectedPipeId(null);
    setPan({ x: 35, y: 25 });
    setZoom(0.92);
  };

  const handleClear = () => {
    if (window.confirm('Deseja realmente limpar todo o esquema do simulador?')) {
      setComponents([]);
      setPipes([]);
      setSelectedComponentId(null);
      setSelectedPipeId(null);
      setSimulation(null);
    }
  };

  const selectedComp = components.find((c) => c.id === selectedComponentId) || null;
  const selectedPipe = pipes.find((p) => p.id === selectedPipeId) || null;

  const pumps = components.filter((c) => c.type === 'pump');
  const activePumpRes = simulation && pumps[0] ? simulation.components[pumps[0].id] : null;

  // Ações de Validação Científica & Teste de Falhas (Edge Cases)
  const handleStopTower = () => {
    setComponents((prev) =>
      prev.map((c) => (c.type === 'cooling_tower' ? { ...c, data: { ...c.data, status: 'off', fanSpeedPercent: 0 } } : c))
    );
  };

  const handleStartTower = () => {
    setComponents((prev) =>
      prev.map((c) => (c.type === 'cooling_tower' ? { ...c, data: { ...c.data, status: 'running', fanSpeedPercent: 100 } } : c))
    );
  };

  const handleResetChillerTrip = () => {
    setComponents((prev) =>
      prev.map((c) => (c.type === 'chiller' ? { ...c, data: { ...c.data, status: 'running', tripReason: undefined } } : c))
    );
  };

  const handleSetHighThermalLoad = () => {
    setComponents((prev) =>
      prev.map((c) => (c.type === 'fancoil' ? { ...c, data: { ...c.data, roomHeatLoadKW: 160 } } : c))
    );
  };

  const handleRestoreNominalLoad = () => {
    setComponents((prev) =>
      prev.map((c) => (c.type === 'fancoil' ? { ...c, data: { ...c.data, roomHeatLoadKW: 80 } } : c))
    );
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 font-sans text-slate-100 antialiased select-none">
      {/* Barra de Ferramentas Superior */}
      <Toolbar
        isRunning={isRunning}
        onToggleRunning={() => setIsRunning(!isRunning)}
        unitSystem={unitSystem}
        onToggleUnits={() => setUnitSystem((u) => (u === 'metric' ? 'imperial' : 'metric'))}
        onLoadTemplate={handleLoadTemplate}
        onClear={handleClear}
        onResetZoom={() => {
          setZoom(1.0);
          setPan({ x: 30, y: 20 });
        }}
        onZoomIn={() => setZoom((z) => Math.min(2.0, z + 0.15))}
        onZoomOut={() => setZoom((z) => Math.max(0.4, z - 0.15))}
        showFlowAnimation={showFlowAnimation}
        onToggleFlowAnimation={() => setShowFlowAnimation(!showFlowAnimation)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenPumpCurve={() => setIsPumpCurveOpen(true)}
        onOpenValidation={() => setIsValidationOpen(true)}
        activeAlarmsCount={simulation?.systemMetrics.activeAlarms.length || 0}
        selectedTemplate={selectedTemplate}
      />

      {/* Área Central: Biblioteca, Canvas com Linhas Retas & Inspector */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Biblioteca de Equipamentos */}
        <ComponentPalette onAddComponent={handleAddComponent} />

        {/* Canvas de Conexões Retas Ortogonais com Trava Point Lock */}
        <Canvas
          components={components}
          pipes={pipes}
          simulation={simulation}
          selectedComponentId={selectedComponentId}
          selectedPipeId={selectedPipeId}
          onSelectComponent={setSelectedComponentId}
          onSelectPipe={setSelectedPipeId}
          onUpdateComponentPosition={handleUpdateComponentPosition}
          onConnectPorts={handleConnectPorts}
          onDeleteComponent={handleDeleteComponent}
          onDeletePipe={handleDeletePipe}
          onToggleManualValve={handleToggleManualValve}
          zoom={zoom}
          pan={pan}
          onPanChange={setPan}
          showFlowAnimation={showFlowAnimation}
          unitSystem={unitSystem}
        />

        {/* Painel Lateral de Engenharia & Telemetria */}
        <Inspector
          selectedComponent={selectedComp}
          selectedPipe={selectedPipe}
          simulation={simulation}
          components={components}
          unitSystem={unitSystem}
          onUpdateComponentData={handleUpdateComponentData}
          onToggleManualValve={handleToggleManualValve}
          onUpdateHeaderBranches={handleUpdateHeaderBranches}
          onUpdatePipe={handleUpdatePipe}
          onDeleteComponent={handleDeleteComponent}
          onDeletePipe={handleDeletePipe}
          onOpenPumpCurve={() => setIsPumpCurveOpen(true)}
        />
      </div>

      {/* Barra de Rodapé: Diagnóstico Termodinâmico & Rejeição Térmica */}
      <DiagnosticsBar
        simulation={simulation}
        unitSystem={unitSystem}
        onOpenValidation={() => setIsValidationOpen(true)}
      />

      {/* Modal da Curva de Desempenho H-Q da Bomba */}
      <PumpCurveModal
        isOpen={isPumpCurveOpen}
        onClose={() => setIsPumpCurveOpen(false)}
        pumps={pumps}
        unitSystem={unitSystem}
        onUpdatePumpSpeed={(pumpId, speed) => handleUpdateComponentData(pumpId, { speedPercent: speed })}
        currentOperatingFlowLps={activePumpRes?.flowLps || 0}
        currentOperatingHeadM={activePumpRes ? Math.abs(activePumpRes.pressureDropKPa) / 9.80665 : 0}
      />

      {/* Modal com Teoria e Guia de Engenharia em Português */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* Modal de Auditoria e Memória de Cálculo Científica */}
      <EngineeringValidationModal
        isOpen={isValidationOpen}
        onClose={() => setIsValidationOpen(false)}
        simulationResult={simulation}
        components={components}
        pipes={pipes}
        unitSystem={unitSystem}
        onStopTower={handleStopTower}
        onStartTower={handleStartTower}
        onResetChillerTrip={handleResetChillerTrip}
        onSetHighThermalLoad={handleSetHighThermalLoad}
        onRestoreNominalLoad={handleRestoreNominalLoad}
      />
    </div>
  );
}
