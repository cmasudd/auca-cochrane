let activeChart = null;

function readableDate(value, period) {
  const date = new Date(value);
  if (period === "24h") {
    return date.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "short",
    ...(period === "total" ? { year: "2-digit" } : {}),
  });
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function downsample(points, maximum = 420) {
  if (points.length <= maximum) return points;
  const size = Math.ceil(points.length / maximum);
  const output = [];
  for (let index = 0; index < points.length; index += size) {
    const group = points.slice(index, index + size);
    const valid = group.filter((point) => Number.isFinite(point.value));
    if (!valid.length) continue;
    output.push({
      fecha: valid[Math.floor(valid.length / 2)].fecha,
      value: average(valid.map((point) => point.value)),
      corrected: average(valid.map((point) => point.corrected).filter(Number.isFinite)),
    });
  }
  return output;
}

// Un estado no se promedia: cada tramo conserva lecturas reales y, si hubo un
// cambio dentro de él, también la primera lectura con el otro estado.
function downsampleState(points, maximum = 420) {
  if (points.length <= maximum) return points;
  const size = Math.ceil(points.length / maximum);
  const output = [];
  for (let index = 0; index < points.length; index += size) {
    const group = points.slice(index, index + size);
    output.push(group[0]);
    const change = group.find((point) => point.value !== group[0].value);
    if (change) output.push(change);
  }
  return output;
}

export function stateSummary(points) {
  if (!points.length) return null;
  const starts = points.filter((point, index) => (
    point.value === 1 && index > 0 && points[index - 1].value !== 1
  ));
  return {
    current: points[points.length - 1].value,
    starts: starts.length,
    lastOn: points.findLast((point) => point.value === 1)?.fecha || null,
    count: points.length,
  };
}

export function statistics(points) {
  const values = points.map((point) => point.value).filter(Number.isFinite);
  if (!values.length) return null;
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: values.reduce((sum, value) => sum + value, 0) / values.length,
    count: values.length,
  };
}

export function renderChart(canvas, points, variable, period, corrected = null) {
  if (activeChart) {
    activeChart.destroy();
    activeChart = null;
  }
  if (!points.length || !window.Chart) return null;

  const isState = variable.unit === "estado";
  const sampled = isState ? downsampleState(points) : downsample(points);
  const stateLabel = (value) => ({ 0: "Apagado", 1: "Encendido" }[value] ?? "");
  activeChart = new window.Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: sampled.map((point) => readableDate(point.fecha, period)),
      datasets: [{
        label: `${variable.label} (${variable.unit})`,
        data: sampled.map((point) => point.value),
        borderColor: variable.color,
        backgroundColor: `${variable.color}1f`,
        borderWidth: 2,
        pointRadius: sampled.length < 90 ? 2 : 0,
        pointHoverRadius: 4,
        fill: true,
        tension: isState ? 0 : 0.24,
        stepped: isState ? "before" : false,
      }, ...(corrected ? [{
        label: corrected.label,
        data: sampled.map((point) => point.corrected),
        borderColor: corrected.color,
        backgroundColor: corrected.color,
        borderWidth: 2,
        // Los puntos sueltos entre vacíos no forman línea: deben verse igual.
        pointRadius: (context) => {
          const { data } = context.dataset;
          const at = context.dataIndex;
          const isolated = data[at - 1] == null && data[at + 1] == null;
          return sampled.length < 90 || isolated ? 2 : 0;
        },
        pointHoverRadius: 4,
        fill: false,
        tension: 0.24,
        spanGaps: false,
      }] : [])],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 260 },
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: { display: Boolean(corrected), labels: { color: "#496361", boxHeight: 2 } },
        tooltip: {
          callbacks: {
            label(context) {
              if (isState) return stateLabel(context.parsed.y);
              if (corrected) {
                return `${context.dataset.label}: ${context.parsed.y.toFixed(1)} ${variable.unit}`;
              }
              return `${context.parsed.y.toFixed(variable.decimals)} ${variable.unit}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#627774", maxTicksLimit: 9, maxRotation: 0 },
        },
        y: {
          beginAtZero: isState || variable.unit === "µg/m³",
          grid: { color: "rgba(16, 59, 58, 0.08)" },
          ...(isState ? { min: 0, max: 1 } : {}),
          ticks: {
            color: "#627774",
            ...(isState ? { stepSize: 1, callback: stateLabel } : {}),
          },
          title: { display: !isState, text: variable.unit, color: "#627774" },
        },
      },
    },
  });
  return activeChart;
}

export function scheduleChart(canvas, points, variable, period, corrected = null) {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => renderChart(canvas, points, variable, period, corrected));
  });
}
