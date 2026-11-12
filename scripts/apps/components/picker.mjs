/**
 * apps/components/picker.mjs — the searchable picker (design pass 2).
 *
 * Long native dropdowns failed the GM (about 110 factions, no search, hard to scroll). Any
 * `<select data-search>` inside a module window is upgraded in place: a cut-corner button showing the current choice,
 * and a menu with a search box and options grouped by each option's `data-group` (falls back to <optgroup> labels).
 * Options may carry `data-swatch="#hex,#hex"` (colour chips) and `data-key` (a short tag shown on the button).
 *
 * The <select> stays in the DOM (hidden) as the value store: choosing an option sets select.value and dispatches a
 * real `change` event, so every existing listener keeps working unchanged.
 *
 * Keyboard: type to filter, ↑/↓ to move, Enter to choose, Esc to close.
 *
 * While open, the menu is lifted out of the cut-corner boxes (each one is its own stacking layer, and some clip) into
 * the window's content (or the item Style tab) and placed with position:fixed by the button, flipping upwards when
 * there's no room below. It goes back inside the picker when it closes.
 */

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function readOptions(select) {
  return [...select.options].map((o) => ({
    value: o.value,
    label: o.dataset.label ?? o.textContent.trim(),
    group: o.dataset.group ?? (o.parentElement?.tagName === "OPTGROUP" ? o.parentElement.label : ""),
    swatch: (o.dataset.swatch ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    key: o.dataset.key ?? "",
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
    html += `<div class="opt${o.value === current ? " cur" : ""}" data-value="${escHtml(o.value)}" role="option">${escHtml(o.label)}${sw}</div>`;
  }
  scroll.innerHTML = html;
  return hits;
}

/** Upgrade every `select[data-search]` under `root` (jQuery or element). Safe to call on every render. */
export function enhancePickers(root) {
  const el = root?.[0] ?? root;
  if (!el?.querySelectorAll) return;
  for (const select of el.querySelectorAll("select[data-search]")) {
    if (select.classList.contains("soa-picked")) continue;
    select.classList.add("soa-picked");
    const options = readOptions(select);
    const wrap = document.createElement("div");
    wrap.className = "soa-pick";
    if (select.dataset.searchWidth) wrap.style.minWidth = select.dataset.searchWidth;
    const cur = () => options.find((o) => o.value === select.value) ?? options[0];
    const placeholder = select.dataset.search && select.dataset.search !== "true" ? select.dataset.search : "Search…";
    wrap.innerHTML = `
      <button type="button" class="soa-cut" aria-haspopup="listbox"><i class="fas ${escHtml(select.dataset.icon ?? "fa-magnifying-glass")}"></i><span class="v"></span><span class="k"></span><i class="fas fa-chevron-down"></i></button>
      <div class="soa-menu soa-cut" role="listbox"><div class="q"><i class="fas fa-magnifying-glass"></i><input type="text" placeholder="${escHtml(placeholder)}" aria-label="${escHtml(placeholder)}" /></div><div class="scroll"></div></div>`;
    select.after(wrap);
    const btn = wrap.querySelector("button");
    const menu = wrap.querySelector(".soa-menu");
    const input = menu.querySelector("input");
    let hits = [];
    let hl = -1;

    const paint = () => {
      const c = cur();
      wrap.querySelector(".v").textContent = c?.label ?? "";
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
    const host = () => {
      const wc = wrap.closest(".window-content");
      return wc?.closest(".ncsoa") ? wc : (wrap.closest(".ncsoa:not(.soa-cut)") ?? document.body);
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
    const close = () => {
      if (!wrap.classList.contains("open")) return;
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
      host().appendChild(menu);
      menu.classList.add("open");
      place();
      input.value = "";
      hits = renderList(menu, options, select.value, "");
      hl = -1;
      input.focus();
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
    paint();
  }
}
