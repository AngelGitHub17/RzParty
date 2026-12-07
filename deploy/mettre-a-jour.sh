#!/usr/bin/env bash
# Met RzParty à jour depuis GitHub et redémarre le service. Commande : rzparty-maj
set -euo pipefail
APP_DIR="${RZ_APP_DIR:-$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)}"
# « git pull » va réécrire ce fichier : on s'exécute depuis une copie.
if [ -z "${RZ_MAJ_COPY:-}" ]; then
  copy="$(mktemp /tmp/rzparty-maj.XXXXXX)"
  cp "$(readlink -f "$0")" "$copy"
  RZ_MAJ_COPY="$copy" RZ_APP_DIR="$APP_DIR" exec bash "$copy" "$@"
fi
trap 'rm -f "$RZ_MAJ_COPY"' EXIT
cd "$APP_DIR"
run() { if [ "$(id -u)" = 0 ]; then runuser -u rzparty -- env HOME="$APP_DIR" npm_config_cache=/var/cache/rzparty "$@"; else "$@"; fi; }

# Les fichiers doivent appartenir au compte du jeu (un « git » lancé en root peut en laisser à root).
if [ "$(id -u)" = 0 ] && id rzparty >/dev/null 2>&1; then chown -R rzparty:rzparty "$APP_DIR"; fi

echo "==> Récupération des nouveautés…"
before="$(git rev-parse HEAD)"
# Le serveur ne doit pas avoir de fichiers suivis modifiés (data/ et rzparty.config.json ne sont pas
# suivis). S'il y en a, on les met de côté avec « git stash » (« git stash list » pour les retrouver)
# au lieu de bloquer la mise à jour. Une simple différence de fins de ligne ne se met pas de côté :
# on passe donc directement à la nouvelle version (avance rapide uniquement, jamais d'historique perdu).
if ! run git diff --quiet || ! run git diff --cached --quiet; then
  echo "    Modifications locales mises de côté (git stash) :"
  run git status --short --untracked-files=no | sed 's/^/      /'
  run git stash push --quiet -m "rzparty-maj $(date '+%Y-%m-%d %H:%M')" || true
fi
run git fetch --quiet --tags origin
if ! run git merge-base --is-ancestor HEAD '@{u}'; then
  echo "    Le dépôt local contient des commits absents de GitHub : mise à jour annulée." >&2
  echo "    (git log @{u}..HEAD pour les voir)" >&2
  exit 1
fi
run git reset --quiet --hard '@{u}'
after="$(git rev-parse HEAD)"
if [ "$before" = "$after" ] && [ "${1:-}" != "--force" ]; then
  [ "$(id -u)" = 0 ] && bash deploy/units.sh
  echo "    Déjà à jour ($(git log -1 --format='%h %s'))."
  exit 0
fi
git log --format='    %h %s' "${before}..${after}" | head -20

if ! git diff --quiet "$before" "$after" -- package-lock.json; then
  echo "==> Dépendances…"
  run npm ci --no-audit --no-fund
fi
echo "==> Compilation du client…"
run npm run build
echo "==> Redémarrage…"
if [ "$(id -u)" = 0 ]; then bash deploy/units.sh; fi
systemctl restart rzparty
echo "    RzParty est à jour ($(git log -1 --format='%h %s'))."
