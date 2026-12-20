/**
 * apps/components/folds.mjs — folds that survive live refreshes (R3).
 *
 * "Collapsed by default" must not mean "collapses on you": every live refresh re-renders the window, which used to
 * reset each <details> to its template default. Mark a fold with data-fold="<key>"; call bindFolds(app, html) in
 * activateListeners. The open/closed state lives on the app instance for the session.
 */

/** Restore remembered fold states, then remember changes. */
export function bindFolds(app, html) {
  const root = html?.[0] ?? html;
  if (!root?.querySelectorAll) return;
  app._folds ??= new Map(); // key → open?
  for (const el of root.querySelectorAll("details[data-fold]")) {
    const key = el.dataset.fold;
    if (app._folds.has(key)) el.open = app._folds.get(key);
    el.addEventListener("toggle", () => app._folds.set(key, el.open));
  }
}
