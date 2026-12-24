import { CONFIG } from "./config.js";

const SESSION_KEY = "auca-visita-contada";

function alreadyCounted() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markCounted() {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // Sin almacenamiento disponible: solo se pierde la deduplicación.
  }
}

// Suma una visita por sesión de pestaña. Si el servicio falla, el contador
// permanece oculto y el resto del sitio no se ve afectado.
export async function showVisits(element) {
  if (!element) return;
  const action = alreadyCounted() ? "get" : "hit";
  try {
    const response = await fetch(`${CONFIG.visitsApiBase}/${action}/${CONFIG.visitsKey}`, {
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return;
    const { value } = await response.json();
    if (!Number.isFinite(value)) return;
    if (action === "hit") markCounted();
    element.textContent = `Visitas: ${value.toLocaleString("es-CL")}`;
    element.hidden = false;
  } catch {
    // El contador es opcional.
  }
}
