const LABEL = { confirmada: "Ubicación confirmada", referencial: "Ubicación referencial, pendiente de instalación" };

export function hasLocation(station) {
  return Number.isFinite(station.latitude) && Number.isFinite(station.longitude);
}

export function formatCoordinates(station) {
  return `${station.latitude.toFixed(6)}, ${station.longitude.toFixed(6)}`;
}

function popupContent(station, onOpen) {
  const content = document.createElement("div");
  content.className = "map-popup";
  if (station.photo) {
    const image = document.createElement("img");
    image.src = station.photo;
    image.alt = `Instalación de ${station.name}`;
    image.style.objectPosition = station.photo_position || "50% 50%";
    content.append(image);
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "photo-placeholder";
    placeholder.textContent = "Fotografía pendiente";
    content.append(placeholder);
  }
  const title = document.createElement("strong");
  title.textContent = station.name;
  const status = document.createElement("span");
  status.textContent = LABEL[station.location_status] || LABEL.referencial;
  const coordinates = document.createElement("span");
  coordinates.textContent = formatCoordinates(station);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Ver datos";
  button.addEventListener("click", () => onOpen(station.code));
  content.append(title, status, coordinates, button);
  return content;
}

export function renderMap(container, stations, onOpen) {
  const located = stations.filter(hasLocation);
  if (!window.L || !located.length) {
    container.textContent = "Mapa no disponible.";
    return;
  }
  const { L } = window;
  const map = L.map(container, { scrollWheelZoom: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  located.forEach((station) => {
    const pending = station.location_status !== "confirmada";
    L.marker([station.latitude, station.longitude], {
      title: `${station.name}${pending ? " (referencial)" : ""}`,
      icon: L.divIcon({
        className: `map-marker${pending ? " is-pending" : ""}`,
        html: station.name.replace(/\D+/g, ""),
        iconSize: [34, 34],
      }),
    }).addTo(map).bindPopup(popupContent(station, onOpen), { minWidth: 200, maxWidth: 220 });
  });
  map.fitBounds(located.map((station) => [station.latitude, station.longitude]), {
    padding: [50, 50],
    maxZoom: 16,
  });
}
