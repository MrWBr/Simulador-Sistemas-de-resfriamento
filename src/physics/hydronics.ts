import {
  ChillerData,
  CoolingTowerData,
  FanCoilData,
  PipeSegment,
  PipeSimulationResult,
  PumpData,
  SimulationResult,
  SystemComponent,
  ValveBalancingData,
  ValveControlData,
  ValveManualData,
} from '../types';

// Constants
export const WATER_DENSITY = 1000; // kg/m3
export const WATER_CP = 4.186; // kJ/(kg·K)
export const GRAVITY = 9.80665; // m/s2
export const KINEMATIC_VISCOSITY = 1.307e-6; // m2/s at ~10°C
export const KW_PER_TR = 3.51685;

/**
 * Diâmetros e vazões nominais de tubulações em aço carbono / cobre
 */
export const PIPE_DN_OPTIONS = [
  { dn: 'DN25 (1")', innerMm: 27.3, maxFlowLps: 1.2 },
  { dn: 'DN32 (1¼")', innerMm: 36.0, maxFlowLps: 2.2 },
  { dn: 'DN40 (1½")', innerMm: 41.9, maxFlowLps: 3.2 },
  { dn: 'DN50 (2")', innerMm: 53.1, maxFlowLps: 5.5 },
  { dn: 'DN65 (2½")', innerMm: 68.8, maxFlowLps: 9.5 },
  { dn: 'DN80 (3")', innerMm: 80.9, maxFlowLps: 15.0 },
  { dn: 'DN100 (4")', innerMm: 105.3, maxFlowLps: 28.0 },
  { dn: 'DN125 (5")', innerMm: 130.0, maxFlowLps: 45.0 },
  { dn: 'DN150 (6")', innerMm: 155.4, maxFlowLps: 70.0 },
  { dn: 'DN200 (8")', innerMm: 204.9, maxFlowLps: 130.0 },
];

/**
 * Fator de atrito de Darcy-Weisbach via equação de Swamee-Jain
 */
export function calculateFrictionFactor(velocity: number, diameterM: number, roughnessM: number = 0.000045): number {
  if (velocity <= 0.001) return 0.02;
  const Re = (velocity * diameterM) / KINEMATIC_VISCOSITY;

  if (Re < 2000) {
    // Escoamento laminar
    return Math.max(0.01, Math.min(0.1, 64 / Math.max(1, Re)));
  }

  // Fórmula de Swamee-Jain para transição e turbulento
  const term1 = roughnessM / (3.7 * diameterM);
  const term2 = 5.74 / Math.pow(Re, 0.9);
  const logVal = Math.log10(term1 + term2);
  const f = 0.25 / (logVal * logVal);
  return Math.max(0.012, Math.min(0.08, f));
}

/**
 * Perda de carga e velocidade da tubulação
 */
export function calculatePipeHydraulics(flowLps: number, diameterMm: number, lengthM: number, roughnessMm: number = 0.045) {
  const diameterM = diameterMm / 1000;
  const areaM2 = (Math.PI * Math.pow(diameterM, 2)) / 4;
  const flowM3s = Math.abs(flowLps) / 1000;
  const velocity = flowM3s / areaM2;

  const f = calculateFrictionFactor(velocity, diameterM, roughnessMm / 1000);

  // Perda de carga distribuída + localizada (k_minor ~ 0.15 por metro de trecho com curvas)
  const kMinor = 0.15 * lengthM;
  const dynamicPressurePa = (WATER_DENSITY * Math.pow(velocity, 2)) / 2;
  const frictionLossPa = f * (lengthM / diameterM) * dynamicPressurePa;
  const minorLossPa = kMinor * dynamicPressurePa;

  const totalDropKPa = (frictionLossPa + minorLossPa) / 1000;
  const dropPerMeterKPa = lengthM > 0 ? totalDropKPa / lengthM : 0;

  return {
    velocity,
    totalDropKPa,
    dropPerMeterKPa,
    f,
  };
}

/**
 * Equação Fundamental de Saturação de Vapor para Refrigerantes (NIST / ASHRAE Fundamentals)
 */
export function getRefrigerantSaturationPressure(
  tempC: number,
  refrigerant: 'R134a' | 'R410A' = 'R134a'
): { pAbsBar: number; pGaugeBar: number; satTempC: number } {
  const T_K = Math.max(220, Math.min(365, tempC + 273.15));

  if (refrigerant === 'R410A') {
    const Tc = 344.49;
    const Pc = 49.03;
    const tau = Math.max(0.001, 1 - T_K / Tc);
    const lnPR =
      (Tc / T_K) *
      (-7.10 * tau +
        1.85 * Math.pow(tau, 1.5) -
        1.95 * Math.pow(tau, 2) -
        3.10 * Math.pow(tau, 4));
    const pAbsBar = Pc * Math.exp(lnPR);
    const pGaugeBar = Math.max(0, pAbsBar - 1.01325);
    return { pAbsBar, pGaugeBar, satTempC: tempC };
  }

  // R-134a: Fluido HFC 1,1,1,2-tetrafluoroetano
  const Tc = 374.21;
  const Pc = 40.59;
  const tau = Math.max(0.001, 1 - T_K / Tc);
  const lnPR =
    (Tc / T_K) *
    (-7.686556 * tau +
      2.311791 * Math.pow(tau, 1.5) -
      2.039554 * Math.pow(tau, 2) -
      3.583758 * Math.pow(tau, 4));
  const pAbsBar = Pc * Math.exp(lnPR);
  const pGaugeBar = Math.max(0, pAbsBar - 1.01325);

  return { pAbsBar, pGaugeBar, satTempC: tempC };
}

/**
 * Representação interna de elemento da rede
 */
interface NetworkElement {
  id: string;
  type: 'pipe' | 'pump' | 'chiller' | 'cooling_tower' | 'fancoil' | 'valve' | 'header';
  componentId?: string;
  pipeId?: string;
  nodeU: number; // terminal de entrada
  nodeV: number; // terminal de saída
  rHydraulic: number;
  shutOffHeadKPa: number;
  pumpSlope: number;
  flowLps: number;
}

/**
 * Super-Ramo (cadeia de elementos em série entre nós de derivação / barriletes)
 * Pela Lei de Continuidade de Kirchhoff, TODOS os elementos pertencentes
 * a este ramo possuem rigorosamente a mesma vazão (Q).
 */
interface SuperBranch {
  id: string;
  nodeU: number; // Nó de junção de origem
  nodeV: number; // Nó de junção de destino
  elements: NetworkElement[];
  totalResistance: number;
  totalPumpHeadKPa: number;
  totalPumpSlope: number;
  isClosed: boolean;
  flowLps: number;
}

/**
 * Solucionador de rede termo-hidráulica com Conservação Estrita de Kirchhoff (Vazão contínua em série)
 */
