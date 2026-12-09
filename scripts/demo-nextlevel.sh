#!/bin/sh
# Fabrique demos/nextlevel/ : le dépôt public nextlevel, avec un faux Supabase dans le navigateur.
# Usage : sh scripts/demo-nextlevel.sh <node_modules de NextLevel> [dossier de graine déjà fabriqué]
#   Sans graine, on la fabrique (≈ 10 min : altitudes IGN, OpenStreetMap et météo pour chaque sortie).
# Le code de l'appli n'est pas modifié, sauf ce qui suit (dans une copie temporaire) :
#   - src/lib/supabase.ts et supabase/functions/_shared/db.ts pointent vers sources/nextlevel-demo/client.js ;
#   - BrowserRouter devient HashRouter (GitHub Pages ne sait pas servir /demos/nextlevel/plan) ;
#   - les chemins /massif.webp et /3d/ prennent le préfixe /demos/nextlevel/ ; pas de service worker (PWA).
set -eu
SITE=$(cd "$(dirname "$0")/.." && pwd)
NL="$SITE/../nextlevel"
MODULES=${1:?"donne le dossier node_modules de NextLevel"}
GRAINE=${2:-}
SORTIE="$SITE/demos/nextlevel"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

if [ -z "$GRAINE" ]; then GRAINE="$TMP/graine"; node "$SITE/sources/nextlevel-demo/graine.mjs" "$NL" "$GRAINE"; fi

APP="$TMP/app"
mkdir -p "$APP"
(cd "$NL" && tar --exclude=node_modules --exclude=.git --exclude=dist -cf - .) | (cd "$APP" && tar -xf -)
ln -s "$MODULES" "$APP/node_modules"
mkdir -p "$APP/src/demo"
cp "$SITE"/sources/nextlevel-demo/moteur.js "$SITE"/sources/nextlevel-demo/client-base.js \
   "$SITE"/sources/nextlevel-demo/regles.js "$SITE"/sources/nextlevel-demo/client.js "$GRAINE/graine.json" "$APP/src/demo/"
echo "export { supabase } from '../demo/client.js'" > "$APP/src/lib/supabase.ts"
echo "export { admin } from '../../../src/demo/client.js'" > "$APP/supabase/functions/_shared/db.ts"

remplacer() { # remplacer <fichier> <avant> <après> : échoue si <avant> est absent
  grep -qF "$2" "$1" || { echo "ÉCHEC — « $2 » absent de $1 : le dépôt nextlevel a changé" >&2; exit 1; }
  python3 -c 'import sys; p,a,b=sys.argv[1:]; s=open(p).read(); open(p,"w").write(s.replace(a,b))' "$1" "$2" "$3"
}
remplacer "$APP/src/App.tsx" "BrowserRouter" "HashRouter"
remplacer "$APP/src/components/Massif.tsx" '"/massif.webp' '"/demos/nextlevel/massif.webp'
remplacer "$APP/src/lib/stage.ts" "'/3d/" "'/demos/nextlevel/3d/"

cat > "$APP/vite.demo.config.mjs" <<'EOF'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Pas de service worker dans la démo : virtual:pwa-register devient une fonction vide.
const pwa = { name: 'demo-sans-pwa', resolveId: (id) => (id === 'virtual:pwa-register' ? '\0pwa' : null), load: (id) => (id === '\0pwa' ? 'export function registerSW() {}' : null) }
export default defineConfig({ base: '/demos/nextlevel/', plugins: [react(), pwa], build: { outDir: 'dist-demo', emptyOutDir: true } })
EOF
(cd "$APP" && ./node_modules/.bin/vite build --config vite.demo.config.mjs --logLevel warn)

rm -rf "$SORTIE"
cp -R "$APP/dist-demo" "$SORTIE"
mkdir -p "$SORTIE/demo"
cp -R "$GRAINE/streams" "$SORTIE/demo/streams"
cp "$SITE/sources/nextlevel-demo/tour.json" "$SORTIE/tour.json"
touch "$SORTIE/.compilee" # ses repères data-tour n'existent qu'à l'exécution (posés par client.js)
remplacer "$SORTIE/index.html" "<head>" '<head><script src="/assets/demo-store.js" data-prefixe="nextlevel"></script>'
remplacer "$SORTIE/index.html" "</body>" '<script src="/assets/tour.js"></script></body>'
echo "OK — demos/nextlevel/ ($(du -sh "$SORTIE" | cut -f1))"
