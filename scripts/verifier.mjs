// Contrôles avant publication. Usage : node scripts/verifier.mjs  (code 1 si une erreur)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const erreurs = [];
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');
const existe = (f) => existsSync(join(RACINE, f));
const json = (f) => { try { return JSON.parse(lire(f)); } catch (e) { erreurs.push(`${f} : JSON illisible (${e.message})`); return null; } };

function fichiers(dir = RACINE) {
  return readdirSync(dir).flatMap((n) => {
    if (n.startsWith('.') || n === 'node_modules') return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? fichiers(p) : [p];
  });
}
const tous = fichiers();
const pages = tous.filter((f) => f.endsWith('.html'));

// 1. Chaque clé data-i18n existe en anglais.
const i18n = existe('assets/i18n.js') ? lire('assets/i18n.js') : (erreurs.push('assets/i18n.js manquant'), '');
for (const page of pages.filter((p) => !p.includes('/demos/'))) {
  for (const [, cle] of readFileSync(page, 'utf8').matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) {
    if (!i18n.includes(`'${cle}':`)) erreurs.push(`${relative(RACINE, page)} : clé « ${cle} » absente de la traduction anglaise`);
  }
}

// 2. Format de data/projets.json et des traces.
const fr_en = (v) => v && typeof v.fr === 'string' && typeof v.en === 'string';
const projets = existe('data/projets.json') ? json('data/projets.json') : (erreurs.push('data/projets.json manquant'), null);
for (const [p, d] of Object.entries(projets || {})) {
  if (typeof d.demo !== 'boolean') erreurs.push(`projets.${p}.demo doit être vrai ou faux`);
  if (!fr_en(d.resume)) erreurs.push(`projets.${p}.resume doit avoir fr et en`);
  if (d.demo && !existe(`demos/${p}/index.html`)) erreurs.push(`projets.${p} : demos/${p}/index.html manquant`);
  if (d.trace && !existe(`data/traces/${p}.json`)) erreurs.push(`projets.${p} : data/traces/${p}.json manquant`);
  if (d.capot && !(Array.isArray(d.capot.couches) && fr_en(d.capot.tests) && typeof d.capot.code === 'string'))
    erreurs.push(`projets.${p}.capot : couches[], code et tests{fr,en} attendus`);
}
for (const f of existe('data/traces') ? readdirSync(join(RACINE, 'data/traces')).filter((f) => f.endsWith('.json')) : []) {
  const t = json('data/traces/' + f);
  if (!Array.isArray(t) || !t.length || !t.every((e) => e.etape && fr_en(e.titre) && fr_en(e.detail) && Number.isFinite(e.duree_ms)))
    erreurs.push(`data/traces/${f} : liste de {etape, titre{fr,en}, detail{fr,en}, duree_ms} attendue`);
}

// 3. Liens internes et iframes.
for (const page of pages) {
  for (const [, url] of readFileSync(page, 'utf8').matchAll(/(?:href|src)="([^"#?]*)[^"]*"/g)) {
    if (!url || /^(https?:|mailto:|data:|\/\/|javascript:)/.test(url) || /['+$]/.test(url)) continue; // ignore les liens assemblés en JS
    const cible = url.startsWith('/') ? join(RACINE, url) : join(dirname(page), url);
    const ok = existsSync(cible) && (statSync(cible).isFile() || existsSync(join(cible, 'index.html')));
    if (!ok) erreurs.push(`${relative(RACINE, page)} : lien cassé « ${url} »`);
  }
}

// 4. Visites guidées : format, et sélecteurs présents dans la démo (sauf démo compilée).
for (const p of existe('demos') ? readdirSync(join(RACINE, 'demos')) : []) {
  const f = `demos/${p}/tour.json`;
  if (!existe(f)) continue;
  const t = json(f);
  if (!Array.isArray(t) || !t.length) { erreurs.push(`${f} : liste d'étapes attendue`); continue; }
  const html = existe(`demos/${p}/index.html`) ? lire(`demos/${p}/index.html`) : '';
  const compilee = existe(`demos/${p}/.compilee`);
  for (const e of t) {
    const m = /^\[data-tour="([\w-]+)"\]$/.exec(e.cible || '');
    if (!m || !fr_en(e.texte)) erreurs.push(`${f} : étape « ${e.cible} » invalide (cible [data-tour="x"] + texte{fr,en})`);
    else if (!compilee && !html.includes(`data-tour="${m[1]}"`)) erreurs.push(`${f} : data-tour="${m[1]}" introuvable dans index.html`);
  }
}

// 5. Confidentialité.
const INTERDITS = [
  [/(?:\+33\s?|(?<![\w.])0)[67](?:[ .-]?\d{2}){4}(?!\d)/, 'numéro de téléphone portable'], // pas « .0773993808 » (constante de Three.js)
  [/[\w.+-]+@gmail\.com/i, 'adresse Gmail'],
  [/\b[a-z]{20}\.supabase\.co\b/, 'adresse de projet Supabase réelle'],
  [/eyJhbGciOi[\w-]{10,}/, 'jeton (JWT)'],
  [/\/Users\/bastaus/, 'chemin de mon Mac'],
  [/\b(?:Moodle|MyEMN|e-?campus EMN|UpWard)\b|Dissertation Handbook/i, "outil ou document interne de l'école"],
];
for (const f of tous) {
  const rel = relative(RACINE, f);
  if (['.pdf', '.xlsx', '.xls', '.docx', '.pptx'].includes(extname(f))) erreurs.push(`${rel} : document de cours interdit en ligne`);
  if (!/\.(html|js|mjs|cjs|json|css|md|txt|svg|webmanifest)$/.test(f) || rel === 'scripts/verifier.mjs') continue;
  const txt = readFileSync(f, 'utf8');
  for (const [re, nom] of INTERDITS) if (re.test(txt)) erreurs.push(`${rel} : ${nom} trouvé`);
  if (rel.startsWith('demos/') && /EM Normandie|Baptiste/i.test(txt)) erreurs.push(`${rel} : une démo ne doit nommer ni l'école ni moi`);
}

if (erreurs.length) { console.error(`ÉCHEC — ${erreurs.length} problème(s) :\n- ` + erreurs.join('\n- ')); process.exit(1); }
console.log(`OK — ${pages.length} page(s), ${tous.length} fichier(s) contrôlés`);
