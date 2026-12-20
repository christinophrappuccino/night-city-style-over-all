/**
 * apps/components/picker.mjs — the searchable picker (design pass 2).
 *
 * Long native dropdowns failed the GM (about 110 factions, no search, hard to scroll). Every `<select>` inside a
 * module window or dialog is upgraded in place (2026-11-12: "anything with a dropdown"; `data-native` opts out;
 * `data-search="Placeholder"` sets the search text). A `<select multiple>` becomes a filterable checklist. Single ones get a cut-corner button showing the current choice,
 * and a menu with a search box and options grouped by each option's `data-group` (falls back to <optgroup> labels).
 * Options may carry `data-swatch="#hex,#hex"` (colour chips), `data-key` (a short tag shown on the button) and
 * `data-img` (a small picture beside the option and on the button, e.g. the garment icons).
 *
 * The <select> stays in the DOM (hidden) as the value store: choosing an option sets select.value and dispatches a
 * real `change` event, so every existing listener keeps working unchanged.
 *
 * Keyboard: type to filter, ↑/↓ to move, Enter to choose, Esc to close.
 *
 * While open, the menu is lifted out of the cut-corner boxes (each one is its own stacking layer, and some clip) into
 * the window's content (or the item Style tab) and placed with position:fixed by the button, flipping upwards when
 * there's no room below. It goes back inside the picker when it closes. Where a window traps position:fixed (CPR
 * 0.93's sheets use backdrop-filter), it goes to a page-level `.ncsoa` holder instead, and closes if its picker leaves
 * the page (the window closed or re-rendered).
 */

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function readOptions(select) {
  return [...select.options].map((o) => ({
    value: o.value,
    label: o.dataset.label ?? o.textContent.trim(),
    group: o.dataset.group ?? (o.parentElement?.tagName === "OPTGROUP" ? o.parentElement.label : ""),
    swatch: (o.dataset.swatch ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    key: o.dataset.key ?? "",
    img: o.dataset.img ?? "",
    disabled: o.disabled,
  }));
}

function renderList(menu, options, current, query) {
  const q = query.trim().toLowerCase();
  const hits = options.filter((o) => !o.disabled && (!q || o.label.toLowerCase().includes(q) || o.group.toLowerCase().includes(q)));
  const scroll = menu.querySelector(".scroll");
  if (!hits.length) { scroll.innerHTML = `<div class="none">Nothing matches "${escHtml(query)}".</div>`; return []; }
  let html = "";
  let lastGroup = null;
  for (const o of hits) {
    if (o.group !== lastGroup) { if (o.group) html += `<div class="grp">${escHtml(o.group)}</div>`; lastGroup = o.group; }
    const sw = o.swatch.length ? `<span class="sw">${o.swatch.map((c) => `<i style="background:${escHtml(c)}"></i>`).join("")}</span>` : "";
    const im = o.img ? `<img class="oi" src="${escHtml(o.img)}" alt="" loading="lazy">` : "";
    html += `<div class="opt${o.value === current ? " cur" : ""}${o.img ? " has-img" : ""}" data-value="${escHtml(o.value)}" role="option">${im}${escHtml(o.label)}${sw}</div>`;
  }
  scroll.innerHTML = html;
  return hits;
}

/** True when `el` or an ancestor makes position:fixed children place from that ancestor instead of the screen. */
function trapsFixed(el) {
  for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.transform !== "none" || cs.filter !== "none" || cs.backdropFilter !== "none" || cs.perspective !== "none"
      || /paint|layout|strict|content/.test(cs.contain) || /transform|filter|perspective/.test(cs.willChange)) return true;
  }
  return false;
}

/** The page-level holder for menus that can't open inside their window. It carries .ncsoa so the menu keeps its look. */
function menuPortal() {
  let p = document.getElementById("ncsoa-menu-portal");
  if (!p) {
    p = document.createElement("div");
    p.id = "ncsoa-menu-portal";
    p.className = "ncsoa ncsoa-menu-portal";
    document.body.appendChild(p);
  }
  return p;
}

