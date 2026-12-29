export const APPEARANCE_DEFAULTS = Object.freeze({
  lyrics: "#f0f1ed",
  chords: "#c5e478",
  section: "#c5e478",
  background: "#171a18",
  chordBackground: "#171a18",
});

export const APPEARANCE_STORAGE_KEY = "mamba-appearance-preferences-v1";

const cssVariables = Object.freeze({
  lyrics: "--song-lyrics-color",
  chords: "--song-chords-color",
  section: "--song-section-color",
  background: "--song-background-color",
  chordBackground: "--song-chord-background",
});

export function isValidHexColor(value) {
  return /^#[\da-f]{6}$/i.test(String(value));
}

export function normalizeAppearancePreferences(value) {
  const preferences = { ...APPEARANCE_DEFAULTS };
  if (!value || typeof value !== "object" || Array.isArray(value)) return preferences;
  for (const key of Object.keys(APPEARANCE_DEFAULTS)) {
    if (value[key] === undefined) continue;
    if (!isValidHexColor(value[key])) {
      throw new TypeError(`El color "${key}" debe tener formato hexadecimal #RRGGBB.`);
    }
    preferences[key] = value[key].toLowerCase();
  }
  return preferences;
}

export function createAppearancePreferences({
  storage,
  rootElement = globalThis.document?.documentElement,
} = {}) {
  function getStorage() {
    return storage === undefined ? globalThis.localStorage : storage;
  }

  function apply(value) {
    const preferences = normalizeAppearancePreferences(value);
    for (const [key, variable] of Object.entries(cssVariables)) {
      rootElement?.style.setProperty(variable, preferences[key]);
    }
    return preferences;
  }

  function load() {
    try {
      const stored = getStorage()?.getItem(APPEARANCE_STORAGE_KEY);
      return apply(stored ? JSON.parse(stored) : APPEARANCE_DEFAULTS);
    } catch (error) {
      console.error("No se pudieron cargar las preferencias de apariencia.", error);
      return apply(APPEARANCE_DEFAULTS);
    }
  }

  function save(value) {
    const preferences = normalizeAppearancePreferences(value);
    const targetStorage = getStorage();
    if (!targetStorage) throw new Error("El almacenamiento local no está disponible.");
    targetStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(preferences));
    apply(preferences);
    return preferences;
  }

  return { apply, load, save };
}

export function setupAppearanceSettings() {
  const dialog = document.querySelector("[data-appearance-dialog]");
  if (!dialog) return;

  const preferencesStore = createAppearancePreferences();
  let saved = preferencesStore.load();
  let draft = { ...saved };
  const status = dialog.querySelector("[data-appearance-status]");
  const fields = [...dialog.querySelectorAll("[data-appearance-color]")];

  function syncFields() {
    for (const field of fields) {
      const key = field.dataset.appearanceColor;
      const picker = field.querySelector("[data-appearance-picker]");
      const hex = field.querySelector("[data-appearance-hex]");
      picker.value = draft[key];
      hex.value = draft[key];
      hex.setCustomValidity("");
    }
  }

  function updateColor(field, value, source) {
    const key = field.dataset.appearanceColor;
    const picker = field.querySelector("[data-appearance-picker]");
    const hex = field.querySelector("[data-appearance-hex]");
    if (!isValidHexColor(value)) {
      hex.setCustomValidity("Ingresá un color hexadecimal como #C5E478.");
      if (source === "hex") hex.reportValidity();
      return;
    }
    const color = value.toLowerCase();
    draft[key] = color;
    picker.value = color;
    hex.value = color;
    hex.setCustomValidity("");
    preferencesStore.apply(draft);
    status.textContent = "Vista previa actualizada. Guardá para conservarla en este navegador.";
  }

  document.addEventListener("click", (event) => {
    const openButton = event.target instanceof Element
      ? event.target.closest("[data-appearance-open]")
      : null;
    if (!openButton) return;
    draft = { ...saved };
    syncFields();
    status.textContent = "Los colores se guardan solo en este navegador.";
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  });

  for (const field of fields) {
    const picker = field.querySelector("[data-appearance-picker]");
    const hex = field.querySelector("[data-appearance-hex]");
    picker.addEventListener("input", () => updateColor(field, picker.value, "picker"));
    hex.addEventListener("input", () => updateColor(field, hex.value, "hex"));
  }

  dialog.querySelector("[data-appearance-reset]").addEventListener("click", () => {
    draft = { ...APPEARANCE_DEFAULTS };
    syncFields();
    preferencesStore.apply(draft);
    status.textContent = "Vista previa restaurada. Guardá para conservar los valores predeterminados.";
  });

  dialog.querySelector("[data-appearance-save]").addEventListener("click", () => {
    const invalidField = fields
      .map((field) => field.querySelector("[data-appearance-hex]"))
      .find((field) => !isValidHexColor(field.value));
    if (invalidField) {
      invalidField.setCustomValidity("Ingresá un color hexadecimal como #C5E478.");
      invalidField.reportValidity();
      return;
    }
    try {
      saved = preferencesStore.save(draft);
      draft = { ...saved };
      status.textContent = "Colores guardados en este navegador.";
      dialog.close();
    } catch (error) {
      status.textContent = `No se pudieron guardar los colores: ${error.message}`;
    }
  });

  dialog.querySelectorAll("[data-appearance-close]").forEach((button) => {
    button.addEventListener("click", () => dialog.close());
  });
  dialog.addEventListener("close", () => {
    draft = { ...saved };
    preferencesStore.apply(saved);
  });
}
