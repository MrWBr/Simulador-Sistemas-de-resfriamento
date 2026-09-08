import { UnitSystem } from '../types';

export function formatFlow(lps: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // 1 L/s = 15.8503 GPM
    const gpm = lps * 15.8503;
    return `${gpm.toFixed(1)} GPM`;
  }
  // Metric: show L/s or m³/h
  return `${lps.toFixed(2)} L/s (${(lps * 3.6).toFixed(1)} m³/h)`;
}

export function formatFlowShort(lps: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(lps * 15.8503).toFixed(1)} gpm`;
  }
  return `${lps.toFixed(2)} L/s`;
}

export function formatPressure(kpa: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // 1 kPa = 0.145038 PSI
    const psi = kpa * 0.145038;
    return `${psi.toFixed(1)} psi`;
  }
  // Metric: kPa or bar (1 bar = 100 kPa)
  return `${kpa.toFixed(1)} kPa (${(kpa / 100).toFixed(2)} bar)`;
}

export function formatPressureShort(kpa: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(kpa * 0.145038).toFixed(1)} psi`;
  }
  return `${kpa.toFixed(1)} kPa`;
}

export function formatHead(meters: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // 1 meter = 3.28084 ft head
    return `${(meters * 3.28084).toFixed(1)} ft`;
  }
  return `${meters.toFixed(1)} mH₂O`;
}

export function formatTemperature(tempC: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // F = C * 1.8 + 32
    const f = tempC * 1.8 + 32;
    return `${f.toFixed(1)} °F`;
  }
  return `${tempC.toFixed(1)} °C`;
}

export const KW_PER_TR = 3.51685;

export function kwToTr(kw: number): number {
  return kw / KW_PER_TR;
}

export function trToKw(tr: number): number {
  return tr * KW_PER_TR;
}

export function formatTR(kw: number): string {
  const tr = kw / KW_PER_TR;
  return `${tr.toFixed(1)} TR`;
}

export function formatPower(kw: number, unit: UnitSystem): string {
  const tr = kw / KW_PER_TR;
  if (unit === 'imperial') {
    // 1 kW = 0.284345 TR = 12000 BTU/h
    return `${tr.toFixed(1)} TR (${(kw * 3412.14).toFixed(0)} BTU/h)`;
  }
  // Metric: TR is primary in HVAC engineering, with kW secondary
  return `${tr.toFixed(1)} TR (${kw.toFixed(1)} kW)`;
}

export function formatElectricPower(kw: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // 1 kW = 1.34102 HP
    return `${(kw * 1.34102).toFixed(1)} HP`;
  }
  // 1 kW = 1.35962 cv
  return `${kw.toFixed(1)} kW (${(kw * 1.35962).toFixed(1)} cv)`;
}

export function formatVelocity(velocityMs: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    // 1 m/s = 3.28084 fps
    return `${(velocityMs * 3.28084).toFixed(2)} ft/s`;
  }
  return `${velocityMs.toFixed(2)} m/s`;
}
