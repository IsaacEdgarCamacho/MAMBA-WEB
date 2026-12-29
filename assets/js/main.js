import { getPublicCatalog } from "./data.js";
import { loadChordProFile } from "./catalog/catalog.repository.js";
import { renderSongView } from "./chordpro/song-view.js";
import { parseChordPro } from "./chordpro/parser.js";
import { renderCollection, renderSearchResults, renderSongCards } from "./ui.js";
import { setupSongEditor } from "./song-editor/song-editor.js";
import { createAuthRepository, isAdministrator } from "./auth/auth.repository.js";
import { canAccessRoute } from "./auth/access-control.js";
import { createSongRepository } from "./catalog/repository.factory.js";
import { setupAppearanceSettings } from "./appearance-preferences.js";

let catalog;
let adminSongs = [];
let authRepository;
let songRepository;
let administratorState = { session: null, isAdmin: false };
let adminLibraryError = null;
let catalogReloadId = 0;
let authStateRevision = 0;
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

const routes = new Set([
  "inicio",
  "repertorios",
  "canciones",
  "agregar-cancion",
  "administracion",
  "admin-cancion",
  "categorias",
  "tandas",
  "artistas",
  "cancion",
]);
const routeLabels = Object.freeze({
  inicio: "Inicio",
  repertorios: "Repertorios",
  canciones: "Biblioteca",
  "agregar-cancion": "Agregar canción",
  administracion: "Administración",
  "admin-cancion": "Canción",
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
  if (hash.startsWith("administracion/cancion/")) return "admin-cancion";
  if (hash.startsWith("cancion/")) return "cancion";
  return routes.has(hash) ? hash : "canciones";
}

function songIdFromHash() {
  const hash = window.location.hash.slice(1);
  if (hash.startsWith("administracion/cancion/")) {
    return decodeURIComponent(hash.slice("administracion/cancion/".length));
  }
  return hash.startsWith("cancion/") ? decodeURIComponent(hash.slice("cancion/".length)) : null;
}

function getEditingSongFromSession() {
  try {
    return JSON.parse(sessionStorage.getItem("mamba-editing-song")) ?? null;
  } catch {
    return null;
  }
}

function showRoute(route) {
  stopAutoScroll();
  if (!canAccessRoute(route, administratorState.isAdmin)) {
    if (window.location.hash !== "#canciones") window.location.hash = "canciones";
    return;
  }
  document.querySelectorAll("[data-view]").forEach((view) => {
    view.hidden = view.dataset.view !== route;
  });

  document.querySelectorAll("[data-route]").forEach((link) => {
    if (
      link.dataset.route === route
      || (route === "cancion" && link.dataset.route === "canciones")
      || (route === "admin-cancion" && link.dataset.route === "administracion")
    ) {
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

  if (route === "cancion" || route === "admin-cancion") renderSelectedSong(route);
  if (route === "administracion") renderAdminSongList();
  if (route === "agregar-cancion") {
    const editorContainer = document.querySelector("[data-song-editor]");
    setupSongEditor(editorContainer, {
      existingSong: getEditingSongFromSession(),
      songRepository,
      authState: administratorState,
    });
    editorContainer.dataset.initialized = "true";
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
  populateSongFilters();
}

function renderSongList() {
  const search = document.querySelector("#song-list-search");
  const genreFilter = document.querySelector("#song-list-genre");
  const categoryFilter = document.querySelector("#song-list-category");
  const query = search?.value ?? "";
  const normalizedQuery = normalizeText(query);
  const genre = genreFilter?.value ?? "";
  const category = categoryFilter?.value ?? "";
  const songs = [...(catalog.songs ?? [])]
    .filter((song) => !normalizedQuery
      || normalizeText(song.title).includes(normalizedQuery)
      || normalizeText(song.artist).includes(normalizedQuery))
    .filter((song) => !genre || song.genre === genre)
    .filter((song) => !category || song.category === category)
    .sort((a, b) => a.title.localeCompare(b.title, "es"));
  document.querySelector("[data-song-list]").innerHTML = renderSongCards(songs, normalizedQuery);
}

function populateSongFilters() {
  const options = [
    ["#song-list-genre", "genre", "Todos los géneros"],
    ["#song-list-category", "category", "Todas las categorías"],
  ];
  for (const [selector, property, placeholder] of options) {
    const select = document.querySelector(selector);
    if (!select) continue;
    const selected = select.value;
    const values = [...new Set((catalog.songs ?? [])
      .map((song) => song[property])
      .filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "es"));
    select.innerHTML = `<option value="">${placeholder}</option>${values.map((value) =>
      `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`
    ).join("")}`;
    if (values.includes(selected)) select.value = selected;
  }
}

function renderAdminSongList() {
  const host = document.querySelector("[data-admin-song-list]");
  if (!host) return;
  const errorBox = document.querySelector("[data-admin-library-error]");
  errorBox.hidden = !adminLibraryError;
  errorBox.textContent = adminLibraryError ?? "";
  const query = normalizeText(document.querySelector("[data-admin-song-search]")?.value ?? "");
  const status = document.querySelector("[data-admin-song-status]")?.value ?? "";
  const statusLabels = { draft: "Borrador", published: "Publicada", archived: "Archivada" };
  const songs = adminSongs.filter((song) =>
    (!query || normalizeText(song.title).includes(query) || normalizeText(song.artist).includes(query))
    && (!status || song.status === status)
  ).sort((left, right) => left.title.localeCompare(right.title, "es"));

  host.innerHTML = songs.length
    ? songs.map((song) => `
      <article class="entity-card admin-song-card">
        <span class="entity-card-icon"><svg class="icon" aria-hidden="true"><use href="#icon-music"></use></svg></span>
        <div>
          <h3>${escapeHTML(song.title)}</h3>
          <p>${escapeHTML(song.artist)} · ${statusLabels[song.status] ?? "Publicada"}</p>
        </div>
        <a class="song-open-link" href="#administracion/cancion/${encodeURIComponent(song.id)}">Abrir</a>
      </article>
    `).join("")
    : '<div class="empty-state" role="status"><h3>No hay canciones para mostrar</h3><p>Probá otro filtro o agregá una canción desde el editor.</p></div>';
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
  songListSearch.addEventListener("input", renderSongList);
  document.querySelector("#song-list-genre").addEventListener("change", renderSongList);
  document.querySelector("#song-list-category").addEventListener("change", renderSongList);
  document.querySelector("[data-admin-song-search]").addEventListener("input", renderAdminSongList);
  document.querySelector("[data-admin-song-status]").addEventListener("change", renderAdminSongList);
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

async function renderSelectedSong(route) {
  stopAutoScroll();
  const songId = songIdFromHash();
  const container = document.querySelector("[data-song-view]");
  const isAdminRoute = route === "admin-cancion";
  const songs = isAdminRoute ? adminSongs : catalog.songs ?? [];
  const song = songs.find((item) => item.id === songId);

  if (!song) {
    container.innerHTML = `<div class="empty-state"><h3>La canción no existe</h3><p>Volvé a ${isAdminRoute ? "administración" : "la biblioteca"} y elegí una canción disponible.</p></div>`;
    return;
  }

  container.innerHTML = `<a class="song-back-link" href="#${isAdminRoute ? "administracion" : "canciones"}">← Volver a ${isAdminRoute ? "administración" : "la biblioteca"}</a><div class="song-loading" role="status">Cargando canción…</div>`;

  try {
    const source = song.chordpro_content
      ? song.chordpro_content
      : await loadChordProFile(song.file);
    const savedState = songControlStates.get(songId) ?? {};
    const view = renderSongView(song, source, { offset: savedState.offset });
    container.innerHTML = `<a class="song-back-link" href="#${isAdminRoute ? "administracion" : "canciones"}">← Volver a ${isAdminRoute ? "administración" : "la biblioteca"}</a>${view.html}`;
    if (isAdminRoute) addAdminSongActions(container, song);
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
  const songs = routeFromHash() === "admin-cancion" ? adminSongs : catalog.songs ?? [];
  const song = songs.find((item) => item.id === songId);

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
    const source = song.chordpro_content
      ? song.chordpro_content
      : await loadChordProFile(song.file);
    const view = renderSongView(song, source, { offset });
    const isAdminRoute = routeFromHash() === "admin-cancion";
    container.innerHTML = `<a class="song-back-link" href="#${isAdminRoute ? "administracion" : "canciones"}">← Volver a ${isAdminRoute ? "administración" : "la biblioteca"}</a>${view.html}`;
    if (isAdminRoute) addAdminSongActions(container, song);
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

function addAdminSongActions(container, song) {
  if (!administratorState.isAdmin) return;
  const header = container.querySelector(".song-header");
  if (!header) return;

  const actions = document.createElement("div");
  actions.className = "admin-song-actions";
  actions.innerHTML = `
    <button class="secondary-button" type="button" data-edit-song>Editar</button>
    ${song.status === "archived"
      ? '<button class="primary-button" type="button" data-publish-song>Publicar</button>'
      : '<button class="secondary-button" type="button" data-archive-song>Archivar</button>'}
    <button class="secondary-button" type="button" data-delete-song>Eliminar</button>
  `;
  header.append(actions);

  actions.querySelector("[data-edit-song]").addEventListener("click", () => {
    sessionStorage.setItem("mamba-editing-song", JSON.stringify(song));
    window.location.hash = "agregar-cancion";
  });
  actions.querySelector("[data-publish-song]")?.addEventListener("click", () => updateSongStatus(song.id, "published"));
  actions.querySelector("[data-archive-song]")?.addEventListener("click", () => updateSongStatus(song.id, "archived"));
  actions.querySelector("[data-delete-song]").addEventListener("click", async () => {
    if (!window.confirm(`¿Eliminar "${song.title}" de Supabase? Esta acción no se puede deshacer.`)) return;
    try {
      await songRepository.deleteSong(song.id);
      await reloadCatalog();
      window.location.hash = "administracion";
    } catch (error) {
      window.alert(`No se pudo eliminar la canción: ${error.message}`);
    }
  });
}

async function updateSongStatus(id, status) {
  try {
    const updated = status === "published"
      ? await songRepository.publishSong(id)
      : await songRepository.archiveSong(id);
    await reloadCatalog();
    window.location.hash = `administracion/cancion/${encodeURIComponent(updated.id)}`;
  } catch (error) {
    window.alert(`No se pudo cambiar el estado de la canción: ${error.message}`);
  }
}

async function reloadCatalog() {
  const requestId = ++catalogReloadId;
  const publicCatalog = await getPublicCatalog();
  if (requestId !== catalogReloadId) return;
  catalog = publicCatalog;
  renderCatalog();

  if (!administratorState.isAdmin) {
    adminSongs = [];
    adminLibraryError = null;
    renderAdminSongList();
    return;
  }

  try {
    adminSongs = await songRepository.listAll();
    adminLibraryError = null;
  } catch (error) {
    adminSongs = [];
    adminLibraryError = `No se pudo cargar el catálogo administrativo: ${error.message}`;
    console.error(error);
  }
  if (requestId === catalogReloadId) renderAdminSongList();
}

function setupAdminInterface() {
  const openButtons = [...document.querySelectorAll("[data-admin-open]")];
  const dialog = document.querySelector("[data-admin-dialog]");
  const loginForm = document.querySelector("[data-admin-login-form]");
  const loginPanel = dialog.querySelector("[data-admin-login-form]");
  const adminPanel = dialog.querySelector("[data-admin-panel]");
  const errorBox = dialog.querySelector("[data-admin-error]");
  const sidebarLabel = document.querySelector("[data-sidebar-admin-label]");
  const sessionStatus = document.querySelector("[data-session-status]");
  const adminRouteLink = document.querySelector('[data-route="administracion"]');

  openButtons.forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    });
  });

  dialog.querySelectorAll("[data-admin-close]").forEach((closeButton) => {
    closeButton.addEventListener("click", () => dialog.close());
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = loginForm.querySelector("[data-admin-login]");
    const formData = new FormData(loginForm);
    submitButton.disabled = true;
    errorBox.hidden = true;
    try {
      const session = await authRepository.signIn(
        String(formData.get("email")).trim(),
        String(formData.get("password")),
      );
      const isAdmin = await isAdministrator(session);
      if (!isAdmin) {
        await authRepository.signOut();
        loginForm.reset();
        errorBox.hidden = false;
        errorBox.innerHTML = "<strong>Acceso limitado.</strong><p>La cuenta inició sesión, pero no está registrada como administradora.</p>";
        renderAdminState({ session: null, isAdmin: false });
        return;
      }
      renderAdminState({ session, isAdmin: true });
      loginForm.reset();
      dialog.close();
      window.location.hash = "administracion";
    } catch (error) {
      errorBox.hidden = false;
      errorBox.innerHTML = `<strong>No se pudo iniciar sesión.</strong><p>${escapeHTML(error.message)}</p>`;
    } finally {
      submitButton.disabled = false;
    }
  });

  dialog.querySelector("[data-admin-logout]").addEventListener("click", async () => {
    try {
      await authRepository.signOut();
      renderAdminState({ session: null, isAdmin: false });
      loginForm.reset();
      errorBox.hidden = true;
      dialog.close();
      sessionStorage.removeItem("mamba-editing-song");
      window.location.hash = "canciones";
    } catch (error) {
      window.alert(`No se pudo cerrar la sesión: ${error.message}`);
    }
  });

  dialog.querySelector("[data-admin-new-song]").addEventListener("click", () => {
    sessionStorage.removeItem("mamba-editing-song");
    dialog.close();
    window.location.hash = "agregar-cancion";
  });

  dialog.querySelector("[data-admin-dashboard]").addEventListener("click", () => {
    dialog.close();
    window.location.hash = "administracion";
  });

  document.querySelector("[data-admin-create-song]").addEventListener("click", () => {
    sessionStorage.removeItem("mamba-editing-song");
    window.location.hash = "agregar-cancion";
  });

  function renderAdminState({ session, isAdmin, error = null }) {
    const changed = administratorState.isAdmin !== isAdmin;
    administratorState = { session, isAdmin };
    loginPanel.hidden = isAdmin;
    adminPanel.hidden = !isAdmin;
    openButtons.forEach((button) => {
      button.hidden = false;
      if (button.classList.contains("admin-button")) {
        button.textContent = isAdmin ? "Administrador" : "Administrar";
      }
    });
    if (sidebarLabel) sidebarLabel.textContent = isAdmin ? "Administrador" : "Administración";
    if (sessionStatus) sessionStatus.textContent = isAdmin ? "Administrador" : "Consulta pública";
    if (adminRouteLink) adminRouteLink.hidden = !isAdmin;
    dialog.querySelector("[data-admin-email]").textContent =
      session?.user?.email ?? "Administrador";
    document.querySelectorAll("[data-admin-only]").forEach((element) => {
      element.hidden = !isAdmin;
    });
    if (error) console.error("Se denegó el acceso administrativo.", error);
    if (
      !isAdmin
      && ["administracion", "admin-cancion", "agregar-cancion"].includes(routeFromHash())
    ) {
      sessionStorage.removeItem("mamba-editing-song");
      window.location.hash = "canciones";
    }
    if (changed) {
      if (catalog) void reloadCatalog();
    }
  }

  authRepository.onAuthStateChange((state) => {
    authStateRevision += 1;
    renderAdminState(state);
  });

  async function refreshAdminState() {
    const revision = authStateRevision;
    try {
      const session = await authRepository.getSession();
      const isAdmin = await isAdministrator(session);
      if (revision !== authStateRevision) return;
      renderAdminState({ session, isAdmin });
    } catch (error) {
      console.error(error);
      if (revision === authStateRevision) {
        renderAdminState({ session: null, isAdmin: false, error });
      }
    }
  }
  return refreshAdminState;
}

async function init() {
  authRepository = createAuthRepository();
  songRepository = createSongRepository();
  setupAppearanceSettings();
  const refreshAdminState = setupAdminInterface();
  await refreshAdminState();
  try {
    await reloadCatalog();
  } catch (error) {
    console.error(error);
    catalog = { songs: [], artists: [], categories: [], genres: [], repertoires: [], sets: [] };
    const mainContent = document.querySelector(".main-content");
    mainContent.insertAdjacentHTML("afterbegin", '<div class="demo-banner" role="alert">No se pudo cargar el índice del catálogo. Verificá <code>assets/data/catalog.json</code>.</div>');
    renderCatalog();
  }
  setupSearch();
  setupNavigation();
  showRoute(routeFromHash());
}

init();
