import QRCode from "qrcode";
import type { RoomSnapshot } from "@rzparty/shared";
import { fetchServerInfo, lanOrigin } from "../net/connection.ts";
import { h, svg } from "./dom.ts";
import { openSheet } from "./sheet.ts";
import { toast } from "./toast.ts";

/** Copie dans le presse-papiers, y compris en http sur le réseau de la maison (sans contexte sécurisé). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = h("textarea", { class: "sr-copy" });
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/** Fenêtre « Inviter » : QR code, lien à copier ou à partager, et le code du salon. */
export function openInvite(room: RoomSnapshot): void {
  const path = room.displayMode === "commun" ? "/manette" : "/jouer";
  const qr = h("div", { class: "qr", attrs: { role: "img", "aria-label": "QR code pour rejoindre le salon" } });
  const address = h("p", { class: "invite__url" });
  let url = "";
  const share = "share" in navigator ? h("button", { class: "btn btn--go", attrs: { type: "button" }, text: "Partager le lien", on: { click: () => void navigator.share({ title: "RzParty", text: `Rejoins ma partie, code ${room.code}`, url }).catch(() => {}) } }) : null;
  openSheet("Inviter des joueurs", () => [
    h("p", { text: "Fais scanner ce QR code, ou envoie le lien." }),
    qr,
    address,
    h("p", { class: "invite__code" }, "Code du salon : ", h("strong", { text: room.code })),
    h(
      "div",
      { class: "sheet__actions" },
      h("button", { class: `btn ${share ? "btn--ghost" : "btn--go"}`, attrs: { type: "button" }, text: "Copier le lien", on: { click: () => void copy(url).then((ok) => toast(ok ? "Lien copié !" : "Copie impossible : recopie l'adresse affichée.", ok ? "info" : "error")) } }),
      share,
    ),
  ]);
  void fetchServerInfo().then(async (info) => {
    const origin = lanOrigin(info);
    url = `${origin}${path}?code=${room.code}`;
    address.textContent = `${origin.replace(/^https?:\/\//, "")}${path}`;
    try {
      qr.replaceChildren(svg(await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1E2A4AFF", light: "#FFFFFF00" } })));
    } catch {
      qr.replaceChildren(h("p", { class: "muted", text: "QR code indisponible" }));
    }
  });
}