/** Upgrade every `select` under `root` (jQuery or element). Safe to call on every render. */
export function enhancePickers(root) {
  const el = root?.[0] ?? root;
  if (!el?.querySelectorAll) return;
  for (const select of el.querySelectorAll("select:not([data-native])")) {
    if (select.classList.contains("soa-picked")) continue;
    if (select.multiple) { enhanceMulti(select); continue; }
    select.classList.add("soa-picked");
    const options = readOptions(select);
    const wrap = document.createElement("div");
    wrap.className = "soa-pick";
    if (select.dataset.searchWidth) wrap.style.minWidth = select.dataset.searchWidth;
    const cur = () => options.find((o) => o.value === select.value) ?? options[0];
    const placeholder = select.dataset.search && select.dataset.search !== "true" ? select.dataset.search : "Search…";
    wrap.innerHTML = `
      <button type="button" class="soa-cut" aria-haspopup="listbox"><i class="fas ${escHtml(select.dataset.icon ?? "fa-magnifying-glass")}"></i><img class="vi" alt="" hidden><span class="v"></span><span class="k"></span><i class="fas fa-chevron-down"></i></button>
      <div class="soa-menu soa-cut" role="listbox"><div class="q"><i class="fas fa-magnifying-glass"></i><input type="text" placeholder="${escHtml(placeholder)}" aria-label="${escHtml(placeholder)}" /></div><div class="scroll"></div></div>`;
    if (/100%/.test(select.style.width)) wrap.classList.add("full");
    select.after(wrap);
    const btn = wrap.querySelector("button");
    btn.disabled = select.disabled;
    if (select.title) btn.title = select.title;
    const menu = wrap.querySelector(".soa-menu");
    const input = menu.querySelector("input");
    let hits = [];
    let hl = -1;

    const paint = () => {
      const c = cur();
      wrap.querySelector(".v").textContent = c?.label ?? "";
      const vi = wrap.querySelector(".vi"); if (vi) { vi.hidden = !c?.img; if (c?.img) vi.src = c.img; }
      wrap.querySelector(".k").textContent = c?.key || c?.group || "";
    };
    const highlight = (i) => {
      const opts = [...menu.querySelectorAll(".opt")];
      opts.forEach((o) => o.classList.remove("hl"));
      hl = Math.max(0, Math.min(i, opts.length - 1));
      opts[hl]?.classList.add("hl");
      opts[hl]?.scrollIntoView({ block: "nearest" });
    };
    // Where the open menu lives: the module window's content, else the nearest .ncsoa panel (the item Style tab).
    // If anything between that host and the page traps position:fixed (CPR 0.93's sheets blur their content with
    // backdrop-filter, which does), the menu would be placed from the window's corner and clipped by it, so it goes
    // to a page-level .ncsoa holder instead.
    const host = () => {
      const wc = wrap.closest(".window-content");
      const h = wc?.closest(".ncsoa") ? wc : (wrap.closest(".ncsoa:not(.soa-cut)") ?? document.body);
      return trapsFixed(h) ? menuPortal() : h;
    };
    const place = () => {
      const r = btn.getBoundingClientRect();
      const want = parseInt(select.dataset.searchWidth, 10) || 300;
      const width = Math.max(r.width, want);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const flip = below < 240 && above > below;
      const room = Math.max(160, (flip ? above : below) - 8);
      Object.assign(menu.style, { position: "fixed", left: `${left}px`, width: `${width}px`, zIndex: "1000",
        top: flip ? "auto" : `${r.bottom + 4}px`, bottom: flip ? `${window.innerHeight - r.top + 4}px` : "auto" });
      menu.querySelector(".scroll").style.maxHeight = `${Math.min(260, room - 56)}px`;
    };
    const onScroll = (e) => { if (!menu.contains(e.target)) close(); };
    // A menu lifted to the page holder doesn't go away with its window, so watch for the picker leaving the page.
    let orphanCheck = null;
    const close = () => {
      if (!wrap.classList.contains("open")) return;
      clearInterval(orphanCheck); orphanCheck = null;
      wrap.classList.remove("open");
      menu.classList.remove("open");
      menu.removeAttribute("style");
      wrap.appendChild(menu);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
    const outside = (e) => { if (!wrap.contains(e.target) && !menu.contains(e.target)) close(); };
    const open = () => {
      wrap.classList.add("open");
      const h = host();
      h.appendChild(menu);
      if (h.id === "ncsoa-menu-portal") orphanCheck = setInterval(() => { if (!wrap.isConnected) close(); }, 250);
      menu.classList.add("open");
      place();
      input.value = "";
      hits = renderList(menu, options, select.value, "");
      hl = -1;
      // preventScroll: focusing the search box otherwise scrolls the host back to its top (seen on CPR 0.93's item
      // sheet, where the Style tab sits in a scrolling window), and that scroll closes the menu straight away.
      input.focus({ preventScroll: true });
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", close);
    };
    const choose = (value) => {
      close();
      if (value == null || value === select.value) return;
      select.value = value;
      paint();
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };

    btn.addEventListener("click", () => (wrap.classList.contains("open") ? close() : open()));
    input.addEventListener("input", () => { hits = renderList(menu, options, select.value, input.value); hl = -1; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); btn.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); highlight(hl + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); highlight(hl - 1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const opts = [...menu.querySelectorAll(".opt")];
        choose((opts[hl] ?? opts[0])?.dataset.value);
      }
    });
    menu.addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (o) choose(o.dataset.value); });
    select.addEventListener("change", paint); // a script (or a macro) setting the select shows on the button too
    paint();
  }
}


