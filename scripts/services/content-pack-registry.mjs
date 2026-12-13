/**
 * services/content-pack-registry.mjs — content packs other modules offer (2026-12-13).
 *
 * The module's own Streets of 2045 and every clothing drop an add-on module ships register here, so GM Config →
 * Config Data → Content packs can list them with Import / Update. An add-on registers in its setup hook:
 *
 *   Hooks.once("styleCheckerRegisterPacks", (api) => api.registerContentPack({
 *     id: "hollow-saint-01", module: "my-module", file: "content/hollow-saint-01.json",
 *     name: "Hollow Saint: First Mass", release: "1.0.0", note: "…",
 *   }));
 *
 * (or call game.modules.get("night-city-style-over-all").api.registerContentPack(…) at any time after init).
 * Registering only lists a pack; nothing changes in a world until the GM imports it.
 *
 * Pure apart from the module-level list: node-gated (checks/pack-registry.mjs).
 */

const ID_RE = /^[a-z0-9_-]+$/i;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const _packs = new Map();

/**
 * Check and normalise a registration.
 * @returns {{ ok: boolean, errors: string[], entry: object|null }}
 */
export function normalizeRegistration(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["A registration must be an object."], entry: null };
  if (!ID_RE.test(raw.id ?? "")) errors.push("id: letters, numbers, - or _.");
  if (!raw.module || typeof raw.module !== "string") errors.push("module: the id of the module that ships the file.");
  if (!/\.json$/i.test(raw.file ?? "") || /^[a-z]+:|^\/|\.\./i.test(raw.file ?? "")) errors.push("file: a .json path inside the module, e.g. content/my-pack.json.");
  if (raw.release != null && !SEMVER_RE.test(raw.release)) errors.push('release: like "1.0.0".');
  if (errors.length) return { ok: false, errors, entry: null };
  return {
    ok: true,
    errors,
    entry: {
      id: raw.id, module: raw.module, file: raw.file, name: raw.name || raw.id, note: raw.note ?? "",
      release: raw.release ?? null, icon: raw.icon ?? "fa-box-open",
      path: `modules/${raw.module}/${raw.file}`,
    },
  };
}

/**
 * Offer a content pack in GM Config. Re-registering the same id replaces the earlier entry.
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function registerContentPack(raw) {
  const { ok, errors, entry } = normalizeRegistration(raw);
  if (!ok) {
    console.warn(`Night City: Style Over All | content pack "${raw?.id ?? "?"}" not registered: ${errors.join(" ")}`);
    return { ok, errors };
  }
  _packs.set(entry.id, entry);
  return { ok, errors };
}

/** Every registered pack, in registration order. */
export const registeredPacks = () => [..._packs.values()];

/** Forget every registration (tests). */
export const clearRegisteredPacks = () => _packs.clear();

/** Compare two "x.y.z" releases: negative, 0 or positive. A missing release counts as oldest. */
export function compareRelease(a, b) {
  const parse = (v) => (SEMVER_RE.test(v ?? "") ? v.split(".").map(Number) : [-1, -1, -1]);
  const [pa, pb] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/**
 * The registered packs with what this world has: imported or not, and whether a newer release is on offer.
 * @param {object[]} imported importedPacks() ([{ id, release }])
 * @param {(moduleId: string) => string|null} [moduleTitle] the title of the module that ships each pack
 */
export function packOffers(imported = [], moduleTitle = () => null) {
  const byId = new Map(imported.map((p) => [p.id, p]));
  return registeredPacks().map((p) => {
    const mine = byId.get(p.id);
    return {
      ...p,
      from: moduleTitle(p.module),
      imported: Boolean(mine),
      importedRelease: mine?.release ?? null,
      update: Boolean(mine && p.release && compareRelease(p.release, mine.release) > 0),
    };
  });
}
