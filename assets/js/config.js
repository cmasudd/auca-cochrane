export const CONFIG = {
  projectName: "AUCA Cochrane",
  dataRoot: "data",
  liveApiBase: "https://api-sensores.cmasccp.cl/listarDatosEstructuradosV2",
  liveProjectId: 18,
  visitsApiBase: "https://abacus.jasoncameron.dev",
  visitsKey: "vfadcd5479f224797/visitas",
  liveRefreshMs: 10 * 60 * 1000,
  stationStaggerMs: 350,
  defaultStation: "HIRI-AUCA-1",
  defaultVariable: "pm25",
  defaultPeriod: "7d",
};

export const PERIODS = {
  "24h": { label: "24 horas", days: 1 },
  "7d": { label: "7 días", days: 7 },
  "30d": { label: "30 días", days: 30 },
  total: { label: "Todo el historial", days: null },
};

export const VARIABLE_GROUPS = {
  particulas: "Material particulado",
  externa: "Exterior (aire libre)",
  interna: "Interior del gabinete",
  pms: "Dentro del sensor PMS5003",
  operacion: "Operación del equipo",
};

// Debe coincidir con VARIABLE_META de scripts/export_monthly_csv.py.
export const VARIABLES = {
  pm1: { column: "pm1_ugm3", label: "Material particulado PM1", shortLabel: "PM1", unit: "µg/m³", color: "#75b8c2", decimals: 0, category: "particulas" },
  pm25: { column: "pm25_ugm3", label: "Material particulado PM2.5", shortLabel: "PM2.5", unit: "µg/m³", color: "#1f5d58", decimals: 0, category: "particulas" },
  pm10: { column: "pm10_ugm3", label: "Material particulado PM10", shortLabel: "PM10", unit: "µg/m³", color: "#e3a83c", decimals: 0, category: "particulas" },
  temp_external: { column: "temperatura_externa_c", label: "Temperatura externa", shortLabel: "Temp. externa", unit: "°C", color: "#b94b3d", decimals: 1, category: "externa" },
  hum_external: { column: "humedad_externa_pct", label: "Humedad externa", shortLabel: "Hum. externa", unit: "%", color: "#4f86a6", decimals: 1, category: "externa" },
  temp_internal: { column: "temperatura_interna_c", label: "Temperatura interna del gabinete", shortLabel: "Temp. interna", unit: "°C", color: "#9d5f37", decimals: 1, category: "interna" },
  hum_internal: { column: "humedad_interna_pct", label: "Humedad interna del gabinete", shortLabel: "Hum. interna", unit: "%", color: "#7a6ca8", decimals: 1, category: "interna" },
  temp: { column: "temperatura_c", label: "Temperatura del sensor PMS5003", shortLabel: "Temp. PMS5003", unit: "°C", color: "#c2703d", decimals: 1, category: "pms" },
  hum: { column: "humedad_pct", label: "Humedad del sensor PMS5003", shortLabel: "Hum. PMS5003", unit: "%", color: "#3d8f8a", decimals: 1, category: "pms" },
  relay: { column: "relay", label: "Estado del calefactor", shortLabel: "Calefactor", unit: "estado", color: "#8dad6a", decimals: 0, category: "operacion" },
  signal: { column: "senal", label: "Señal telefónica", shortLabel: "Señal", unit: "nivel", color: "#486a68", decimals: 0, category: "operacion" },
};

// Modelo M1 (ref = slope * AUCA + intercept) del informe CIEP del 10-12-2026,
// PMS5003 frente a Grimm 11-D. Solo cubre PM2.5 y 0 < valor <= 500 µg/m³.
export const CALIBRATION = {
  variable: "pm25",
  maximum: 500,
  color: "#c43d5c",
  stations: {
    "HIRI-AUCA-1": { slope: 0.725325, intercept: 3.401191, r2: 0.6524, rmse: 56.972 },
    "HIRI-AUCA-2": { slope: 0.468904, intercept: 25.836860, r2: 0.2011, rmse: 87.066 },
    "HIRI-AUCA-3": { slope: 0.674049, intercept: 1.483936, r2: 0.6658, rmse: 54.284 },
    "HIRI-AUCA-4": { slope: 0.611619, intercept: 6.966566, r2: 0.5452, rmse: 63.866 },
  },
};

export function correctPm25(stationCode, value) {
  const model = CALIBRATION.stations[stationCode];
  if (!model || !(value > 0 && value <= CALIBRATION.maximum)) return null;
  return model.slope * value + model.intercept;
}

export const LIVE_FIELD_MAP = {
  temp_external: "CALEFACTORCMAS [Grados celcius (°C)]",
  hum_external: "CALEFACTORCMAS [Humedad (%)]",
  pm1: "PMS5003 [Material particulado PM 1.0 (µg/m³)]",
  pm25: "PMS5003 [Material particulado PM 2.5 (µg/m³)]",
  pm10: "PMS5003 [Material particulado PM 10 (µg/m³)]",
  temp: "PMS5003 [Grados celcius (°C)]",
  hum: "PMS5003 [Humedad (%)]",
  temp_internal: "CALEFACTORCMAS [TEMP INTERNA (°C)]",
  hum_internal: "CALEFACTORCMAS [HUM INTERNA (%)]",
  relay: "CALEFACTORCMAS [Relay (Bool)]",
  signal: "SIM7600G [Intensidad señal telefónica (Adimensional)]",
};
