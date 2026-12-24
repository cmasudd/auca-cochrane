import { CALIBRATION, CONFIG, PERIODS, VARIABLES, VARIABLE_GROUPS, correctPm25 } from "./config.js";
import { DataService, numericValue, timestamp } from "./data-service.js";
import { scheduleChart, stateSummary, statistics } from "./charts.js";
import { downloadSelection } from "./downloads.js";
import { formatCoordinates, hasLocation, renderMap } from "./map.js";
import { showVisits } from "./visits.js";

const service = new DataService(CONFIG);
const state = {
  stationCode: CONFIG.defaultStation,
  variableKey: CONFIG.defaultVariable,
  period: CONFIG.defaultPeriod,
  manifest: null,
  variables: VARIABLES,
  showCorrected: false,
  currentRows: [],
  currentPoints: [],
  requestId: 0,
};

const elements = {
  headerStatus: document.querySelector("#header-status"),
  networkNumber: document.querySelector("#network-number"),
  networkUpdated: document.querySelector("#network-updated"),
  stationGrid: document.querySelector("#station-grid"),
  stationSelect: document.querySelector("#station-select"),
  variableSelect: document.querySelector("#variable-select"),
  periodGrid: document.querySelector("#period-grid"),
  availability: document.querySelector("#data-availability"),
  chartStation: document.querySelector("#chart-station"),
  chartTitle: document.querySelector("#chart-title"),
  chartState: document.querySelector("#chart-state"),
  chartCanvas: document.querySelector("#history-chart"),
  chartEmpty: document.querySelector("#chart-empty"),
  stationMap: document.querySelector("#station-map"),
  correctionControl: document.querySelector("#correction-control"),
  correctionToggle: document.querySelector("#correction-toggle"),
  correctionHint: document.querySelector("#correction-hint"),
  correctionNote: document.querySelector("#correction-note"),
  statMinLabel: document.querySelector("#stat-min-label"),
  statAvgLabel: document.querySelector("#stat-avg-label"),
  statMaxLabel: document.querySelector("#stat-max-label"),
  statMin: document.querySelector("#stat-min"),
  statAvg: document.querySelector("#stat-avg"),
  statMax: document.querySelector("#stat-max"),
  statCount: document.querySelector("#stat-count"),
  downloadTrigger: document.querySelector("#download-trigger"),
  downloadDialog: document.querySelector("#download-dialog"),
  confirmDownload: document.querySelector("#confirm-download"),
};

