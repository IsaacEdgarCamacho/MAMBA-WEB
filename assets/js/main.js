import { getPublicCatalog } from "./data.js";
import { loadChordProFile } from "./catalog/catalog.repository.js";
import { renderSongView } from "./chordpro/song-view.js";
import { parseChordPro } from "./chordpro/parser.js";
import { renderCollection, renderSearchResults, renderSongCards } from "./ui.js";
import { setupSongEditor } from "./song-editor/song-editor.js";

let catalog;
const songControlStates = new Map();
let activeSongScrollTimer = null;
let activeScrollButton = null;

function stopAutoScroll() {
  if (activeSongScrollTimer) {
    window.clearInterval(activeSongScrollTimer);
    activeSongScrollTimer = null;
  }
  if (activeScrollButton) {
    activeScrollButton.textContent = "Iniciar desplazamiento";
    activeScrollButton = null;
  }
}

const routes = new Set(["inicio", "repertorios", "canciones", "agregar-cancion", "categorias", "tandas", "artistas", "cancion"]);
const routeLabels = Object.freeze({
  inicio: "Inicio",
  repertorios: "Repertorios",
  canciones: "Canciones",
  "agregar-cancion": "Agregar canción",
  categorias: "Categorías",
  tandas: "Tandas",
  artistas: "Artistas",
  cancion: "Canción",
});
const collectionByRoute = Object.freeze({
  repertorios: "repertoires",
  categorias: "categories",
  tandas: "sets",
  artistas: "artists",
});

function routeFromHash() {
  const hash = window.location.hash.slice(1);
  if (hash.startsWith("cancion/")) return "cancion";
  return routes.has(hash) ? hash : "inicio";
}

function songIdFromHash() {
  const hash = window.location.hash.slice(1);
  return hash.startsWith("cancion/") ? decodeURIComponent(hash.slice("cancion/".length)) : null;
}

