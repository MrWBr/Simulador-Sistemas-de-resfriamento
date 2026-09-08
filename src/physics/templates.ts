import { SystemComponent, PipeSegment, SystemTopology } from '../types';

/**
 * Template 1: CAG Completa com Linha de Condensação e Rejeição de Calor (Torre de Resfriamento)
 * Modela o ciclo termodinâmico completo:
 * 1. Absorção de calor ambiente via Fancoil / UTA
 * 2. Transporte térmico no circuito de Água Gelada (7°C ida / 12°C retorno)
 * 3. Chiller resfriador com trabalho de compressão
 * 4. Circuito de Água de Condensação e Rejeição de Calor
 * 5. Torre de Resfriamento dissipando o calor para o ar ambiente
 */
export function getCentralPlantWithCondenserTemplate(): SystemTopology {
  const components: SystemComponent[] = [
    // Torre de Resfriamento
    {
      id: 'tower_01',
      type: 'cooling_tower',
      name: 'Torre de Arrefecimento TR-01',
      x: 60,
      y: 70,
      width: 215,
      height: 135,
      ports: [
        { id: 'in', componentId: 'tower_01', type: 'in', label: 'Entrada Água Quente (35°C)', xRel: 1, yRel: 0.35 },
        { id: 'out', componentId: 'tower_01', type: 'out', label: 'Saída Água Fria (29°C)', xRel: 1, yRel: 0.75 },
      ],
      data: {
        dryBulbTempC: 32.0, // Temperatura ambiente / bulbo seco
        wetBulbTempC: 24.0, // Bulbo úmido de projeto (NBR 16401)
        approachTempC: 4.0, // Aproximação de 4°C -> Água resfriada a 28-29°C
        rangeC: 5.5, // Salto térmico de 5.5°C
        fanSpeedPercent: 100,
        ratedCapacityKW: 160, // ~45.5 TR de rejeição térmica
        fanPowerKW: 4.5,
        internalResistance: 0.35,
        status: 'running',
      },
    },

    // Bomba de Água de Condensação (BAC)
    {
      id: 'pump_bac',
      type: 'pump',
      name: 'Bomba Água Condensação BAC-01',
      x: 60,
      y: 275,
      width: 195,
      height: 110,
      ports: [
        { id: 'in', componentId: 'pump_bac', type: 'in', label: 'Sucção (da Torre)', xRel: 0.5, yRel: 0 },
        { id: 'out', componentId: 'pump_bac', type: 'out', label: 'Descarga (ao Condensador)', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 16.0, // 16 mca
        ratedFlowLps: 7.5,
        speedPercent: 100,
        efficiency: 0.80,
        pumpType: 'condenser_water',
        status: 'running',
      },
    },

    // Chiller Resfriado a Água (com Evaporador e Condensador)
    {
      id: 'chiller_cag',
      type: 'chiller',
      name: 'Chiller Resfriado a Água CH-01',
      x: 370,
      y: 155,
      width: 235,
      height: 170,
      ports: [
        { id: 'cond_in', componentId: 'chiller_cag', type: 'in', label: 'Entrada Condensador (29°C)', xRel: 0, yRel: 0.75 },
        { id: 'cond_out', componentId: 'chiller_cag', type: 'out', label: 'Saída Condensador (35°C)', xRel: 0, yRel: 0.25 },
        { id: 'in', componentId: 'chiller_cag', type: 'in', label: 'Retorno Gelada (12°C)', xRel: 1, yRel: 0.25 },
        { id: 'out', componentId: 'chiller_cag', type: 'out', label: 'Suprimento Gelada (7°C)', xRel: 1, yRel: 0.75 },
      ],
      data: {
        ratedCapacityKW: 120, // ~34.1 TR
        targetLeavingTempC: 7.0,
        cop: 5.5,
        minFlowLps: 2.0,
        internalResistance: 0.75,
        coolingType: 'water_cooled',
        condenserResistance: 0.55,
        status: 'running',
      },
    },

    // Tanque de Expansão de Pressurização
    {
      id: 'exp_tank',
      type: 'expansion_tank',
      name: 'Tanque de Expansão',
      x: 390,
      y: 380,
      width: 175,
      height: 75,
      ports: [
        { id: 'in', componentId: 'exp_tank', type: 'bidirectional', label: 'Conexão Selada', xRel: 0.5, yRel: 0 },
      ],
      data: {
        prechargePressureKPa: 200,
        volumeLiters: 300,
      },
    },

    // Fancoil / UTA de Climatização (Remoção Térmica do Edifício)
    {
      id: 'fcu_cag',
      type: 'fancoil',
      name: 'Fancoil / UTA Central (Carga)',
      x: 730,
      y: 105,
      width: 205,
      height: 125,
      ports: [
        { id: 'in', componentId: 'fcu_cag', type: 'in', label: 'Entrada Gelada (7°C)', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'fcu_cag', type: 'out', label: 'Retorno Aquecido (12°C)', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 60, // Carga térmica ambiente (~17.1 TR)
        roomTempC: 24.5,
        designDeltaTC: 5.0,
        valvePositionPercent: 85,
        internalResistance: 1.1,
        isAutoControlled: true,
        targetRoomTempC: 22.0,
      },
    },

    // Válvula de Controle Proporcional de 2 Vias
    {
      id: 'valve_cag',
      type: 'valve_control',
      name: 'Válvula de Controle Modulante',
      x: 750,
      y: 260,
      width: 175,
      height: 80,
      ports: [
        { id: 'in', componentId: 'valve_cag', type: 'in', label: 'Entrada da UTA', xRel: 0.5, yRel: 0 },
        { id: 'out', componentId: 'valve_cag', type: 'out', label: 'Saída à BAG', xRel: 0.5, yRel: 1 },
      ],
      data: {
        valveType: 'modulating_2way',
        openingPercent: 85,
        kvMax: 18,
        characteristic: 'equal_percentage',
      },
    },

    // Bomba de Água Gelada (BAG Primária)
    {
      id: 'pump_bag',
      type: 'pump',
      name: 'Bomba Água Gelada BAG-01',
      x: 730,
      y: 375,
      width: 195,
      height: 110,
      ports: [
        { id: 'in', componentId: 'pump_bag', type: 'in', label: 'Sucção (do Retorno)', xRel: 1, yRel: 0.5 },
        { id: 'out', componentId: 'pump_bag', type: 'out', label: 'Descarga (ao Chiller)', xRel: 0, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 18.0, // 18 mca
        ratedFlowLps: 6.0,
        speedPercent: 100,
        efficiency: 0.78,
        pumpType: 'primary_chw',
        status: 'running',
      },
    },
  ];

  const pipes: PipeSegment[] = [
    // Circuito de Condensação (Água de Condensação e Rejeição de Calor)
    {
      id: 'pipe_cond_1',
      fromComponentId: 'chiller_cag',
      fromPortId: 'cond_out',
      toComponentId: 'tower_01',
      toPortId: 'in',
      diameterMm: 80.9, // DN80
      lengthM: 12,
      roughnessMm: 0.045,
      circuitType: 'condenser',
      insulation: 'uninsulated',
    },
    {
      id: 'pipe_cond_2',
      fromComponentId: 'tower_01',
      fromPortId: 'out',
      toComponentId: 'pump_bac',
      toPortId: 'in',
      diameterMm: 80.9,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'condenser',
      insulation: 'uninsulated',
    },
    {
      id: 'pipe_cond_3',
      fromComponentId: 'pump_bac',
      fromPortId: 'out',
      toComponentId: 'chiller_cag',
      toPortId: 'cond_in',
      diameterMm: 80.9,
      lengthM: 10,
      roughnessMm: 0.045,
      circuitType: 'condenser',
      insulation: 'uninsulated',
    },

    // Circuito de Água Gelada (Evaporador e Cargas Térmicas)
    {
      id: 'pipe_chw_1',
      fromComponentId: 'chiller_cag',
      fromPortId: 'out',
      toComponentId: 'fcu_cag',
      toPortId: 'in',
      diameterMm: 68.8, // DN65
      lengthM: 16,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'pipe_chw_2',
      fromComponentId: 'fcu_cag',
      fromPortId: 'out',
      toComponentId: 'valve_cag',
      toPortId: 'in',
      diameterMm: 53.1, // DN50
      lengthM: 6,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'pipe_chw_3',
      fromComponentId: 'valve_cag',
      fromPortId: 'out',
      toComponentId: 'pump_bag',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'pipe_chw_4',
      fromComponentId: 'pump_bag',
      fromPortId: 'out',
      toComponentId: 'chiller_cag',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 16,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'pipe_chw_exp',
      fromComponentId: 'exp_tank',
      fromPortId: 'in',
      toComponentId: 'chiller_cag',
      toPortId: 'in',
      diameterMm: 36.0, // DN32
      lengthM: 4,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
  ];

  return { components, pipes };
}

/**
 * Template 2: Sistema Desacoplado Primário-Secundário
 */
export function getPrimarySecondaryTemplate(): SystemTopology {
  const components: SystemComponent[] = [
    {
      id: 'chiller_1',
      type: 'chiller',
      name: 'Chiller Resfriado CH-01',
      x: 80,
      y: 180,
      width: 180,
      height: 100,
      ports: [
        { id: 'in', componentId: 'chiller_1', type: 'in', label: 'Retorno (IN)', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'chiller_1', type: 'out', label: 'Água Gelada (OUT)', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedCapacityKW: 120,
        targetLeavingTempC: 7.0,
        cop: 5.4,
        minFlowLps: 2.0,
        internalResistance: 0.75,
        status: 'running',
      },
    },
    {
      id: 'pump_primary',
      type: 'pump',
      name: 'Bomba Primária BAG-01',
      x: 80,
      y: 350,
      width: 170,
      height: 90,
      ports: [
        { id: 'in', componentId: 'pump_primary', type: 'in', label: 'Sucção', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'pump_primary', type: 'out', label: 'Descarga', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 14.0,
        ratedFlowLps: 6.0,
        speedPercent: 100,
        efficiency: 0.78,
        pumpType: 'primary_chw',
        status: 'running',
      },
    },
    {
      id: 'exp_tank',
      type: 'expansion_tank',
      name: 'Tanque de Expansão',
      x: 80,
      y: 480,
      width: 150,
      height: 70,
      ports: [
        { id: 'in', componentId: 'exp_tank', type: 'bidirectional', label: 'Conexão', xRel: 0.5, yRel: 0 },
      ],
      data: {
        prechargePressureKPa: 220,
        volumeLiters: 300,
      },
    },
    {
      id: 'valve_decoupler',
      type: 'valve_control',
      name: 'Linha Desacopladora (Ponte)',
      x: 340,
      y: 260,
      width: 150,
      height: 75,
      ports: [
        { id: 'in', componentId: 'valve_decoupler', type: 'bidirectional', label: 'Porta A', xRel: 0.5, yRel: 0 },
        { id: 'out', componentId: 'valve_decoupler', type: 'bidirectional', label: 'Porta B', xRel: 0.5, yRel: 1 },
      ],
      data: {
        valveType: 'isolation_ball',
        openingPercent: 100,
        kvMax: 65,
        characteristic: 'linear',
      },
    },
    {
      id: 'pump_secondary',
      type: 'pump',
      name: 'Bomba Secundária VFD BAG-02',
      x: 480,
      y: 180,
      width: 180,
      height: 90,
      ports: [
        { id: 'in', componentId: 'pump_secondary', type: 'in', label: 'Sucção', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'pump_secondary', type: 'out', label: 'Descarga', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 22.0,
        ratedFlowLps: 6.5,
        speedPercent: 85,
        efficiency: 0.82,
        pumpType: 'secondary_chw',
        status: 'running',
      },
    },
    {
      id: 'fcu_1',
      type: 'fancoil',
      name: 'Fancoil FCU-01 Escritórios',
      x: 740,
      y: 110,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'fcu_1', type: 'in', label: 'Entrada', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'fcu_1', type: 'out', label: 'Saída', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 22,
        roomTempC: 24.0,
        designDeltaTC: 5.0,
        valvePositionPercent: 75,
        internalResistance: 1.0,
        isAutoControlled: true,
        targetRoomTempC: 22.0,
      },
    },
    {
      id: 'fcu_2',
      type: 'fancoil',
      name: 'Fancoil FCU-02 Auditório',
      x: 740,
      y: 350,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'fcu_2', type: 'in', label: 'Entrada', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'fcu_2', type: 'out', label: 'Saída', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 35,
        roomTempC: 25.0,
        designDeltaTC: 5.0,
        valvePositionPercent: 90,
        internalResistance: 0.8,
        isAutoControlled: true,
        targetRoomTempC: 22.0,
      },
    },
    {
      id: 'bv_1',
      type: 'valve_balancing',
      name: 'Válvula Balanceamento VB-01',
      x: 960,
      y: 120,
      width: 160,
      height: 75,
      ports: [
        { id: 'in', componentId: 'bv_1', type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'bv_1', type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
      ],
      data: {
        settingTurns: 2.2,
        kvMax: 10,
      },
    },
    {
      id: 'bv_2',
      type: 'valve_balancing',
      name: 'Válvula Balanceamento VB-02',
      x: 960,
      y: 360,
      width: 160,
      height: 75,
      ports: [
        { id: 'in', componentId: 'bv_2', type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'bv_2', type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
      ],
      data: {
        settingTurns: 3.1,
        kvMax: 12,
      },
    },
  ];

  const pipes: PipeSegment[] = [
    {
      id: 'p1',
      fromComponentId: 'pump_primary',
      fromPortId: 'out',
      toComponentId: 'chiller_1',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 6,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p2',
      fromComponentId: 'chiller_1',
      fromPortId: 'out',
      toComponentId: 'valve_decoupler',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p3',
      fromComponentId: 'valve_decoupler',
      fromPortId: 'out',
      toComponentId: 'pump_primary',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p4',
      fromComponentId: 'valve_decoupler',
      fromPortId: 'in',
      toComponentId: 'pump_secondary',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 4,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p5',
      fromComponentId: 'pump_secondary',
      fromPortId: 'out',
      toComponentId: 'fcu_1',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 18,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p6',
      fromComponentId: 'pump_secondary',
      fromPortId: 'out',
      toComponentId: 'fcu_2',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 22,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p7',
      fromComponentId: 'fcu_1',
      fromPortId: 'out',
      toComponentId: 'bv_1',
      toPortId: 'in',
      diameterMm: 41.9,
      lengthM: 4,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p8',
      fromComponentId: 'fcu_2',
      fromPortId: 'out',
      toComponentId: 'bv_2',
      toPortId: 'in',
      diameterMm: 41.9,
      lengthM: 4,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p9',
      fromComponentId: 'bv_1',
      fromPortId: 'out',
      toComponentId: 'valve_decoupler',
      toPortId: 'out',
      diameterMm: 53.1,
      lengthM: 20,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p10',
      fromComponentId: 'bv_2',
      fromPortId: 'out',
      toComponentId: 'valve_decoupler',
      toPortId: 'out',
      diameterMm: 53.1,
      lengthM: 24,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p_exp',
      fromComponentId: 'exp_tank',
      fromPortId: 'in',
      toComponentId: 'pump_primary',
      toPortId: 'in',
      diameterMm: 36.0,
      lengthM: 3,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
  ];

  return { components, pipes };
}

/**
 * Template 3: Sistema Primário Variável (VPF - Variable Primary Flow)
 */
export function getVariablePrimaryTemplate(): SystemTopology {
  const components: SystemComponent[] = [
    {
      id: 'vpf_pump',
      type: 'pump',
      name: 'Bomba Primária Variável VFD',
      x: 80,
      y: 240,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'vpf_pump', type: 'in', label: 'Sucção', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'vpf_pump', type: 'out', label: 'Descarga', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 24.0,
        ratedFlowLps: 8.0,
        speedPercent: 90,
        efficiency: 0.82,
        pumpType: 'primary_chw',
        status: 'running',
      },
    },
    {
      id: 'vpf_chiller',
      type: 'chiller',
      name: 'Chiller Modulante CH-01',
      x: 340,
      y: 235,
      width: 190,
      height: 105,
      ports: [
        { id: 'in', componentId: 'vpf_chiller', type: 'in', label: 'Retorno', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'vpf_chiller', type: 'out', label: 'Gelada', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedCapacityKW: 150,
        targetLeavingTempC: 7.0,
        cop: 5.6,
        minFlowLps: 2.5,
        internalResistance: 0.7,
        status: 'running',
      },
    },
    {
      id: 'bypass_valve',
      type: 'valve_control',
      name: 'Válvula Bypass Vazão Mínima',
      x: 340,
      y: 90,
      width: 170,
      height: 75,
      ports: [
        { id: 'in', componentId: 'bypass_valve', type: 'in', label: 'Entrada', xRel: 1, yRel: 0.5 },
        { id: 'out', componentId: 'bypass_valve', type: 'out', label: 'Saída', xRel: 0, yRel: 0.5 },
      ],
      data: {
        valveType: 'modulating_2way',
        openingPercent: 15,
        kvMax: 25,
        characteristic: 'linear',
      },
    },
    {
      id: 'vpf_fcu_1',
      type: 'fancoil',
      name: 'Fancoil FCU-01 Norte',
      x: 640,
      y: 160,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'vpf_fcu_1', type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'vpf_fcu_1', type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 45,
        roomTempC: 24.5,
        designDeltaTC: 5.5,
        valvePositionPercent: 80,
        internalResistance: 0.9,
        isAutoControlled: true,
        targetRoomTempC: 22.0,
      },
    },
    {
      id: 'vpf_fcu_2',
      type: 'fancoil',
      name: 'Fancoil FCU-02 Sul',
      x: 640,
      y: 330,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'vpf_fcu_2', type: 'in', label: 'IN', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'vpf_fcu_2', type: 'out', label: 'OUT', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 50,
        roomTempC: 24.0,
        designDeltaTC: 5.5,
        valvePositionPercent: 75,
        internalResistance: 0.9,
        isAutoControlled: true,
        targetRoomTempC: 22.0,
      },
    },
  ];

  const pipes: PipeSegment[] = [
    {
      id: 'vpf_p1',
      fromComponentId: 'vpf_pump',
      fromPortId: 'out',
      toComponentId: 'vpf_chiller',
      toPortId: 'in',
      diameterMm: 80.9,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p2',
      fromComponentId: 'vpf_chiller',
      fromPortId: 'out',
      toComponentId: 'bypass_valve',
      toPortId: 'in',
      diameterMm: 80.9,
      lengthM: 6,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p3',
      fromComponentId: 'vpf_chiller',
      fromPortId: 'out',
      toComponentId: 'vpf_fcu_1',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 20,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p4',
      fromComponentId: 'vpf_chiller',
      fromPortId: 'out',
      toComponentId: 'vpf_fcu_2',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 24,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p5',
      fromComponentId: 'bypass_valve',
      fromPortId: 'out',
      toComponentId: 'vpf_pump',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 6,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p6',
      fromComponentId: 'vpf_fcu_1',
      fromPortId: 'out',
      toComponentId: 'vpf_pump',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 20,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'vpf_p7',
      fromComponentId: 'vpf_fcu_2',
      fromPortId: 'out',
      toComponentId: 'vpf_pump',
      toPortId: 'in',
      diameterMm: 68.8,
      lengthM: 24,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
  ];

  return { components, pipes };
}

/**
 * Template 4: Circuito Simples Chiller & Fancoil
 */
export function getSimpleLoopTemplate(): SystemTopology {
  const components: SystemComponent[] = [
    {
      id: 'chiller_simple',
      type: 'chiller',
      name: 'Chiller Compacto CH-01',
      x: 120,
      y: 160,
      width: 180,
      height: 100,
      ports: [
        { id: 'in', componentId: 'chiller_simple', type: 'in', label: 'Retorno', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'chiller_simple', type: 'out', label: 'Gelada', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedCapacityKW: 60,
        targetLeavingTempC: 7.0,
        cop: 5.0,
        minFlowLps: 1.0,
        internalResistance: 0.8,
        status: 'running',
      },
    },
    {
      id: 'pump_simple',
      type: 'pump',
      name: 'Bomba de Circulação BAG-01',
      x: 120,
      y: 340,
      width: 170,
      height: 90,
      ports: [
        { id: 'in', componentId: 'pump_simple', type: 'in', label: 'Sucção', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'pump_simple', type: 'out', label: 'Descarga', xRel: 1, yRel: 0.5 },
      ],
      data: {
        ratedHeadM: 18.0,
        ratedFlowLps: 3.5,
        speedPercent: 100,
        efficiency: 0.75,
        pumpType: 'primary_chw',
        status: 'running',
      },
    },
    {
      id: 'fcu_simple',
      type: 'fancoil',
      name: 'Fancoil FCU-01',
      x: 520,
      y: 160,
      width: 180,
      height: 95,
      ports: [
        { id: 'in', componentId: 'fcu_simple', type: 'in', label: 'Entrada', xRel: 0, yRel: 0.5 },
        { id: 'out', componentId: 'fcu_simple', type: 'out', label: 'Retorno', xRel: 1, yRel: 0.5 },
      ],
      data: {
        roomHeatLoadKW: 25,
        roomTempC: 24.0,
        designDeltaTC: 5.0,
        valvePositionPercent: 85,
        internalResistance: 1.2,
        isAutoControlled: false,
        targetRoomTempC: 22.0,
      },
    },
    {
      id: 'valve_simple',
      type: 'valve_control',
      name: 'Válvula 2 Vias Modulante',
      x: 520,
      y: 340,
      width: 160,
      height: 75,
      ports: [
        { id: 'in', componentId: 'valve_simple', type: 'in', label: 'IN', xRel: 1, yRel: 0.5 },
        { id: 'out', componentId: 'valve_simple', type: 'out', label: 'OUT', xRel: 0, yRel: 0.5 },
      ],
      data: {
        valveType: 'modulating_2way',
        openingPercent: 85,
        kvMax: 10,
        characteristic: 'equal_percentage',
      },
    },
  ];

  const pipes: PipeSegment[] = [
    {
      id: 'p_simp_1',
      fromComponentId: 'pump_simple',
      fromPortId: 'out',
      toComponentId: 'chiller_simple',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 8,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p_simp_2',
      fromComponentId: 'chiller_simple',
      fromPortId: 'out',
      toComponentId: 'fcu_simple',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 14,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p_simp_3',
      fromComponentId: 'fcu_simple',
      fromPortId: 'out',
      toComponentId: 'valve_simple',
      toPortId: 'in',
      diameterMm: 41.9,
      lengthM: 4,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
    {
      id: 'p_simp_4',
      fromComponentId: 'valve_simple',
      fromPortId: 'out',
      toComponentId: 'pump_simple',
      toPortId: 'in',
      diameterMm: 53.1,
      lengthM: 14,
      roughnessMm: 0.045,
      circuitType: 'chilled',
      insulation: 'standard',
    },
  ];

  return { components, pipes };
}