function formatDate(value, includeTime = true) {
  if (!value || !timestamp(value)) return "Sin datos";
  return new Date(value).toLocaleString("es-CL", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

function formatMetric(entry, variableKey) {
  if (!entry) return "—";
  const variable = state.variables[variableKey];
  if (variableKey === "relay") return entry.value === 1 ? "Encendido" : "Apagado";
  return `${entry.value.toFixed(variable.decimals)} ${variable.unit}`;
}

function stationByCode(code) {
  return state.manifest.stations.find((station) => station.code === code);
}

function setHeaderStatus(label, mode = "online") {
  elements.headerStatus.className = `header-status is-${mode}`;
  elements.headerStatus.querySelector("span:last-child").textContent = label;
}

function openStation(code) {
  state.stationCode = code;
  elements.stationSelect.value = code;
  document.querySelector("#historicos").scrollIntoView({ behavior: "smooth" });
  updateExplorer();
}

function climateRow(label, title, latest, temperatureKey, humidityKey) {
  return `
    <div class="climate-row" title="${title}">
      <span>${label}</span>
      <strong>${formatMetric(latest[temperatureKey], temperatureKey)}</strong>
      <strong>${formatMetric(latest[humidityKey], humidityKey)}</strong>
    </div>`;
}

function renderStationCards() {
  elements.stationGrid.replaceChildren();
  state.manifest.stations.forEach((station) => {
    const latest = service.latestForStation(station.code);
    const latestDate = Math.max(0, ...Object.values(latest).map((entry) => timestamp(entry.fecha)));
    const stale = !latestDate || Date.now() - latestDate > 3 * 60 * 60 * 1000;
    const card = document.createElement("article");
    card.className = "station-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Explorar datos de ${station.name}`);
    const photo = station.photo
      ? `<img class="station-photo" src="${station.photo}" alt="Instalación de ${station.name}" loading="lazy" style="object-position: ${station.photo_position || "50% 50%"}">`
      : '<div class="station-photo photo-placeholder">Fotografía pendiente</div>';
    const pending = station.location_status !== "confirmada";
    card.innerHTML = `
      ${photo}
      <div class="station-card-header">
        <div>
          <h3>${station.name}</h3>
          <span class="station-code">${station.code}</span>
        </div>
        <span class="station-health${stale ? " is-stale" : ""}" title="${stale ? "Datos atrasados" : "Datos recientes"}"></span>
      </div>
      <div class="station-primary">
        <span>PM2.5</span>
        <strong>${latest.pm25 ? latest.pm25.value.toFixed(0) : "—"}</strong>
        <span>µg/m³</span>
      </div>
      <div class="station-metrics">
        <div class="climate-row climate-head">
          <span>Origen</span><span>Temp.</span><span>Humedad</span>
        </div>
        ${climateRow("Externa", "Aire libre, fuera del equipo", latest, "temp_external", "hum_external")}
        ${climateRow("Interna", "Interior del gabinete", latest, "temp_internal", "hum_internal")}
        ${climateRow("PMS5003", "Dentro del sensor de partículas", latest, "temp", "hum")}
      </div>
      <p class="station-location${pending ? " is-pending" : ""}">
        ${hasLocation(station) ? formatCoordinates(station) : "Sin ubicación"}
        ${pending ? "<em>Ubicación referencial, pendiente</em>" : ""}
      </p>
      <p class="station-time">${latestDate ? `${station.installed_at ? "Actualizado" : "No instalado. Última prueba:"} ${formatDate(latestDate)}` : "Sin mediciones publicadas"}</p>
    `;
    card.addEventListener("click", () => openStation(station.code));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openStation(station.code);
      }
    });
    elements.stationGrid.append(card);
  });
}

function populateControls() {
  elements.stationSelect.replaceChildren(...state.manifest.stations.map((station) => {
    const option = document.createElement("option");
    option.value = station.code;
    option.textContent = station.name;
    return option;
  }));
  elements.stationSelect.value = state.stationCode;

  elements.variableSelect.replaceChildren();
  Object.entries(VARIABLE_GROUPS).forEach(([category, label]) => {
    const group = document.createElement("optgroup");
    group.label = label;
    Object.entries(state.variables)
      .filter(([, variable]) => variable.category === category)
      .forEach(([key, variable]) => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = `${variable.shortLabel} (${variable.unit})`;
        group.append(option);
      });
    elements.variableSelect.append(group);
  });
  elements.variableSelect.value = state.variableKey;
}

function pointsForVariable(rows, variableKey) {
  const column = state.variables[variableKey].column;
  return rows.flatMap((row) => {
    const value = numericValue(row[column]);
    return value === null ? [] : [{
      fecha: row.fecha,
      value,
      corrected: variableKey === CALIBRATION.variable ? correctPm25(state.stationCode, value) : null,
    }];
  });
}

function setStatisticLabels(isRelay) {
  elements.statMinLabel.textContent = isRelay ? "Último estado" : "Mínimo";
  elements.statAvgLabel.textContent = isRelay ? "Encendidos detectados" : "Promedio";
  elements.statMaxLabel.textContent = isRelay ? "Último encendido" : "Máximo";
}

// El relé es un estado: se resume con eventos, nunca con un promedio.
function setRelayStatistics(points) {
  const summary = stateSummary(points);
  if (!summary) {
    setStatistics(null);
    return;
  }
  elements.statMin.textContent = summary.current === 1 ? "Encendido" : "Apagado";
  elements.statAvg.textContent = summary.starts.toLocaleString("es-CL");
  elements.statMax.textContent = summary.lastOn ? formatDate(summary.lastOn) : "Ninguno";
  elements.statCount.textContent = summary.count.toLocaleString("es-CL");
}

