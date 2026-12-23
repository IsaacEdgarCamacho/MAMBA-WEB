const collectionLabels = Object.freeze({
  songs: "canciones",
  repertoires: "repertorios",
  categories: "categorías",
  sets: "tandas",
  artists: "artistas",
});

const iconByCollection = Object.freeze({
  songs: "music",
  repertoires: "music",
  categories: "layers",
  sets: "list",
  artists: "mic",
});

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

export function renderEmptyState(collection, location = "page") {
  const label = collectionLabels[collection] ?? "elementos";
  const title = location === "home" ? "Todavía no hay categorías" : `Todavía no hay ${label}`;
  const description = location === "home"
    ? "Cuando el catálogo tenga categorías, vas a poder explorarlas desde acá."
    : `Este espacio se va a completar cuando haya ${label} disponibles en el catálogo.`;

  return `
    <div class="empty-state" role="status">
      <span class="empty-state-icon">${icon(iconByCollection[collection] ?? "spark")}</span>
      <h3>${title}</h3>
      <p>${description}</p>
    </div>
  `;
}

export function renderCollection(items, collection, location = "page") {
  if (items.length === 0) {
    return renderEmptyState(collection, location);
  }

  return items.map((item) => {
    const name = item.title ?? item.name ?? item.label ?? "";
    const safeName = escapeHTML(name);
    return `
      <article class="entity-card">
        <span class="entity-card-icon">${icon(iconByCollection[collection] ?? "music")}</span>
        <div><h3>${safeName}</h3></div>
      </article>
    `;
  }).join("");
}

export function renderSearchResults(results, query) {
  if (results.length === 0) {
    return `No encontramos coincidencias para “${escapeHTML(query)}”. El catálogo todavía no tiene contenido cargado.`;
  }

  const items = results.map(({ item, collection }) => {
    const name = escapeHTML(item.title ?? item.name ?? item.label ?? "");
    const kind = escapeHTML(collectionLabels[collection] ?? "elemento");
    const songAttribute = collection === "songs" ? ` data-song-id="${escapeHTML(item.id)}"` : "";
    return `<li class="search-result-item"${songAttribute}><span>${name}</span><span class="search-result-kind">${kind}</span></li>`;
  }).join("");

  return `<span>Resultados en el catálogo</span><ul class="search-result-list">${items}</ul>`;
}

export function renderSongCards(items, activeQuery = "") {
  if (items.length === 0) {
    return renderEmptyState("songs");
  }

  return items.map((song) => `
    <article class="entity-card song-card ${song.demo ? "song-card-demo" : ""}">
      <span class="entity-card-icon">${icon("music")}</span>
      <div>
        <h3>${escapeHTML(song.title)}</h3>
        <p>${escapeHTML(song.artist)}${activeQuery ? "" : ""}</p>
      </div>
      <a class="song-open-link" href="#cancion/${encodeURIComponent(song.id)}">Abrir</a>
    </article>
  `).join("");
}
