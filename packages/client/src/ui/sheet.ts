import { h } from "./dom.ts";

/**
 * Fenêtre par-dessus la page (jamais de boîte de dialogue du navigateur) : titre, contenu, croix.
 * Se ferme avec la croix, Échap ou un toucher à côté. Renvoie la fonction de fermeture.
 */
export function openSheet(title: string, body: (close: () => void) => (Node | null)[], opts: { wide?: boolean; onClose?: () => void } = {}): () => void {
  const before = document.activeElement as HTMLElement | null;
  const close = () => {
    if (!sheet.isConnected) return;
    sheet.remove();
    window.removeEventListener("keydown", onKey);
    before?.focus?.({ preventScroll: true });
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    // Une fenêtre ouverte par-dessus celle-ci passe avant.
    if ([...document.querySelectorAll(".sheet")].at(-1) !== sheet) return;
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    // Le clavier reste dans la fenêtre.
    const items = [...sheet.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input, summary")].filter((x) => x.offsetParent !== null);
    const first = items[0];
    const last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last?.focus());
    else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first?.focus());
  };
  const cross = h("button", { class: "icon-btn", attrs: { type: "button", "aria-label": "Fermer" }, text: "×", on: { click: close } });
  const sheet = h(
    "div",
    { class: "sheet", attrs: { role: "dialog", "aria-modal": "true", "aria-label": title }, on: { click: (e) => e.target === e.currentTarget && close() } },
    h("div", { class: `panel pop${opts.wide ? " pop--wide" : ""}` }, h("header", { class: "pop__head" }, h("h2", { text: title }), cross), h("div", { class: "pop__body" }, ...body(close))),
  );
  document.body.append(sheet);
  window.addEventListener("keydown", onKey);
  cross.focus({ preventScroll: true });
  return close;
}
