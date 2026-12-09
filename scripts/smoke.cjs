// Test de fumée : la page se charge sans erreur, la langue change, « Réinitialiser » efface le bon préfixe,
// et la démo d'exemple dit « ready » à son parent.
// Usage : NODE_PATH=<dossier contenant jsdom> node scripts/smoke.cjs
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'), path = require('path'), assert = require('assert');

const RACINE = path.join(__dirname, '..');
const BASE = 'http://localhost/';
const fichier = (url) => {
  let p = decodeURIComponent(new URL(url).pathname);
  if (p.endsWith('/')) p += 'index.html';
  return path.join(RACINE, p);
};
const erreurs = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => erreurs.push(e.message));
vc.on('error', (e) => erreurs.push(String(e)));

function ouvrir(chemin) {
  // Les <script src> sont insérés tels quels dans la page (jsdom ne charge pas les fichiers ici).
  const html = fs.readFileSync(fichier(BASE + chemin), 'utf8').replace(/<script src="([^"]+)"><\/script>/g,
    (_, src) => `<script>${fs.readFileSync(fichier(new URL(src, BASE + chemin).href), 'utf8')}</script>`);
  return new JSDOM(html, {
    url: BASE + chemin, runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = async (u) => {
        const t = fs.readFileSync(fichier(new URL(u, w.location.href).href), 'utf8');
        return { ok: true, json: async () => JSON.parse(t), text: async () => t };
      };
      w.__stockageReel = w.localStorage;
      w.ResizeObserver = class { observe() {} };
      w.matchMedia = () => ({ matches: false });
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.scrollTo = () => {};
      Object.defineProperty(w.navigator, 'language', { value: 'fr-FR' });
    },
  });
}
const attendre = async (cond, ms = 3000) => {
  const fin = Date.now() + ms;
  while (!cond()) { if (Date.now() > fin) throw new Error('délai dépassé'); await new Promise((r) => setTimeout(r, 20)); }
};

(async () => {
  // 1. Page principale
  const { window: w } = ouvrir('');
  await attendre(() => w.Portfolio);
  const q = (s) => w.document.querySelector(s);
  assert.equal(q('[data-i18n="nav.projets"]').textContent, 'Projets');
  q('.langue').click();
  assert.equal(q('[data-i18n="nav.projets"]').textContent, 'Projects', 'la langue doit passer en anglais');
  assert.match(q('[data-i18n-html="hero.lead"]').innerHTML, /<strong>final-year internship/);
  q('.langue').click();
  assert.equal(q('[data-i18n="nav.projets"]').textContent, 'Projets', 'le français doit revenir à l’identique');

  // 2. Réinitialiser n'efface que le préfixe du projet
  w.localStorage.setItem('demo:major:a', '1');
  w.localStorage.setItem('demo:nextlevel:a', '1');
  w.localStorage.setItem('site:lang', 'fr');
  w.Portfolio.reinitialiser('major');
  assert.equal(w.localStorage.getItem('demo:major:a'), null);
  assert.equal(w.localStorage.getItem('demo:nextlevel:a'), '1');
  assert.equal(w.localStorage.getItem('site:lang'), 'fr');

  // 3. Projet sans démo : écran d'attente ; projet avec démo : iframe, agent, « Sous le capot » rempli
  const l = q('#lanyard');
  assert.ok(l.querySelector('.attente'), 'écran « Démo en préparation » attendu');
  assert.ok(l.querySelector('[data-action="tour"]').hidden);
  const s = q('#major');
  assert.ok(s.querySelector('iframe[src="demos/major/"]'), 'Major tourne dans son cadre');
  assert.ok(!s.querySelector('[data-action="agent"]').hidden, 'bouton « Voir l’agent » visible pour Major');
  s.querySelector('[data-action="capot"]').click();
  assert.ok(s.querySelector('.retourne.flip'));
  assert.match(s.querySelector('.capot pre').textContent, /BOX_DAYS/);

  // 4. Lecteur de trace
  const div = w.document.createElement('div');
  await w.Trace.jouer(div, 'data/traces/exemple.json', 'en', false);
  assert.equal(div.querySelectorAll('li.vu').length, 5);

  // 5. Étude de cas
  const { window: e } = ouvrir('etude.html?p=nextlevel');
  await attendre(() => e.document.getElementById('nom').textContent === 'NextLevel');
  assert.ok(!e.document.getElementById('bientot').hidden, 'résumé affiché tant que l’étude n’est pas écrite');

  // 6. Démo d'exemple : compteur sous son préfixe, message « ready », visite guidée
  const { window: d } = ouvrir('demos/exemple/');
  const recus = [];
  // jsdom : pas de vrai parent, on l'imite
  Object.defineProperty(d, 'parent', { value: { postMessage: (m) => recus.push(m.type) } });
  await attendre(() => d.DemoTour);
  d.document.getElementById('plus').click();
  assert.equal(d.localStorage.getItem('demo:exemple:clics'), '1');
  await d.DemoTour.demarrer({ lang: 'en', court: true });
  assert.match(d.document.querySelector('.tour-bulle').textContent, /dummy demo/);
  d.document.querySelector('.tour-bulle').click();
  d.document.querySelector('.tour-bulle').click();
  d.document.querySelector('.tour-bulle').click();
  assert.ok(!d.document.querySelector('.tour-bulle'), 'la visite se termine après 3 étapes');
  assert.ok(recus.includes('tour-end'), 'tour-end envoyé au parent');

  // 7. Démo Major : l'appli s'affiche, tout son stockage est sous « demo:major: », la visite change d'écran
  const { window: m } = ouvrir('demos/major/');
  await attendre(() => m.DemoTour && m.document.querySelector('#v-today').children.length > 0, 8000);
  const reelles = Object.keys(m.__stockageReel);
  assert.ok(reelles.length > 0, 'Major doit écrire quelque chose');
  assert.deepEqual(reelles.filter((k) => !k.startsWith('demo:major:')), [], 'clés hors du préfixe');
  assert.ok(!/Baptiste/.test(m.document.querySelector('#v-today').textContent), 'la démo salue le visiteur, pas moi');
  await m.DemoTour.demarrer({ lang: 'fr' });
  m.document.querySelector('.tour-bulle').click();
  await attendre(() => m.location.hash.startsWith('#/revise') && /espacée/.test(m.document.querySelector('.tour-bulle')?.textContent || ''));
  m.DemoTour.arreter();

  assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
  console.log('OK — page, langue, réinitialisation, sous le capot, trace, étude de cas, démo d’exemple, démo Major');
  process.exit(0);
})().catch((e) => { console.error('ÉCHEC —', e.message, erreurs); process.exit(1); });
