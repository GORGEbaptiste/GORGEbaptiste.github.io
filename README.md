# gorgebaptiste.github.io

Portfolio « Nuit technique » : chaque projet tourne en direct dans un cadre d'appareil, avec des données fictives enregistrées dans le navigateur du visiteur.

- `index.html`, `etude.html` : les pages ; textes FR dans le HTML, EN dans `assets/i18n.js`
- `data/projets.json` : résumé, « Sous le capot » et étude de cas de chaque projet
- `data/traces/` : traces d'agents IA enregistrées (rejouées, jamais appelées en direct)
- `demos/<projet>/` : une démo autonome par projet (contrat : clés `demo:<projet>:`, `tour.json`, `/assets/tour.js`)

Avant chaque publication :

```sh
node scripts/verifier.mjs                      # traductions, formats, liens, visites, confidentialité
NODE_PATH=<dossier avec jsdom> node scripts/smoke.cjs   # test de fumée
```