export function solveHydronicNetwork(components: SystemComponent[], pipes: PipeSegment[]): SimulationResult {
  const timestamp = Date.now();
  const compMap = new Map<string, SystemComponent>();
  components.forEach((c) => compMap.set(c.id, c));

  type PortKey = string; // "compId:portId"
  const parent = new Map<PortKey, PortKey>();
  function find(x: PortKey): PortKey {
    if (!parent.has(x)) parent.set(x, x);
    if (parent.get(x) !== x) {
      parent.set(x, find(parent.get(x)!));
    }
    return parent.get(x)!;
  }
  function union(a: PortKey, b: PortKey) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) {
      parent.set(rootA, rootB);
    }
  }

  // 1. Registrar todas as portas
  components.forEach((c) => {
    c.ports.forEach((p) => {
      find(`${c.id}:${p.id}`);
    });
  });

  // Barriletes (headers): todas as portas internas pertencem à mesma câmara hidráulica (mesmo nó de pressão)
  components.forEach((c) => {
    if (c.type === 'header_supply' || c.type === 'header_return') {
      for (let i = 1; i < c.ports.length; i++) {
        union(`${c.id}:${c.ports[0].id}`, `${c.id}:${c.ports[i].id}`);
      }
    }
  });

  // Atribuir índices inteiros para os nós
  let nodeCount = 0;
  const rootToNodeIndex = new Map<string, number>();
  const portToNode = new Map<PortKey, number>();

  components.forEach((c) => {
    c.ports.forEach((p) => {
      const root = find(`${c.id}:${p.id}`);
      if (!rootToNodeIndex.has(root)) {
        rootToNodeIndex.set(root, nodeCount++);
      }
      portToNode.set(`${c.id}:${p.id}`, rootToNodeIndex.get(root)!);
    });
  });

  // 2. Construir elementos (Pipes e componentes internos)
  const rawElements: NetworkElement[] = [];

  // A) Tubulações
  pipes.forEach((pipe) => {
    const keyU = `${pipe.fromComponentId}:${pipe.fromPortId}`;
    const keyV = `${pipe.toComponentId}:${pipe.toPortId}`;
    const u = portToNode.get(keyU);
    const v = portToNode.get(keyV);

    if (u !== undefined && v !== undefined && u !== v) {
      const fromComp = compMap.get(pipe.fromComponentId);
      const toComp = compMap.get(pipe.toComponentId);
      // Tanque de expansão é terminal estático PONPC (vazão nula em regime permanente)
      if (fromComp?.type === 'expansion_tank' || toComp?.type === 'expansion_tank') {
        return;
      }

      const test = calculatePipeHydraulics(1.0, pipe.diameterMm, pipe.lengthM, pipe.roughnessMm);
      const r = Math.max(0.003, test.totalDropKPa);

      rawElements.push({
        id: `pipe_${pipe.id}`,
        type: 'pipe',
        pipeId: pipe.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: r,
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    }
  });

  // B) Componentes Internos
  components.forEach((c) => {
    if (c.ports.length < 2) return;

    if (c.type === 'pump') {
      const pData = c.data as PumpData;
      const inPort = c.ports.find((p) => p.id === 'in') || c.ports[0];
      const outPort = c.ports.find((p) => p.id === 'out') || c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;

      const speedRatio = pData.status === 'running' ? Math.max(0, (pData.speedPercent ?? 100) / 100) : 0;
      const ratedHeadKPa = pData.ratedHeadM * 9.80665;
      const shutOffHeadKPa = 1.25 * ratedHeadKPa * Math.pow(speedRatio, 2);
      const ratedFlow = Math.max(1.0, pData.ratedFlowLps || 6.0);
      const pumpSlope = (0.25 * ratedHeadKPa) / Math.pow(ratedFlow, 2);

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'pump',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: 0.05,
        shutOffHeadKPa,
        pumpSlope,
        flowLps: 0,
      });
    } else if (c.type === 'cooling_tower') {
      const ctData = c.data as CoolingTowerData;
      const inPort = c.ports.find((p) => p.id === 'in') || c.ports[0];
      const outPort = c.ports.find((p) => p.id === 'out') || c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;
      const r = Math.max(0.1, ctData.internalResistance || 0.45);

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'cooling_tower',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: r,
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    } else if (c.type === 'chiller') {
      const chData = c.data as ChillerData;
      const evapIn = c.ports.find((p) => p.id === 'in' || p.id === 'evap_in') || c.ports[0];
      const evapOut = c.ports.find((p) => p.id === 'out' || p.id === 'evap_out') || c.ports[1];
      const u = portToNode.get(`${c.id}:${evapIn.id}`)!;
      const v = portToNode.get(`${c.id}:${evapOut.id}`)!;

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'chiller',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: Math.max(0.1, chData.internalResistance || 0.8),
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });

      // Feixe do Condensador
      const condIn = c.ports.find((p) => p.id === 'cond_in');
      const condOut = c.ports.find((p) => p.id === 'cond_out');
      if (condIn && condOut) {
        const uCond = portToNode.get(`${c.id}:${condIn.id}`)!;
        const vCond = portToNode.get(`${c.id}:${condOut.id}`)!;
        rawElements.push({
          id: `comp_${c.id}_cond`,
          type: 'chiller',
          componentId: `${c.id}_cond`,
          nodeU: uCond,
          nodeV: vCond,
          rHydraulic: Math.max(0.1, chData.condenserResistance || 0.55),
          shutOffHeadKPa: 0,
          pumpSlope: 0,
          flowLps: 0,
        });
      }
    } else if (c.type === 'fancoil') {
      const fcData = c.data as FanCoilData;
      const inPort = c.ports.find((p) => p.id === 'in') || c.ports[0];
      const outPort = c.ports.find((p) => p.id === 'out') || c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;

      let valvePercent = fcData.valvePositionPercent;
      if (fcData.isAutoControlled) {
        const tempDiff = fcData.roomTempC - (fcData.targetRoomTempC || 22);
        valvePercent = Math.max(0, Math.min(100, Math.round(50 + tempDiff * 25)));
      }

      let valveR = 0.05;
      if (valvePercent <= 0.01) {
        valveR = 1e9;
      } else {
        const maxKv = 4.0;
        const effectiveKv = Math.max(0.05, maxKv * Math.pow(Math.max(0.01, valvePercent / 100), 1.8));
        valveR = Math.pow(3.6 / effectiveKv, 2) * 100;
      }
      const coilR = fcData.internalResistance || 1.2;

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'fancoil',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: coilR + valveR,
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    } else if (c.type === 'valve_manual') {
      const vData = c.data as ValveManualData;
      const inPort = c.ports[0];
      const outPort = c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;

      const isOpen = vData.isOpen !== false && (vData.openingPercent === undefined || vData.openingPercent > 0);
      const openPct = isOpen ? (vData.openingPercent ?? 100) : 0;

      let r = 0.02;
      let isBlocked = false;
      if (openPct <= 0.01) {
        // Bloqueada na prática: resistência virtualmente infinita (fluxo zero garantido)
        r = 1e9;
        isBlocked = true;
      } else {
        const kv = Math.max(0.05, (vData.kvMax || 25) * (openPct / 100));
        r = Math.pow(3.6 / kv, 2) * 100;
      }

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'valve',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: Math.max(0.02, r),
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    } else if (c.type === 'valve_control') {
      const vData = c.data as ValveControlData;
      const inPort = c.ports[0];
      const outPort = c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;

      const openPct = vData.openingPercent ?? 100;
      let r = 0.02;
      if (openPct <= 0.01) {
        // Válvula de controle fechada (0%): bloqueio total de fluxo
        r = 1e9;
      } else {
        const openFrac = Math.max(0.01, openPct / 100);
        let kv = vData.kvMax || 16;
        if (vData.characteristic === 'equal_percentage') {
          kv = kv * Math.pow(50, openFrac - 1);
        } else {
          kv = kv * openFrac;
        }
        kv = Math.max(0.02, kv);
        r = Math.pow(3.6 / kv, 2) * 100;
      }

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'valve',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: Math.max(0.02, r),
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    } else if (c.type === 'valve_balancing') {
      const bData = c.data as ValveBalancingData;
      const inPort = c.ports[0];
      const outPort = c.ports[1];
      const u = portToNode.get(`${c.id}:${inPort.id}`)!;
      const v = portToNode.get(`${c.id}:${outPort.id}`)!;

      const turns = bData.settingTurns ?? 2.0;
      let r = 0.05;
      if (turns <= 0.05) {
        // Válvula de balanceamento totalmente estrangulada/fechada
        r = 1e9;
      } else {
        const kv = Math.max(0.1, ((bData.kvMax || 10) * turns) / 4.0);
        r = Math.pow(3.6 / kv, 2) * 100;
      }

      rawElements.push({
        id: `comp_${c.id}`,
        type: 'valve',
        componentId: c.id,
        nodeU: u,
        nodeV: v,
        rHydraulic: Math.max(0.05, r),
        shutOffHeadKPa: 0,
        pumpSlope: 0,
        flowLps: 0,
      });
    } else if (c.type !== 'header_supply' && c.type !== 'header_return' && c.type !== 'expansion_tank') {
      if (c.ports.length >= 2) {
        const u = portToNode.get(`${c.id}:${c.ports[0].id}`)!;
        const v = portToNode.get(`${c.id}:${c.ports[1].id}`)!;
        if (u !== v) {
          rawElements.push({
            id: `comp_${c.id}`,
            type: 'pipe',
            componentId: c.id,
            nodeU: u,
            nodeV: v,
            rHydraulic: 0.02,
            shutOffHeadKPa: 0,
            pumpSlope: 0,
            flowLps: 0,
          });
        }
      }
    }
  });

  // 3. Agregação em Super-Ramos (Contração de nós em série)
  // Cria listas de adjacência
  const nodeDegrees = new Array(nodeCount).fill(0);
  const adj = new Map<number, Array<{ elem: NetworkElement; isForward: boolean }>>();
  for (let i = 0; i < nodeCount; i++) adj.set(i, []);

  rawElements.forEach((el) => {
    nodeDegrees[el.nodeU]++;
    nodeDegrees[el.nodeV]++;
    adj.get(el.nodeU)!.push({ elem: el, isForward: true });
    adj.get(el.nodeV)!.push({ elem: el, isForward: false });
  });

  // Nós de junção (grau !== 2, por exemplo barriletes ou derivações em T)
  const isJunction = new Array(nodeCount).fill(false);
  for (let i = 0; i < nodeCount; i++) {
    if (nodeDegrees[i] !== 2) {
      isJunction[i] = true;
    }
  }

  const superBranches: SuperBranch[] = [];
  const visitedElems = new Set<string>();

  // A) Rastrear ramos a partir de nós de junção
  for (let jNode = 0; jNode < nodeCount; jNode++) {
    if (!isJunction[jNode]) continue;

    const edges = adj.get(jNode) || [];
    for (const edge of edges) {
      if (visitedElems.has(edge.elem.id)) continue;

      const branchElems: NetworkElement[] = [];
      let currElem = edge.elem;
      let currForward = edge.isForward;
      let currNode = jNode;
      let nextNode = currForward ? currElem.nodeV : currElem.nodeU;

      branchElems.push(currElem);
      visitedElems.add(currElem.id);

      // Avançar enquanto o próximo nó for de grau 2 (série pura)
      while (!isJunction[nextNode] && nextNode !== jNode) {
        const nextEdges = (adj.get(nextNode) || []).filter((e) => e.elem.id !== currElem.id);
        if (nextEdges.length === 0) break;
        const nextEdge = nextEdges[0];
        currElem = nextEdge.elem;
        currForward = nextEdge.elem.nodeU === nextNode;
        currNode = nextNode;
        nextNode = currForward ? currElem.nodeV : currElem.nodeU;

        branchElems.push(currElem);
        visitedElems.add(currElem.id);
      }

      let totalR = 0;
      let totalH = 0;
      let totalSlope = 0;
      let isClosed = false;

      branchElems.forEach((e) => {
        totalR += e.rHydraulic;
        totalH += e.shutOffHeadKPa;
        totalSlope += e.pumpSlope;
        if (e.rHydraulic >= 1e8) isClosed = true;
      });

      superBranches.push({
        id: `sb_${superBranches.length}`,
        nodeU: jNode,
        nodeV: nextNode,
        elements: branchElems,
        totalResistance: totalR,
        totalPumpHeadKPa: totalH,
        totalPumpSlope: totalSlope,
        isClosed,
        flowLps: 0,
      });
    }
  }

  // B) Se a rede for uma malha única fechada (sem nós de derivação, todos grau 2)
  for (const el of rawElements) {
    if (visitedElems.has(el.id)) continue;

    const branchElems: NetworkElement[] = [];
    let currElem = el;
    let currNode = el.nodeU;
    let nextNode = el.nodeV;

    branchElems.push(currElem);
    visitedElems.add(currElem.id);

    const startNode = currNode;
    while (nextNode !== startNode) {
      const nextEdges = (adj.get(nextNode) || []).filter((e) => e.elem.id !== currElem.id);
      if (nextEdges.length === 0) break;
      const nextEdge = nextEdges[0];
      currElem = nextEdge.elem;
      const forward = nextEdge.elem.nodeU === nextNode;
      currNode = nextNode;
      nextNode = forward ? currElem.nodeV : currElem.nodeU;

      branchElems.push(currElem);
      visitedElems.add(currElem.id);
    }

    let totalR = 0;
    let totalH = 0;
    let totalSlope = 0;
    let isClosed = false;

    branchElems.forEach((e) => {
      totalR += e.rHydraulic;
      totalH += e.shutOffHeadKPa;
      totalSlope += e.pumpSlope;
      if (e.rHydraulic >= 1e8) isClosed = true;
    });

    superBranches.push({
      id: `sb_loop_${superBranches.length}`,
      nodeU: startNode,
      nodeV: startNode,
      elements: branchElems,
      totalResistance: totalR,
      totalPumpHeadKPa: totalH,
      totalPumpSlope: totalSlope,
      isClosed,
      flowLps: 0,
    });
  }

  // 4. Resolução das vazões dos Super-Ramos
  // Identificação do ponto de ancoragem estática (Tanque de expansão / Torre)
  let refNode = 0;
  let refPressureKPa = 200.0;
  components.forEach((c) => {
    if (c.type === 'expansion_tank' && c.ports[0]) {
      const expData = c.data as any;
      const p = expData?.prechargePressureKPa || 200.0;
      pipes.forEach((pipe) => {
        if (pipe.fromComponentId === c.id) {
          refNode = portToNode.get(`${pipe.toComponentId}:${pipe.toPortId}`) ?? 0;
          refPressureKPa = p;
        } else if (pipe.toComponentId === c.id) {
          refNode = portToNode.get(`${pipe.fromComponentId}:${pipe.fromPortId}`) ?? 0;
          refPressureKPa = p;
        }
      });
    }
  });

  const nodePressures = new Float64Array(Math.max(1, nodeCount)).fill(refPressureKPa);

  // A) Tratar malhas fechadas isoladas (nodeU === nodeV)
  superBranches.forEach((sb) => {
    if (sb.nodeU === sb.nodeV) {
      if (sb.isClosed || sb.totalPumpHeadKPa <= 0.1) {
        sb.flowLps = 0.0;
      } else {
        const rEquiv = Math.max(0.01, sb.totalResistance + sb.totalPumpSlope);
        sb.flowLps = Math.sqrt(sb.totalPumpHeadKPa / rEquiv);
      }
    }
  });

  // B) Resolver pressões nodais para redes ramificadas (Barriletes)
  const junctionNodes = Array.from({ length: nodeCount }, (_, i) => i).filter((i) => isJunction[i]);
  if (junctionNodes.length > 0) {
    // Solucionador Newton-Raphson rápido e condicionado nos nós de derivação
    const maxIter = 40;
    for (let iter = 0; iter < maxIter; iter++) {
      let maxRes = 0;

      for (const jNode of junctionNodes) {
        if (jNode === refNode) continue;

        let netFlow = 0;
        let dNetFlow = 0;

        for (const sb of superBranches) {
          if (sb.nodeU === sb.nodeV) continue;

          if (sb.nodeU === jNode || sb.nodeV === jNode) {
            const isU = sb.nodeU === jNode;
            const other = isU ? sb.nodeV : sb.nodeU;
            const Pu = nodePressures[sb.nodeU];
            const Pv = nodePressures[sb.nodeV];
            const deltaH = Pu - Pv + sb.totalPumpHeadKPa;
            const absH = Math.abs(deltaH);
            const r = Math.max(0.01, sb.totalResistance + sb.totalPumpSlope);

            let flowUtoV = 0;
            let dQ_dH = 0;
            if (sb.isClosed) {
              flowUtoV = 0;
              dQ_dH = 0;
            } else if (absH > 0.01) {
              flowUtoV = (deltaH >= 0 ? 1 : -1) * Math.sqrt(absH / r);
              dQ_dH = 1 / (2 * Math.sqrt(r * absH));
            } else {
              flowUtoV = deltaH / Math.sqrt(r * 0.01);
              dQ_dH = 1 / Math.sqrt(r * 0.01);
            }

            const flowIn = isU ? -flowUtoV : flowUtoV;
            netFlow += flowIn;
            dNetFlow -= dQ_dH;
          }
        }

        maxRes = Math.max(maxRes, Math.abs(netFlow));
        if (Math.abs(dNetFlow) > 1e-6) {
          const deltaP = -netFlow / dNetFlow;
          nodePressures[jNode] += Math.max(-40, Math.min(40, deltaP));
        }
      }

      if (maxRes < 0.001) break;
    }

    // Calcular vazões dos super-ramos abertos
    superBranches.forEach((sb) => {
      if (sb.nodeU !== sb.nodeV) {
        if (sb.isClosed) {
          sb.flowLps = 0;
        } else {
          const deltaH = nodePressures[sb.nodeU] - nodePressures[sb.nodeV] + sb.totalPumpHeadKPa;
          const absH = Math.abs(deltaH);
          const r = Math.max(0.01, sb.totalResistance + sb.totalPumpSlope);
          sb.flowLps = (deltaH >= 0 ? 1 : -1) * Math.sqrt(absH / r);
        }
      }
    });
  }

  // 5. ATRIBUIÇÃO ESTRITA DE KIRCHHOFF:
  // Todos os elementos (tubos e componentes) do Super-Ramo recebem a MESMA vazão
  const elemFlowMap = new Map<string, number>();
  superBranches.forEach((sb) => {
    sb.elements.forEach((el) => {
      el.flowLps = sb.flowLps;
      elemFlowMap.set(el.id, sb.flowLps);
    });
  });

  // Mapear vazão por componente e tubulação
  const compFlowMap = new Map<string, number>();
  const pipeFlowMap = new Map<string, number>();

  rawElements.forEach((el) => {
    if (el.componentId) {
      compFlowMap.set(el.componentId, el.flowLps);
    }
    if (el.pipeId) {
      pipeFlowMap.set(el.pipeId, el.flowLps);
    }
  });

  // Atualizar pressões nodais intermediárias ao longo dos super-ramos para coerência física
  superBranches.forEach((sb) => {
    let currP = nodePressures[sb.nodeU];
    const q = Math.abs(sb.flowLps);
    sb.elements.forEach((el) => {
      const drop = el.rHydraulic * Math.pow(q, 2) - el.shutOffHeadKPa + el.pumpSlope * Math.pow(q, 2);
      currP -= drop;
      if (!isJunction[el.nodeV]) {
        nodePressures[el.nodeV] = currP;
      }
    });
  });

  // 6. Solucionador Térmico Coerente (Demanda Real do Chiller e Cargas Térmicas em TR)
  const nodeTemps = new Float64Array(Math.max(1, nodeCount)).fill(12.0);

  // Identificar portas e nós do circuito de condensação
  const condenserNodes = new Set<number>();
  components.forEach((c) => {
    if (c.type === 'cooling_tower') {
      c.ports.forEach((p) => {
        const n = portToNode.get(`${c.id}:${p.id}`);
        if (n !== undefined) condenserNodes.add(n);
      });
    } else if (c.type === 'chiller') {
      const condIn = c.ports.find((p) => p.id === 'cond_in');
      const condOut = c.ports.find((p) => p.id === 'cond_out');
      if (condIn) {
        const n = portToNode.get(`${c.id}:${condIn.id}`);
        if (n !== undefined) condenserNodes.add(n);
      }
      if (condOut) {
        const n = portToNode.get(`${c.id}:${condOut.id}`);
        if (n !== undefined) condenserNodes.add(n);
      }
    } else if (c.type === 'pump' && (c.data as PumpData).pumpType === 'condenser_water') {
      c.ports.forEach((p) => {
        const n = portToNode.get(`${c.id}:${p.id}`);
        if (n !== undefined) condenserNodes.add(n);
      });
    }
  });

  // Marcar nós conectados por tubulações de condensação
  pipes.forEach((p) => {
    if (p.circuitType === 'condenser') {
      const u = portToNode.get(`${p.fromComponentId}:${p.fromPortId}`);
      const v = portToNode.get(`${p.toComponentId}:${p.toPortId}`);
      if (u !== undefined) condenserNodes.add(u);
      if (v !== undefined) condenserNodes.add(v);
    }
  });

  // Inicializar nós do circuito de condensação com a temperatura de saída da torre / condensador
  condenserNodes.forEach((n) => {
    nodeTemps[n] = 28.8;
  });

  // Loop de iteração térmica (Advecção e balanço de entalpia com preservação de fronteiras ativas)
  for (let tIter = 0; tIter < 20; tIter++) {
    const currentTemps = Float64Array.from(nodeTemps);
    const nextTemps = Float64Array.from(nodeTemps);

    // Mapeamento das temperaturas de saída (tLeaving) de cada elemento da rede
    const elementLeavingMap = new Map<string, number>();

    // A) Chillers: Resfriam no evaporador e aquecem no condensador
    let totalChillerDeliveredKW = 0;
    let totalCompressorWorkKW = 0;

    components.forEach((c) => {
      if (c.type === 'chiller') {
        const chData = c.data as ChillerData;
        const flow = Math.abs(compFlowMap.get(c.id) || 0);
        const evapIn = c.ports.find((p) => p.id === 'in' || p.id === 'evap_in') || c.ports[0];
        const nIn = portToNode.get(`${c.id}:${evapIn.id}`)!;
        const tIn = currentTemps[nIn];
        const targetTemp = chData.targetLeavingTempC || 7.0;
        const ratedKW = chData.ratedCapacityKW || 120.0;

        let deliveredKW = 0;
        let tLeavingEvap = tIn;

        if (flow > 0.05 && chData.status === 'running') {
          const neededDrop = Math.max(0, tIn - targetTemp);
          const neededKW = flow * WATER_CP * neededDrop;
          if (neededKW <= ratedKW) {
            deliveredKW = neededKW;
            tLeavingEvap = targetTemp;
          } else {
            deliveredKW = ratedKW;
            const achievedDrop = ratedKW / (flow * WATER_CP);
            tLeavingEvap = tIn - achievedDrop;
          }
          totalChillerDeliveredKW += deliveredKW;
          const wComp = deliveredKW / Math.max(2.5, chData.cop || 5.2) + 0.3;
          totalCompressorWorkKW += wComp;
        }
        elementLeavingMap.set(`comp_${c.id}`, tLeavingEvap);

        // Condensador do chiller
        const condIn = c.ports.find((p) => p.id === 'cond_in');
        if (condIn) {
          const nCondIn = portToNode.get(`${c.id}:${condIn.id}`)!;
          const tCondIn = currentTemps[nCondIn];
          const condFlow = Math.abs(compFlowMap.get(`${c.id}_cond`) || 0);
          let tLeavingCond = tCondIn;

          if (condFlow > 0.05 && chData.status === 'running') {
            const wComp = deliveredKW / Math.max(2.5, chData.cop || 5.2) + 0.3;
            const qCond = deliveredKW + wComp;
            const deltaTCond = qCond / (condFlow * WATER_CP);
            tLeavingCond = tCondIn + deltaTCond;
          }
          elementLeavingMap.set(`comp_${c.id}_cond`, tLeavingCond);
        }
      }
    });

    // B) Fancoils / Serpentinas aquecem a água gelada
    components.forEach((c) => {
      if (c.type === 'fancoil') {
        const fcData = c.data as FanCoilData;
        const flow = Math.abs(compFlowMap.get(c.id) || 0);
        const inPort = c.ports.find((p) => p.id === 'in') || c.ports[0];
        const nIn = portToNode.get(`${c.id}:${inPort.id}`)!;
        const tIn = currentTemps[nIn];

        let tLeaving = tIn;
        if (flow > 0.05) {
          const loadKW = fcData.roomHeatLoadKW || 35.0;
          const maxTheoreticalKW = flow * WATER_CP * Math.max(0, fcData.roomTempC - tIn) * 0.92;
          const deliveredKW = Math.min(loadKW, maxTheoreticalKW);
          const deltaT = deliveredKW / (flow * WATER_CP);
          tLeaving = tIn + deltaT;
        }
        elementLeavingMap.set(`comp_${c.id}`, tLeaving);
      }
    });

    // C) Torre de Resfriamento arrefece a água de condensação
    components.forEach((c) => {
      if (c.type === 'cooling_tower') {
        const ctData = c.data as CoolingTowerData;
        const flow = Math.abs(compFlowMap.get(c.id) || 0);
        const inPort = c.ports.find((p) => p.id === 'in') || c.ports[0];
        const nIn = portToNode.get(`${c.id}:${inPort.id}`)!;
        const tIn = currentTemps[nIn];

        let tLeaving = tIn;
        const isRunning = ctData.status !== 'off' && (ctData.fanSpeedPercent ?? 100) > 0;
        if (flow > 0.05 && isRunning) {
          const fanSpeed = Math.max(5, ctData.fanSpeedPercent || 100);
          const approachEff = ctData.approachTempC * Math.sqrt(100 / fanSpeed);
          const tCold = ctData.wetBulbTempC + approachEff;
          tLeaving = Math.max(ctData.wetBulbTempC + 0.5, Math.min(tIn - 0.5, tCold));
        }
        elementLeavingMap.set(`comp_${c.id}`, tLeaving);
      }
    });

    // D) Elementos Passivos: Tubos, Bombas, Válvulas (advecção sem salto térmico)
    rawElements.forEach((el) => {
      if (elementLeavingMap.has(el.id)) return;

      if (el.flowLps >= 0) {
        elementLeavingMap.set(el.id, currentTemps[el.nodeU]);
      } else {
        elementLeavingMap.set(el.id, currentTemps[el.nodeV]);
      }
    });

    // E) Mistura nos nós / barriletes (Kirchhoff Térmico: soma ponderada de entalpia)
    for (let i = 0; i < nodeCount; i++) {
      let sumH = 0;
      let sumFlowIn = 0;

      rawElements.forEach((el) => {
        const tLeaving = elementLeavingMap.get(el.id) ?? currentTemps[el.nodeU];

        if (el.nodeV === i && el.flowLps > 0.01) {
          sumH += el.flowLps * tLeaving;
          sumFlowIn += el.flowLps;
        } else if (el.nodeU === i && el.flowLps < -0.01) {
          sumH += Math.abs(el.flowLps) * tLeaving;
          sumFlowIn += Math.abs(el.flowLps);
        }
      });

      if (sumFlowIn > 0.001) {
        nextTemps[i] = sumH / sumFlowIn;
      } else {
        nextTemps[i] = currentTemps[i];
      }
    }

    for (let i = 0; i < nodeCount; i++) {
      nodeTemps[i] = nextTemps[i];
    }
  }

  // 7. Consolidação de Resultados dos Componentes
  const componentResults: Record<string, any> = {};
  let totalCoolingKW = 0;
  let totalElectricKW = 0;
  let totalCirculationLps = 0;
  let totalHeatRejectionKW = 0;
  let totalCondenserFlowLps = 0;
  let sumCondenserTempIn = 0;
  let sumCondenserTempOut = 0;
  let condenserCount = 0;
  let chillerSupplyTempSum = 0;
  let chillerReturnTempSum = 0;
  let runningChillerCount = 0;
  const alarms: string[] = [];

  components.forEach((c) => {
    const flowLps = Math.abs(compFlowMap.get(c.id) || 0);
    const flowM3h = flowLps * 3.6;

    const inPort = c.ports.find((p) => p.id === 'in' || p.id === 'evap_in') || c.ports[0];
    const outPort = c.ports.find((p) => p.id === 'out' || p.id === 'evap_out') || c.ports[1] || c.ports[0];
    const nodeIn = inPort ? portToNode.get(`${c.id}:${inPort.id}`) ?? 0 : 0;
    const nodeOut = outPort ? portToNode.get(`${c.id}:${outPort.id}`) ?? 0 : 0;

    const pIn = nodePressures[nodeIn];
    const pOut = nodePressures[nodeOut];
    const tIn = nodeTemps[nodeIn];
    const tOut = nodeTemps[nodeOut];

    const compAlarms: string[] = [];

    if (c.type === 'pump') {
      const pData = c.data as PumpData;
      const speedRatio = pData.status === 'running' ? Math.max(0, (pData.speedPercent ?? 100) / 100) : 0;
      const ratedHeadKPa = pData.ratedHeadM * 9.80665;
      const shutOffHeadKPa = 1.25 * ratedHeadKPa * Math.pow(speedRatio, 2);
      const ratedFlow = Math.max(1.0, pData.ratedFlowLps || 6.0);
      const pumpSlope = (0.25 * ratedHeadKPa) / Math.pow(ratedFlow, 2);

      const headKPa = pData.status === 'running' ? Math.max(0, shutOffHeadKPa - pumpSlope * Math.pow(flowLps, 2)) : 0;
      const pHydraulic = (headKPa * flowLps) / 1000;
      const pElectric = pData.status === 'running' ? pHydraulic / Math.max(0.4, pData.efficiency || 0.75) + 0.15 : 0;
      totalElectricKW += pElectric;

      if (pData.pumpType === 'condenser_water') {
        totalCondenserFlowLps += flowLps;
      } else {
        totalCirculationLps += flowLps;
      }

      if (pData.status === 'running' && flowLps < 0.15) {
        compAlarms.push('Ponto cego (Deadhead): Bomba operando contra válvula/circuito fechado (Vazão Zero)!');
      }

      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: -headKPa,
        tempInC: tIn,
        tempOutC: tIn,
        powerElectricKW: pElectric,
        alarms: compAlarms,
      };
    } else if (c.type === 'cooling_tower') {
      const ctData = c.data as CoolingTowerData;
      const isTowerRunning = ctData.status !== 'off' && (ctData.fanSpeedPercent ?? 100) > 0;
      const fanSpeed = isTowerRunning ? Math.max(5, ctData.fanSpeedPercent || 100) : 0;
      const fanPower = isTowerRunning ? (ctData.fanPowerKW || 4.0) * Math.pow(fanSpeed / 100, 2.5) : 0;
      totalElectricKW += fanPower;

      let heatRejectionDelivered = 0;
      if (isTowerRunning && flowLps > 0.1) {
        const coolingRange = Math.max(0, tIn - tOut);
        heatRejectionDelivered = flowLps * WATER_CP * coolingRange;
        totalHeatRejectionKW += heatRejectionDelivered;
      } else if (!isTowerRunning) {
        compAlarms.push(
          'Torre de Resfriamento Parada (Ventilador 0%): Sem dissipação de calor! A água de condensação irá superaquecer e desarmar o chiller.'
        );
      }

      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: Math.abs(pIn - pOut),
        tempInC: tIn,
        tempOutC: tOut,
        deltaTC: Math.abs(tIn - tOut),
        powerElectricKW: fanPower,
        heatRejectionKW: heatRejectionDelivered,
        heatRejectionTR: heatRejectionDelivered / KW_PER_TR,
        dryBulbTempC: ctData.dryBulbTempC || 32.0,
        wetBulbTempC: ctData.wetBulbTempC || 24.0,
        approachTempC: ctData.approachTempC || 4.0,
        rangeDeltaTC: Math.max(0, tIn - tOut),
        operatingStatus: !isTowerRunning ? 'off' : fanSpeed < 100 ? 'fan_reduced' : 'running',
        alarms: compAlarms,
      };
    } else if (c.type === 'chiller') {
      const chData = c.data as ChillerData;
      const refrigerantName = chData.refrigerantType || 'R134a';

      // Condensador
      const condFlowLps = Math.abs(compFlowMap.get(`${c.id}_cond`) || 0);
      let condInTemp = 29.5;
      let condOutTemp = 35.0;

      const condInPort = c.ports.find((p) => p.id === 'cond_in');
      const condOutPort = c.ports.find((p) => p.id === 'cond_out');
      if (condInPort && condOutPort) {
        const nCondIn = portToNode.get(`${c.id}:${condInPort.id}`) ?? 0;
        const nCondOut = portToNode.get(`${c.id}:${condOutPort.id}`) ?? 0;
        condInTemp = nodeTemps[nCondIn];
        condOutTemp = nodeTemps[nCondOut];
      }

      // Verificação de desarme por alta pressão (HP Cutout)
      const condSatTempC = condOutTemp + 2.0;
      const condSat = getRefrigerantSaturationPressure(condSatTempC, refrigerantName);
      const hpTripLimitBar = chData.highPressureTripBar || (refrigerantName === 'R410A' ? 28.0 : 16.5);
      const hpWarningLimitBar = refrigerantName === 'R410A' ? 23.5 : 13.5;

      const isHighPressureTrip = condSat.pGaugeBar >= hpTripLimitBar || condOutTemp >= 55.0;
      const isHighPressureAlarm = condSat.pGaugeBar >= hpWarningLimitBar;

      if (isHighPressureTrip && chData.status === 'running') {
        chData.status = 'tripped';
        chData.tripReason = `Desarme por Pressostato de Alta Pressão (HP Cutout): P_descarga atingiu ${condSat.pGaugeBar.toFixed(1)} bar(g) (Limite: ${hpTripLimitBar.toFixed(1)} bar)! Causa: Torre de resfriamento parada ou falta de vazão no condensador. Compressor desligado para proteção mecânica!`;
      }

      const ratedKW = chData.ratedCapacityKW || 120.0;
      const ratedTR = ratedKW / KW_PER_TR;
      const targetTemp = chData.targetLeavingTempC || 7.0;

      let coolingDeliveredKW = 0;
      let neededKW = 0;
      let loadPercent = 0;
      let isOverloaded = false;

      if (chData.status === 'running' && flowLps > 0.05) {
        const targetDrop = Math.max(0, tIn - targetTemp);
        neededKW = flowLps * WATER_CP * targetDrop;
        coolingDeliveredKW = Math.min(ratedKW, neededKW);
        loadPercent = ratedKW > 0 ? (neededKW / ratedKW) * 100 : 0;
        isOverloaded = loadPercent > 100.5;

        runningChillerCount++;
        chillerSupplyTempSum += tOut;
        chillerReturnTempSum += tIn;

        if (isOverloaded) {
          compAlarms.push(
            `🚨 Sobrecarga Térmica no Chiller: Demanda (${(neededKW / KW_PER_TR).toFixed(1)} TR) supera a capacidade nominal de ${ratedTR.toFixed(1)} TR (${loadPercent.toFixed(0)}% de carga)! Água de saída subiu para ${tOut.toFixed(1)}°C (Setpoint de ${targetTemp.toFixed(1)}°C não atingido).`
          );
        }
      } else if (chData.status === 'tripped') {
        compAlarms.push(`🚨 Chiller Desarmado: ${chData.tripReason || 'Intertravamento de Proteção'}`);
      }

      const pElectric =
        chData.status === 'running' && coolingDeliveredKW > 0
          ? coolingDeliveredKW / Math.max(2.5, chData.cop || 5.2) + 0.5
          : 0.1;
      totalElectricKW += pElectric;
      totalCoolingKW += coolingDeliveredKW;

      const heatRejectionKW = coolingDeliveredKW > 0 ? coolingDeliveredKW + pElectric : 0;
      totalHeatRejectionKW += heatRejectionKW;

      if (condInPort && condOutPort) {
        sumCondenserTempIn += condInTemp;
        sumCondenserTempOut += condOutTemp;
        condenserCount++;

        if (chData.status === 'running' && condFlowLps < 1.0) {
          compAlarms.push('Alta Pressão de Condensação: Vazão de água de condensação crítica (< 1.0 L/s)');
        }
      }

      const evapSatTempC = tOut - 3.0;
      const evapSat = getRefrigerantSaturationPressure(evapSatTempC, refrigerantName);
      const suctionPressureBar = evapSat.pGaugeBar;
      const dischargePressureBar = condSat.pGaugeBar;
      const compressionRatio = evapSat.pAbsBar > 0.05 ? condSat.pAbsBar / evapSat.pAbsBar : 1.0;

      if (isHighPressureAlarm && !isHighPressureTrip && chData.status === 'running') {
        compAlarms.push(
          `⚠️ Alerta de Alta Pressão de Descarga: ${dischargePressureBar.toFixed(1)} bar(g) (Limite HP: ${hpTripLimitBar.toFixed(1)} bar). Verifique a torre de resfriamento!`
        );
      }

      if (chData.status === 'running' && flowLps < (chData.minFlowLps || 2.0)) {
        compAlarms.push(`Baixa Vazão no Evaporador (< ${chData.minFlowLps || 2.0} L/s): Risco de congelamento!`);
      }

      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: Math.abs(pIn - pOut),
        tempInC: tIn,
        tempOutC: tOut,
        deltaTC: Math.abs(tIn - tOut),
        loadPercent,
        isOverloaded,
        powerElectricKW: pElectric,
        powerCoolingKW: coolingDeliveredKW,
        coolingTR: coolingDeliveredKW / KW_PER_TR,
        demandKW: neededKW,
        demandTR: neededKW / KW_PER_TR,
        ratedCapacityTR: ratedTR,
        heatRejectionKW,
        heatRejectionTR: heatRejectionKW / KW_PER_TR,
        condenserHeatRejectionKW: heatRejectionKW,
        condenserHeatRejectionTR: heatRejectionKW / KW_PER_TR,
        condenserFlowLps: condFlowLps,
        condenserTempInC: condInTemp,
        condenserTempOutC: condOutTemp,
        condenserDeltaTC: Math.max(0, condOutTemp - condInTemp),
        operatingStatus: chData.status === 'tripped' ? 'tripped' : chData.status === 'off' ? 'off' : isOverloaded ? 'overloaded' : 'running',
        refrigerantName,
        evapSatTempC,
        condSatTempC,
        suctionPressureBar,
        dischargePressureBar,
        compressionRatio,
        isHighPressureAlarm,
        isHighPressureTrip,
        tripReason: chData.tripReason,
        alarms: compAlarms,
      };
    } else if (c.type === 'fancoil') {
      const fcData = c.data as FanCoilData;
      let coolingDeliveredKW = 0;
      let roomTemp = fcData.roomTempC;
      const loadKW = fcData.roomHeatLoadKW || 35.0;

      if (flowLps > 0.05) {
        const deltaT = Math.max(0, tOut - tIn);
        coolingDeliveredKW = flowLps * WATER_CP * deltaT;
        const heatUnmet = loadKW - coolingDeliveredKW;
        roomTemp = Math.max(18, Math.min(32, fcData.targetRoomTempC + heatUnmet * 0.4));
      } else {
        roomTemp = Math.min(35, fcData.roomTempC + 2.5);
      }

      if (coolingDeliveredKW < loadKW * 0.7) {
        compAlarms.push(`Sub-resfriamento: Sala a ${roomTemp.toFixed(1)}°C (Carga térmica de ${(loadKW / KW_PER_TR).toFixed(1)} TR não atendida)`);
      }

      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: Math.abs(pIn - pOut),
        tempInC: tIn,
        tempOutC: tOut,
        powerCoolingKW: coolingDeliveredKW,
        coolingTR: coolingDeliveredKW / KW_PER_TR,
        roomHeatLoadTR: loadKW / KW_PER_TR,
        currentRoomTempC: roomTemp,
        alarms: compAlarms,
      };
    } else if (c.type === 'valve_manual') {
      const vData = c.data as ValveManualData;
      const isOpen = vData.isOpen !== false && (vData.openingPercent === undefined || vData.openingPercent > 0);
      const openPct = isOpen ? (vData.openingPercent ?? 100) : 0;

      if (!isOpen || openPct <= 0.01) {
        compAlarms.push('Válvula Manual FECHADA (0%): Ramal 100% bloqueado / isolado da circulação.');
      }

      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: Math.abs(pIn - pOut),
        isOpen,
        openingPercent: openPct,
        tempInC: tIn,
        tempOutC: tOut,
        alarms: compAlarms,
      };
    } else if (c.type === 'expansion_tank') {
      const expData = c.data as any;
      const precharge = expData?.prechargePressureKPa || 200.0;
      const expansionVol = Math.max(0.5, (expData?.volumeLiters || 300) * 0.05);

      componentResults[c.id] = {
        flowLps: 0.0,
        flowM3h: 0.0,
        pressureDropKPa: 0.0,
        staticPressureKPa: precharge,
        expansionVolumeLiters: expansionVol,
        tempInC: tIn,
        tempOutC: tIn,
        alarms: compAlarms,
      };
    } else if (c.type === 'header_supply' || c.type === 'header_return') {
      // Barrilete: Kirchhoff local verificado
      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: 0.5, // Perda de carga desprezível em barrilete dimensionado
        tempInC: tIn,
        tempOutC: tOut,
        alarms: compAlarms,
      };
    } else {
      componentResults[c.id] = {
        flowLps,
        flowM3h,
        pressureDropKPa: Math.abs(pIn - pOut),
        tempInC: tIn,
        tempOutC: tOut,
        alarms: compAlarms,
      };
    }

    if (compAlarms.length > 0) {
      alarms.push(...compAlarms.map((a) => `${c.name}: ${a}`));
    }
  });

  // 8. Resultados dos trechos de tubulação
  const pipeResults: Record<string, PipeSimulationResult> = {};

  pipes.forEach((p) => {
    const fromComp = compMap.get(p.fromComponentId);
    const toComp = compMap.get(p.toComponentId);

    // Se o tubo conecta um tanque de expansão, ele opera em regime estático puro (PONPC)
    if (fromComp?.type === 'expansion_tank' || toComp?.type === 'expansion_tank') {
      const otherComp = fromComp?.type === 'expansion_tank' ? toComp : fromComp;
      const keyOther =
        fromComp?.type === 'expansion_tank'
          ? `${p.toComponentId}:${p.toPortId}`
          : `${p.fromComponentId}:${p.fromPortId}`;
      const nodeOther = portToNode.get(keyOther) ?? 0;
      const staticTemp = nodeTemps[nodeOther] ?? 12.0;

      pipeResults[p.id] = {
        flowLps: 0.0,
        flowM3h: 0.0,
        velocityMs: 0.0,
        pressureDropKPa: 0.0,
        pressureDropPerMeterKPa: 0.0,
        tempC: staticTemp,
        tempInC: staticTemp,
        tempOutC: staticTemp,
        circuitType: p.circuitType || 'chilled',
        direction: 0,
        warning: 'Ponto Neutro (PONPC): Vazão nula em regime permanente (circuito fechado incompressível)',
      };
      return;
    }

    const flowLpsRaw = pipeFlowMap.get(p.id) || 0;
    const flowLps = Math.abs(flowLpsRaw);
    const direction = flowLps < 0.001 ? 0 : flowLpsRaw > 0 ? 1 : -1;

    const hydraulics = calculatePipeHydraulics(flowLps, p.diameterMm, p.lengthM, p.roughnessMm);

    let warning: string | undefined;
    if (hydraulics.velocity > 2.5) {
      warning = `Alta velocidade (${hydraulics.velocity.toFixed(2)} m/s): Risco de ruído acústico e erosão precoce`;
    } else if (flowLps > 0.05 && hydraulics.velocity < 0.4) {
      warning = `Baixa velocidade (${hydraulics.velocity.toFixed(2)} m/s): Risco de decantação e acúmulo de ar (< 0.5 m/s)`;
    }

    const keyU = `${p.fromComponentId}:${p.fromPortId}`;
    const keyV = `${p.toComponentId}:${p.toPortId}`;
    const nodeU = portToNode.get(keyU) ?? 0;
    const nodeV = portToNode.get(keyV) ?? 0;
    const tU = nodeTemps[nodeU] ?? 10.0;
    const tV = nodeTemps[nodeV] ?? 10.0;
    const tempInC = direction >= 0 ? tU : tV;
    const tempOutC = direction >= 0 ? tV : tU;
    const tempC = tempInC;

    pipeResults[p.id] = {
      flowLps,
      flowM3h: flowLps * 3.6,
      velocityMs: hydraulics.velocity,
      pressureDropKPa: hydraulics.totalDropKPa,
      pressureDropPerMeterKPa: hydraulics.dropPerMeterKPa,
      tempC,
      tempInC,
      tempOutC,
      circuitType: p.circuitType || (tempC > 20 ? 'condenser' : 'chilled'),
      direction,
      warning,
    };
  });

  // Métricas do Sistema
  const avgSupplyTemp = runningChillerCount > 0 ? chillerSupplyTempSum / runningChillerCount : 7.0;
  const avgReturnTemp = runningChillerCount > 0 ? chillerReturnTempSum / runningChillerCount : (totalCirculationLps > 0.1 ? avgSupplyTemp + totalCoolingKW / (totalCirculationLps * WATER_CP) : 12.0);
  const systemDeltaT = Math.max(0, avgReturnTemp - avgSupplyTemp);
  const isLowDeltaTSyndrome = systemDeltaT < 3.2 && totalCirculationLps > 2.0;

  if (isLowDeltaTSyndrome) {
    alarms.push('Síndrome do Baixo ΔT detectada: Diferencial de temperatura reduzido (< 3.2°C) desperdiça bombeamento.');
  }

  const systemCOP = totalElectricKW > 0 ? totalCoolingKW / totalElectricKW : 0;

  return {
    timestamp,
    components: componentResults,
    pipes: pipeResults,
    systemMetrics: {
      totalCoolingKW,
      totalCoolingTR: totalCoolingKW / KW_PER_TR,
      totalHeatRejectionKW,
      totalHeatRejectionTR: totalHeatRejectionKW / KW_PER_TR,
      totalElectricKW,
      systemCOP,
      totalCirculationLps,
      totalCirculationM3h: totalCirculationLps * 3.6,
      totalCondenserFlowLps,
      averageSupplyTempC: avgSupplyTemp,
      averageReturnTempC: avgReturnTemp,
      averageCondenserWaterInC: condenserCount > 0 ? sumCondenserTempIn / condenserCount : 29.5,
      averageCondenserWaterOutC: condenserCount > 0 ? sumCondenserTempOut / condenserCount : 35.0,
      systemDeltaTC: systemDeltaT,
      isLowDeltaTSyndrome,
      activeAlarms: alarms,
    },
  };
}