function correctionActive() {
  return state.showCorrected
    && state.variableKey === CALIBRATION.variable
    && Boolean(CALIBRATION.stations[state.stationCode]);
}

function updateCorrectionControl() {
  const isParticle = state.variables[state.variableKey].category === "particulas";
  const available = state.variableKey === CALIBRATION.variable;
  elements.correctionControl.hidden = !isParticle;
  elements.correctionToggle.disabled = !available;
  elements.correctionToggle.checked = available && state.showCorrected;
  elements.correctionHint.textContent = available
    ? "Calibración M1 frente a Grimm 11-D."
    : "El informe solo calibra PM2.5; no hay corrección para esta fracción.";
}

function updateCorrectionNote() {
  const active = correctionActive() && state.currentPoints.length > 0;
  elements.correctionNote.hidden = !active;
  if (!active) return;
  const model = CALIBRATION.stations[state.stationCode];
  const corrected = state.currentPoints.filter((point) => point.corrected !== null).length;
  const number = (value, digits) => value.toLocaleString("es-CL", {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  elements.correctionNote.querySelector("span").textContent = `PM2.5 corregido = ${number(model.slope, 3)} × lectura + ${number(model.intercept, 1)} µg/m³ `
    + `(R² ${number(model.r2, 2)}, RMSE ${number(model.rmse, 0)} µg/m³). `
    + `Se corrigieron ${corrected.toLocaleString("es-CL")} de ${state.currentPoints.length.toLocaleString("es-CL")} lecturas: `
    + "las que valen 0 o superan 500 quedan fuera del modelo. "
    + `Con aire limpio, el valor corregido nunca baja de ${number(model.intercept, 1)} µg/m³ por el intercepto del ajuste, así que es poco fiable en concentraciones bajas. `
    + "Las estadísticas de arriba usan la lectura original.";
}

function drawExplorer() {
  const variable = state.variables[state.variableKey];
  updateCorrectionNote();
  if (!state.currentPoints.length) return;
  scheduleChart(
    elements.chartCanvas,
    state.currentPoints,
    variable,
    state.period,
    correctionActive() ? { label: "PM2.5 corregido (M1)", color: CALIBRATION.color } : null,
  );
}

function setStatistics(summary, variable) {
  if (!summary) {
    [elements.statMin, elements.statAvg, elements.statMax, elements.statCount]
      .forEach((element) => { element.textContent = "—"; });
    return;
  }
  elements.statMin.textContent = `${summary.min.toFixed(variable.decimals)} ${variable.unit}`;
  elements.statAvg.textContent = `${summary.avg.toFixed(variable.decimals)} ${variable.unit}`;
  elements.statMax.textContent = `${summary.max.toFixed(variable.decimals)} ${variable.unit}`;
  elements.statCount.textContent = summary.count.toLocaleString("es-CL");
}

async function updateExplorer() {
  const requestId = ++state.requestId;
  const station = stationByCode(state.stationCode);
  const variable = state.variables[state.variableKey];
  elements.chartStation.textContent = station.name;
  elements.chartTitle.textContent = variable.label;
  elements.chartState.textContent = "Cargando archivos…";
  elements.chartEmpty.hidden = true;
  elements.correctionNote.hidden = true;
  const isRelay = state.variableKey === "relay";
  setStatisticLabels(isRelay);
  updateCorrectionControl();

  try {
    const rows = await service.loadHistory(state.stationCode, state.period);
    if (requestId !== state.requestId) return;
    state.currentRows = rows;
    state.currentPoints = pointsForVariable(rows, state.variableKey);
    if (isRelay) setRelayStatistics(state.currentPoints);
    else setStatistics(statistics(state.currentPoints), variable);
    elements.chartEmpty.textContent = variable.category === "externa"
      ? "El histórico del sensor externo aún no se ha exportado para este período."
      : "No hay mediciones disponibles para esta selección.";
    elements.chartEmpty.hidden = state.currentPoints.length > 0;
    elements.chartCanvas.hidden = state.currentPoints.length === 0;
    elements.chartState.textContent = `${station.installed_at ? "" : "Datos de prueba · "}${PERIODS[state.period].label} · ${state.currentPoints.length.toLocaleString("es-CL")} datos`;
    drawExplorer();
  } catch (error) {
    if (requestId !== state.requestId) return;
    console.error(error);
    elements.chartState.textContent = "No se pudieron cargar los datos";
    elements.chartCanvas.hidden = true;
    elements.chartEmpty.hidden = false;
    setStatistics(null, variable);
  }
}

async function refreshLive() {
  const rows = [];
  await Promise.all(state.manifest.stations.map((station, index) => new Promise((resolve) => {
    window.setTimeout(resolve, index * CONFIG.stationStaggerMs);
  }).then(async () => {
    try {
      rows.push(...await service.fetchLive(station.code));
    } catch (error) {
      console.warn(`[En vivo] ${station.code}: ${error.message}`);
    }
  })));
  if (!rows.length) return;
  service.mergeLatest(rows);
  renderStationCards();
  setHeaderStatus("En vivo · 10 min");
}

function bindEvents() {
  elements.stationSelect.addEventListener("change", () => {
    state.stationCode = elements.stationSelect.value;
    updateExplorer();
  });
  elements.variableSelect.addEventListener("change", () => {
    state.variableKey = elements.variableSelect.value;
    updateExplorer();
  });
  elements.correctionToggle.addEventListener("change", () => {
    state.showCorrected = elements.correctionToggle.checked;
    drawExplorer();
  });
  elements.periodGrid.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-period]");
    if (!button) return;
    state.period = button.dataset.period;
    elements.periodGrid.querySelectorAll("button").forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });
    updateExplorer();
  });
  elements.downloadTrigger.addEventListener("click", () => elements.downloadDialog.showModal());
  elements.confirmDownload.addEventListener("click", (event) => {
    event.preventDefault();
    if (!state.currentPoints.length) return;
    downloadSelection({
      station: stationByCode(state.stationCode),
      variableKey: state.variableKey,
      variable: state.variables[state.variableKey],
      periodLabel: PERIODS[state.period].label,
      points: state.currentPoints,
      includeCorrected: correctionActive(),
    });
    elements.downloadDialog.close();
  });
}