function showRoute(route) {
  stopAutoScroll();
  document.querySelectorAll("[data-view]").forEach((view) => {
    view.hidden = view.dataset.view !== route;
  });

  document.querySelectorAll("[data-route]").forEach((link) => {
    if (link.dataset.route === route || (route === "cancion" && link.dataset.route === "canciones")) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  document.querySelector("[data-breadcrumb]").textContent = routeLabels[route];
  document.title = route === "inicio"
    ? "MAMBA — Repertorio musical"
    : `${routeLabels[route]} — MAMBA`;
  closeNavigation();

  if (route === "cancion") renderSelectedSong();
  if (route === "agregar-cancion") {
    const editorContainer = document.querySelector("[data-song-editor]");
    if (!editorContainer.dataset.initialized) {
      setupSongEditor(editorContainer);
      editorContainer.dataset.initialized = "true";
    }
  }
}

function closeNavigation() {
  document.body.classList.remove("nav-open");
  const menuButton = document.querySelector(".menu-button");
  if (menuButton) menuButton.setAttribute("aria-expanded", "false");
  const scrim = document.querySelector(".sidebar-scrim");
  if (scrim) scrim.hidden = true;
}

function openNavigation() {
  document.body.classList.add("nav-open");
  document.querySelector(".menu-button").setAttribute("aria-expanded", "true");
  document.querySelector(".sidebar-scrim").hidden = false;
}

function normalizeText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function findMatches(query) {
  const normalizedQuery = normalizeText(query);
  const matches = [];

  for (const song of catalog.songs ?? []) {
    if (
      normalizeText(song.title).includes(normalizedQuery)
      || normalizeText(song.artist).includes(normalizedQuery)
    ) {
      matches.push({ item: song, collection: "songs" });
    }
  }

  for (const artist of catalog.artists ?? []) {
    if (normalizeText(artist.name).includes(normalizedQuery)) {
      matches.push({ item: artist, collection: "artists" });
    }
  }

  for (const [collection, items] of Object.entries(catalog)) {
    if (collection === "songs" || collection === "artists") continue;
    for (const item of items ?? []) {
      const label = item.title ?? item.name ?? item.label ?? "";
      if (normalizeText(label).includes(normalizedQuery)) {
        matches.push({ item, collection });
      }
    }
  }
  return matches;
}

function renderCatalog() {
  document.querySelectorAll("[data-collection]").forEach((container) => {
    const collection = container.dataset.collection;
    container.innerHTML = renderCollection(catalog[collection] ?? [], collection);
  });

  const homeCategories = document.querySelector("[data-home-categories]");
  if (homeCategories) {
    homeCategories.innerHTML = renderCollection(catalog.categories, "categories", "home");
  }

  document.querySelectorAll("[data-count]").forEach((count) => {
    const collection = count.dataset.count;
    const collectionMap = {
      repertoires: catalog.repertoires,
      categories: catalog.categories,
      sets: catalog.sets,
      artists: catalog.artists,
      songs: catalog.songs,
    };
    count.textContent = collectionMap[collection]?.length ?? 0;
  });

  renderSongList();
}

function renderSongList(query = "") {
  const normalizedQuery = normalizeText(query);
  const songs = [...(catalog.songs ?? [])]
    .filter((song) => !normalizedQuery
      || normalizeText(song.title).includes(normalizedQuery)
      || normalizeText(song.artist).includes(normalizedQuery))
    .sort((a, b) => a.title.localeCompare(b.title, "es"));
  document.querySelector("[data-song-list]").innerHTML = renderSongCards(songs, normalizedQuery);
}

function setupSearch() {
  const input = document.querySelector("#catalog-search");
  const results = document.querySelector("#search-results");
  const form = document.querySelector(".search-panel");

  form.addEventListener("submit", (event) => event.preventDefault());
  input.addEventListener("input", () => {
    const query = input.value.trim();
    if (query.length < 2) {
      results.hidden = true;
      results.replaceChildren();
      return;
    }
    results.innerHTML = renderSearchResults(findMatches(query), query);
    results.hidden = false;
  });

  results.addEventListener("click", (event) => {
    const songLink = event.target.closest("[data-song-id]");
    if (songLink) window.location.hash = `cancion/${encodeURIComponent(songLink.dataset.songId)}`;
  });

  const songListSearch = document.querySelector("#song-list-search");
  songListSearch.addEventListener("input", () => renderSongList(songListSearch.value));
}

function setupNavigation() {
  document.querySelectorAll("[data-route]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const route = link.dataset.route;
      if (window.location.hash === `#${route}`) showRoute(route);
      else window.location.hash = route;
    });
  });

  window.addEventListener("hashchange", () => showRoute(routeFromHash()));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNavigation();
  });

  document.querySelector(".menu-button").addEventListener("click", () => {
    if (document.body.classList.contains("nav-open")) closeNavigation();
    else openNavigation();
  });
  document.querySelector(".sidebar-scrim").addEventListener("click", closeNavigation);
}

async function renderSelectedSong() {
  stopAutoScroll();
  const songId = songIdFromHash();
  const container = document.querySelector("[data-song-view]");
  const song = (catalog.songs ?? []).find((item) => item.id === songId);

  if (!song) {
    container.innerHTML = '<div class="empty-state"><h3>La canción no existe</h3><p>Volvé al catálogo y elegí una canción disponible.</p></div>';
    return;
  }

  container.innerHTML = '<div class="song-loading" role="status">Cargando canción…</div>';

  try {
    const filePath = song.file;
    const source = await loadChordProFile(filePath);
    const savedState = songControlStates.get(songId) ?? {};
    const view = renderSongView(song, source, { offset: savedState.offset });
    container.innerHTML = view.html;
    setupSongTools(container, view.originalKey, savedState);
  } catch (error) {
    container.innerHTML = `<div class="empty-state" role="alert"><h3>No se pudo abrir la canción</h3><p>${escapeHTML(error.message)}</p></div>`;
  }
}

