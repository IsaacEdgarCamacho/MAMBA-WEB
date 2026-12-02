import { getPublicCatalog } from "./data.js";
import { renderCollection, renderSearchResults } from "./ui.js";

const catalog = getPublicCatalog();
const routes = new Set(["inicio", "repertorios", "categorias", "tandas", "artistas"]);
const routeLabels = Object.freeze({
  inicio: "Inicio",
  repertorios: "Repertorios",
  categorias: "Categorías",
  tandas: "Tandas",
  artistas: "Artistas",
});
const collectionByRoute = Object.freeze({
  repertorios: "repertoires",
  categorias: "categories",
  tandas: "sets",
  artistas: "artists",
});

function routeFromHash() {
  const route = window.location.hash.slice(1);
  return routes.has(route) ? route : "inicio";
}

function showRoute(route) {
  document.querySelectorAll("[data-view]").forEach((view) => {
    view.hidden = view.dataset.view !== route;
  });

  document.querySelectorAll("[data-route]").forEach((link) => {
    if (link.dataset.route === route) {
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
}

function closeNavigation() {
  document.body.classList.remove("nav-open");
  document.querySelector(".menu-button").setAttribute("aria-expanded", "false");
  document.querySelector(".sidebar-scrim").hidden = true;
}

function openNavigation() {
  document.body.classList.add("nav-open");
  document.querySelector(".menu-button").setAttribute("aria-expanded", "true");
  document.querySelector(".sidebar-scrim").hidden = false;
}

function normalizeText(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function findMatches(query) {
  const normalizedQuery = normalizeText(query);
  return Object.entries(catalog).flatMap(([collection, items]) =>
    items
      .filter((item) => {
        const label = item.title ?? item.name ?? item.label ?? "";
        return normalizeText(String(label)).includes(normalizedQuery);
      })
      .map((item) => ({ item, collection })),
  );
}

function renderCatalog() {
  document.querySelectorAll("[data-collection]").forEach((container) => {
    const collection = container.dataset.collection;
    container.innerHTML = renderCollection(catalog[collection] ?? [], collection);
  });

  document.querySelector("[data-home-categories]").innerHTML = renderCollection(
    catalog.categories,
    "categories",
    "home",
  );

  document.querySelectorAll("[data-count]").forEach((count) => {
    const collection = count.dataset.count;
    count.textContent = catalog[collection]?.length ?? 0;
  });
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
}

function setupNavigation() {
  document.querySelectorAll("[data-route]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const route = link.dataset.route;
      if (window.location.hash === `#${route}`) {
        showRoute(route);
      } else {
        window.location.hash = route;
      }
    });
  });

  window.addEventListener("hashchange", () => showRoute(routeFromHash()));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNavigation();
  });

  document.querySelector(".menu-button").addEventListener("click", () => {
    if (document.body.classList.contains("nav-open")) {
      closeNavigation();
    } else {
      openNavigation();
    }
  });
  document.querySelector(".sidebar-scrim").addEventListener("click", closeNavigation);
}

renderCatalog();
setupSearch();
setupNavigation();
showRoute(routeFromHash());