async function initialize() {
  try {
    state.manifest = await service.loadManifest();
    state.variables = { ...state.manifest.variables, ...VARIABLES };
    await service.loadLatest();
    state.stationCode = state.manifest.stations.some((station) => station.code === state.stationCode)
      ? state.stationCode
      : state.manifest.stations[0].code;
    elements.networkNumber.textContent = state.manifest.stations.length;
    elements.networkUpdated.textContent = formatDate(state.manifest.updated_at);
    const firstInstall = state.manifest.stations.map((station) => station.installed_at).filter(Boolean).sort()[0];
    elements.availability.textContent = firstInstall
      ? `Mediciones en terreno desde el ${formatDate(firstInstall, false)} · actualización horaria`
      : "Actualización horaria";
    populateControls();
    renderStationCards();
    renderMap(elements.stationMap, state.manifest.stations, openStation);
    bindEvents();
    setHeaderStatus("CSV horario");
    await updateExplorer();
    if (window.location.hash) {
      window.setTimeout(() => {
        document.querySelector(window.location.hash)?.scrollIntoView();
      }, 250);
    }
    refreshLive();
    window.setInterval(refreshLive, CONFIG.liveRefreshMs);
  } catch (error) {
    console.error(error);
    setHeaderStatus("Datos no disponibles", "error");
    elements.availability.textContent = "No se pudo leer el manifiesto de datos.";
  }
}

initialize();
showVisits(document.querySelector("#visit-count"));