/** A several-choice list: a search box over a checklist; ticking sets the option's selected state and fires change. */
function enhanceMulti(select) {
  select.classList.add("soa-picked");
  const options = readOptions(select);
  const wrap = document.createElement("div");
  wrap.className = "soa-multi soa-cut";
  const placeholder = select.dataset.search && select.dataset.search !== "true" ? select.dataset.search : "Filter…";
  wrap.innerHTML = `<div class="q"><i class="fas fa-magnifying-glass"></i><input type="text" placeholder="${escHtml(placeholder)}" aria-label="${escHtml(placeholder)}" /><span class="n"></span></div><div class="scroll" role="listbox" aria-multiselectable="true"></div>`;
  select.after(wrap);
  const input = wrap.querySelector("input");
  const list = wrap.querySelector(".scroll");
  const count = () => { const n = [...select.options].filter((o) => o.selected).length; wrap.querySelector(".n").textContent = n ? `${n} chosen` : ""; };
  const paint = () => {
    const q = input.value.trim().toLowerCase();
    const hits = options.filter((o) => !o.disabled && (!q || o.label.toLowerCase().includes(q) || o.group.toLowerCase().includes(q)));
    list.innerHTML = hits.length ? hits.map((o) => {
      const on = [...select.options].find((x) => x.value === o.value)?.selected;
      return `<label class="opt${on ? " cur" : ""}"><input type="checkbox" data-value="${escHtml(o.value)}" ${on ? "checked" : ""} />${escHtml(o.label)}</label>`;
    }).join("") : `<div class="none">Nothing matches "${escHtml(input.value)}".</div>`;
    count();
  };
  input.addEventListener("input", paint);
  list.addEventListener("change", (e) => {
    const box = e.target.closest("input[type=checkbox]");
    if (!box) return;
    const opt = [...select.options].find((o) => o.value === box.dataset.value);
    if (opt) opt.selected = box.checked;
    box.closest(".opt")?.classList.toggle("cur", box.checked);
    count();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  paint();
}

/** Module dialogs (Dialog.prompt/confirm with the module's classes) get the same pickers. */
export function registerDialogPickers() {
  Hooks.on("renderDialog", (app, html) => {
    const el = html?.[0] ?? html;
    if (!(app?.options?.classes?.includes?.("ncsoa") || el?.closest?.(".ncsoa"))) return;
    enhancePickers(el);
    // The dialog measured itself with plain selects; the pickers are taller, so let an auto-height dialog re-measure
    // (otherwise its last row lands in a cramped scroll box).
    if (el?.querySelector?.(".soa-pick") && (app.options?.height ?? "auto") === "auto") app.setPosition?.({ height: "auto" });
  });
}