function setupSongTools(container, originalKey, state = {}) {
  let offset = state.offset ?? 0;
  let fontSize = state.fontSize ?? 18;
  let chordsVisible = state.chordsVisible ?? true;
  const songId = songIdFromHash();
  const song = (catalog.songs ?? []).find((item) => item.id === songId);

  function saveControlState() {
    songControlStates.set(songId, { offset, fontSize, chordsVisible });
  }

  function stopScrollTimer() {
    stopAutoScroll();
  }

  const sheet = container.querySelector("[data-song-sheet]");
  if (sheet) {
    sheet.dataset.fontSize = String(fontSize);
    sheet.dataset.chordsVisible = String(chordsVisible);
  }
  const chordsButton = container.querySelector("[data-toggle-chords]");
  if (chordsButton) {
    chordsButton.textContent = chordsVisible ? "Ocultar acordes" : "Mostrar acordes";
    chordsButton.setAttribute("aria-pressed", String(chordsVisible));
  }

  const fullscreenButton = container.querySelector(".song-fullscreen");
  function syncFullscreenButton() {
    if (!fullscreenButton) return;
    const active = Boolean(document.fullscreenElement);
    fullscreenButton.setAttribute("aria-pressed", String(active));
    fullscreenButton.setAttribute("aria-label", active ? "Salir de pantalla completa" : "Activar pantalla completa");
  }
  syncFullscreenButton();
  if (container.fullscreenChangeHandler) {
    document.removeEventListener("fullscreenchange", container.fullscreenChangeHandler);
  }
  container.fullscreenChangeHandler = syncFullscreenButton;
  document.addEventListener("fullscreenchange", container.fullscreenChangeHandler);

  if (container.songClickHandler) {
    container.removeEventListener("click", container.songClickHandler);
  }

  container.songClickHandler = async (event) => {
    const transposeButton = event.target.closest("[data-transpose]");
    if (transposeButton) {
      offset += Number(transposeButton.dataset.transpose);
      saveControlState();
      stopScrollTimer();
      await rerenderSong();
      return;
    }

    const fontButton = event.target.closest("[data-font]");
    if (fontButton) {
      fontSize = Math.min(28, Math.max(14, fontSize + Number(fontButton.dataset.font)));
      container.querySelector("[data-song-sheet]").dataset.fontSize = String(fontSize);
      saveControlState();
      return;
    }

    const chordsButton = event.target.closest("[data-toggle-chords]");
    if (chordsButton) {
      chordsVisible = !chordsVisible;
      const sheet = container.querySelector("[data-song-sheet]");
      sheet.dataset.chordsVisible = String(chordsVisible);
      chordsButton.textContent = chordsVisible ? "Ocultar acordes" : "Mostrar acordes";
      chordsButton.setAttribute("aria-pressed", String(chordsVisible));
      saveControlState();
      return;
    }

    const scrollButton = event.target.closest("[data-auto-scroll]");
    if (scrollButton) {
      if (activeSongScrollTimer) {
        stopScrollTimer();
        scrollButton.textContent = "Iniciar desplazamiento";
      } else {
        activeSongScrollTimer = window.setInterval(() => window.scrollBy({ top: 1, behavior: "auto" }), 35);
        activeScrollButton = scrollButton;
        scrollButton.textContent = "Detener desplazamiento";
      }
      return;
    }

    const fullscreenButton = event.target.closest(".song-fullscreen");
    if (fullscreenButton) {
      const view = container.querySelector(".song-view");
      if (!document.fullscreenElement) {
        if (view?.requestFullscreen) {
          view.requestFullscreen().catch(() => syncFullscreenButton());
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => syncFullscreenButton());
      }
    }
  };
  container.addEventListener("click", container.songClickHandler);

  async function rerenderSong() {
    stopScrollTimer();
    const source = await loadChordProFile(song.file);
    const view = renderSongView(song, source, { offset });
    container.innerHTML = view.html;
    setupSongTools(container, view.originalKey, { offset, fontSize, chordsVisible });
    const sheet = container.querySelector("[data-song-sheet]");
    if (sheet) {
      sheet.dataset.fontSize = String(fontSize);
      sheet.dataset.chordsVisible = String(chordsVisible);
    }
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

async function init() {
  try {
    catalog = await getPublicCatalog();
  } catch (error) {
    console.error(error);
    catalog = { songs: [], artists: [], categories: [], genres: [], repertoires: [], sets: [] };
    const mainContent = document.querySelector(".main-content");
    mainContent.insertAdjacentHTML("afterbegin", '<div class="demo-banner" role="alert">No se pudo cargar el índice del catálogo. Verificá <code>assets/data/catalog.json</code>.</div>');
  }
  renderCatalog();
  setupSearch();
  setupNavigation();
  showRoute(routeFromHash());
}

init();
