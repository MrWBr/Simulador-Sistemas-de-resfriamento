export type ComponentType =
  | 'chiller'
  | 'pump'
  | 'cooling_tower'
  | 'fancoil'
  | 'valve_manual'
  | 'valve_control'
  | 'valve_balancing'
  | 'valve_check'
  | 'header_supply'
  | 'header_return'
  | 'expansion_tank'
  | 'sensor_pressure'
  | 'sensor_flow'
  | 'sensor_temp';

export type UnitSystem = 'metric' | 'imperial';

export interface Port {
  id: string;
  componentId: string;
  type: 'in' | 'out' | 'bidirectional';
  label: string;
  xRel: number; // relative to component width (0 to 1)
  yRel: number; // relative to component height (0 to 1)
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface ChillerData {
  ratedCapacityKW: number; // e.g. 100 kW (~28.4 TR)
  targetLeavingTempC: number; // e.g. 7 °C
  cop: number; // Coefficient of Performance, e.g. 5.2
  minFlowLps: number; // e.g. 1.5 L/s
  internalResistance: number; // kPa / (L/s)^2
  coolingType?: 'water_cooled' | 'air_cooled'; // Resfriado a água (com condensador) ou ar
  condenserType?: 'water_cooled' | 'air_cooled';
  condenserResistance?: number; // resistência do feixe do condensador
  refrigerantType?: 'R134a' | 'R410A';
  highPressureTripBar?: number; // Limite de desarme de alta pressão (pressostato de alta)
  status: 'running' | 'tripped' | 'off';
  tripReason?: string;
}

export interface CoolingTowerData {
  wetBulbTempC: number; // Temperatura de bulbo úmido (°C), ex: 24.0°C
  dryBulbTempC?: number; // Temperatura de bulbo seco / ambiente (°C), ex: 32.0°C
  approachTempC: number; // Aproximação (°C), ex: 4.0°C
  rangeC?: number; // Salto térmico (°C), ex: 5.5°C
  rangeDeltaTC?: number;
  fanSpeedPercent: number; // 0 a 100%
  ratedCapacityKW?: number; // Capacidade nominal de rejeição térmica (kW), ex: 150 kW
  ratedHeatRejectionKW?: number;
  designFlowLps?: number;
  fanPowerKW: number; // Potência elétrica dos ventiladores (kW), ex: 4.5 kW
  internalResistance?: number; // Perda de carga (bacia/aspersores)
  status: 'running' | 'off';
}

export interface PumpData {
  ratedHeadM: number; // e.g. 20 mH2O (~196 kPa)
  ratedFlowLps: number; // e.g. 6.0 L/s
  speedPercent: number; // 0 to 100%
  efficiency: number; // 0.75
  pumpType?: 'primary_chw' | 'secondary_chw' | 'condenser_water';
  status: 'running' | 'off';
}

export interface FanCoilData {
  roomHeatLoadKW: number; // e.g. 15 kW
  roomTempC: number; // e.g. 24 °C
  designDeltaTC: number; // e.g. 5 °C (7 -> 12)
  valvePositionPercent: number; // 0 to 100%
  internalResistance: number; // kPa / (L/s)^2
  isAutoControlled: boolean; // auto modulate valve to maintain 22°C
  targetRoomTempC: number;
}

export interface ValveManualData {
  isOpen: boolean; // true = 100% aberta, false = 0% bloqueada
  openingPercent: number; // 0 a 100%
  kvMax: number; // m3/h @ 1 bar drop, e.g. 25
  valveType: 'ball' | 'butterfly';
}

export interface ValveControlData {
  valveType: 'modulating_2way' | 'isolation_ball';
  openingPercent: number; // 0 to 100%
  kvMax: number; // m3/h @ 1 bar drop, e.g. 16
  characteristic: 'equal_percentage' | 'linear';
}

export interface ValveBalancingData {
  settingTurns: number; // 0.0 to 4.0
  kvMax: number; // e.g. 10
}

export interface HeaderData {
  headerType?: 'distribution' | 'collector'; // Barrilete de Distribuição (1 IN -> N OUTs) ou Coletor (N INs -> 1 OUT)
  numBranches?: number; // Número de ramais (2, 3, 4, 5, 6)
  numPorts?: number;
  lengthM: number;
  diameterMm: number;
}

export interface ExpansionTankData {
  prechargePressureKPa: number; // e.g. 200 kPa (2.0 bar)
  volumeLiters: number;
}

export interface SensorData {
  type: 'pressure' | 'flow' | 'temp' | 'energy';
}

export interface SystemComponent {
  id: string;
  type: ComponentType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  ports: Port[];
  data:
    | ChillerData
    | CoolingTowerData
    | PumpData
    | FanCoilData
    | ValveManualData
    | ValveControlData
    | ValveBalancingData
    | HeaderData
    | ExpansionTankData
    | SensorData;
}

export interface PipeSegment {
  id: string;
  fromComponentId: string;
  fromPortId: string;
  toComponentId: string;
  toPortId: string;
  diameterMm: number; // e.g. 50 mm (DN50 / 2")
  lengthM: number; // e.g. 10 meters
  roughnessMm: number; // 0.045 mm (commercial steel)
  circuitType?: 'chilled' | 'condenser'; // tipo de circuito (água gelada ou água de condensação)
  insulation: 'standard' | 'uninsulated' | 'high_spec';
  isLeakSimulated?: boolean; // vazamento simulado intencionalmente na tubulação
}

export interface ComponentSimulationResult {
  flowLps: number; // L/s
  flowM3h: number; // m3/h
  pressureDropKPa: number; // kPa
  tempInC: number;
  tempOutC: number;
  deltaTC?: number;
  powerElectricKW?: number;
  powerCoolingKW?: number;
  coolingTR?: number; // Carga em TR
  demandKW?: number;
  demandTR?: number;
  ratedCapacityTR?: number;
  roomHeatLoadTR?: number;
  heatRejectionKW?: number; // Remoção de calor rejeitada no condensador/torre
  heatRejectionTR?: number; // Rejeição em TR
  condenserHeatRejectionKW?: number;
  condenserHeatRejectionTR?: number;
  condenserFlowLps?: number;
  condenserTempInC?: number;
  condenserTempOutC?: number;
  condenserDeltaTC?: number;
  dryBulbTempC?: number; // Temperatura ambiente (bulbo seco)
  wetBulbTempC?: number; // Bulbo úmido da torre
  approachTempC?: number; // Aproximação da torre
  rangeDeltaTC?: number;
  operatingStatus?: string; // 'running' | 'overloaded' | 'tripped' | 'off' | 'deadhead' | 'cooling' | 'satisfied' | 'unmet'
  // Parâmetros Termodinâmicos do Gás Refrigerante no Chiller
  refrigerantName?: string;
  evapSatTempC?: number; // Temperatura de evaporação do gás (°C)
  condSatTempC?: number; // Temperatura de condensação do gás (°C)
  suctionPressureBar?: number; // Pressão de sucção / baixa (bar g)
  dischargePressureBar?: number; // Pressão de descarga / alta (bar g)
  compressionRatio?: number; // P_alta / P_baixa
  isHighPressureAlarm?: boolean;
  isHighPressureTrip?: boolean;
  isFlowSwitchTripped?: boolean; // Desarme por falta de fluxo no evaporador
  isFreezeRisk?: boolean; // Risco iminente de congelamento dos tubos
  isFreezeTripped?: boolean; // Desarme por termostato anticongelamento
  isReverseFlow?: boolean; // Sentido contrário ao projeto do equipamento
  reverseWarning?: string;
  isLeaking?: boolean; // Porta aberta ou ponta solta sob pressão
  leakPortId?: string;
  leakFlowLps?: number;
  tripReason?: string;
  // Parâmetros de Vaso de Expansão (PONPC)
  staticPressureKPa?: number;
  expansionVolumeLiters?: number;
  velocityMs?: number;
  currentRoomTempC?: number;
  loadPercent?: number;
  isOverloaded?: boolean;
  alarms?: string[];
}

export interface PipeSimulationResult {
  flowLps: number;
  flowM3h: number;
  velocityMs: number; // m/s
  pressureDropKPa: number; // total friction + minor
  pressureDropPerMeterKPa: number;
  tempC: number;
  tempInC?: number; // Temperatura na entrada da tubulação (°C)
  tempOutC?: number; // Temperatura na saída da tubulação (°C)
  circuitType?: 'chilled' | 'condenser';
  direction: 1 | -1 | 0; // 1 = from -> to, -1 = to -> from, 0 = no flow
  warning?: string; // e.g. "Velocidade > 2.5 m/s (risco de erosão/ruído)"
  isReverseFlow?: boolean; // Fluxo em sentido contrário ao sentido de traçado
  reverseWarning?: string;
  isWrongConnection?: boolean; // Ligação errada (ex: saída ligada a saída)
  wrongConnectionWarning?: string;
  isLeak?: boolean; // Ponta solta ou vazamento ativo no trecho
  leakFlowLps?: number;
  leakLocation?: { x: number; y: number };
}

export interface SimulationResult {
  timestamp: number;
  components: Record<string, ComponentSimulationResult>;
  pipes: Record<string, PipeSimulationResult>;
  systemMetrics: {
    totalCoolingKW: number;
    totalCoolingTR: number;
    totalHeatRejectionKW: number;
    totalHeatRejectionTR: number;
    totalElectricKW: number;
    systemCOP: number;
    totalCirculationLps: number;
    totalCirculationM3h: number;
    totalCondenserFlowLps: number;
    averageSupplyTempC: number;
    averageReturnTempC: number;
    averageCondenserWaterInC: number;
    averageCondenserWaterOutC: number;
    systemDeltaTC: number;
    isLowDeltaTSyndrome: boolean;
    activeAlarms: string[];
  };
}

export interface SystemTopology {
  components: SystemComponent[];
  pipes: PipeSegment[];
}
