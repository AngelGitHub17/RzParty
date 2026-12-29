import { AVATAR_EXTRAS, AVATAR_HATS, SUCCES, succesDone, type Avatar, type ProfileStats, type Succes } from "@rzparty/shared";
import { h } from "./dom.ts";
import { avatarSvg } from "./avatar.ts";

/** Nom de la récompense (« Toque de chef »), ou null. */
export function rewardName(s: Succes): string | null {
  if (!s.reward) return null;
  return (s.reward.slot === "hat" ? (AVATAR_HATS as Record<string, string>) : (AVATAR_EXTRAS as Record<string, string>))[s.reward.value] ?? null;
}

/** Tous les succès du profil : ce qui est fait, ce qui reste, et la récompense portée par son personnage. */
export function succesBlock(stats: ProfileStats, avatar: Avatar): HTMLElement {
  const done = SUCCES.filter((s) => succesDone(s, stats)).length;
  return h(
    "section",
    { class: "succes" },
    h("h2", { text: `Succès : ${done} sur ${SUCCES.length}` }),
    h(
      "ul",
      { class: "succes__list" },
      ...SUCCES.map((s) => {
        const ok = succesDone(s, stats);
        const value = Math.min(s.target, s.value(stats));
        const reward = rewardName(s);
        return h(
          "li",
          { class: `succes__item${ok ? " is-done" : ""}` },
          h("span", { class: "succes__icon", attrs: { "aria-hidden": "true" }, text: s.icon }),
          h(
            "span",
            { class: "succes__text" },
            h("strong", { text: s.name }),
            h("small", { text: ok ? "Réussi !" : `${s.goal} (${value}/${s.target})` }),
            ok ? null : h("span", { class: "succes__bar", attrs: { "aria-hidden": "true" } }, h("i", { style: { width: `${(value / s.target) * 100}%` } })),
          ),
          reward
            ? h("span", { class: "succes__reward", attrs: { title: `Récompense : ${reward}` } }, avatarSvg({ ...avatar, [s.reward!.slot]: s.reward!.value } as Avatar, { size: 46 }), h("small", { text: ok ? reward : `🔒 ${reward}` }))
            : null,
        );
      }),
    ),
  );
}

/** Annonce de succès : une carte par succès, l'une après l'autre. Au-delà de trois, on résume. */
export function announceSucces(who: { name: string; avatar: Avatar }, ids: string[], mine: boolean): void {
  const list = SUCCES.filter((s) => ids.includes(s.id));
  // Les succès avec récompense d'abord.
  list.sort((a, b) => Number(Boolean(b.reward)) - Number(Boolean(a.reward)));
  const shown = list.slice(0, mine ? 3 : 1);
  let host = document.querySelector<HTMLElement>(".succes-toasts");
  if (!host) document.body.append((host = h("div", { class: "succes-toasts", attrs: { "aria-live": "polite" } })));
  shown.forEach((s, i) => {
    const reward = rewardName(s);
    const more = i === shown.length - 1 ? list.length - shown.length : 0;
    const card = h(
      "div",
      { class: "succes-toast" },
      avatarSvg((s.reward ? { ...who.avatar, [s.reward.slot]: s.reward.value } : who.avatar) as Avatar, { size: 58 }),
      h(
        "span",
        {},
        h("small", { text: mine ? "Succès réussi !" : `Succès de ${who.name}` }),
        h("strong", { text: `${s.icon} ${s.name}` }),
        reward ? h("small", { text: mine ? `Tu débloques : ${reward}` : `Débloque : ${reward}` }) : null,
        more ? h("small", { text: `et ${more} autre${more > 1 ? "s" : ""} succès` }) : null,
      ),
    );
    setTimeout(() => host!.append(card), 1800 + i * 900);
    setTimeout(() => card.remove(), 8800 + i * 900);
  });
}
