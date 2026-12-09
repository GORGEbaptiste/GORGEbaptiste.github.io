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
vc.on('jsdomError', (e) => { if (!/navigation to another Document/.test(e.message)) erreurs.push(e.message); }); // jsdom ne sait pas recharger une iframe
vc.on('error', (e) => erreurs.push(String(e)));

function ouvrir(chemin, { prenom } = {}) {
  // Les <script src> sont insérés tels quels dans la page (jsdom ne charge pas les fichiers ici).
  const html = fs.readFileSync(fichier(BASE + chemin), 'utf8').replace(/<script src="([^"]+)"([^>]*)><\/script>/g,
    (_, src, attrs) => `<script${attrs}>${fs.readFileSync(fichier(new URL(src, BASE + chemin).href), 'utf8')}</script>`);
  return new JSDOM(html, {
    url: BASE + chemin, runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = async (u) => {
        const t = fs.readFileSync(fichier(new URL(u, w.location.href).href), 'utf8');
        return { ok: true, json: async () => JSON.parse(t), text: async () => t };
      };
      // Les vraies clés, lues avec les méthodes d'origine (les démos préfixent celles de Storage.prototype).
      const cle = w.Storage.prototype.key, long = Object.getOwnPropertyDescriptor(w.Storage.prototype, 'length').get, ls = w.localStorage;
      if (prenom) ls.setItem('site:prenom', prenom);
      w.__clesReelles = () => Array.from({ length: long.call(ls) }, (_, i) => cle.call(ls, i));
      w.ResizeObserver = class { observe() {} };
      w.matchMedia = () => ({ matches: false });
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.scrollTo = () => {};
      // jsdom n'a pas encore showModal/close des boîtes de dialogue
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      w.HTMLDialogElement.prototype.close = function () { if (this.open) { this.open = false; this.dispatchEvent(new w.Event('close')); } };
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

  // 1 bis. Le prénom saisi est gardé hors des préfixes des démos
  q('#prenom').value = 'Léa'; q('#prenom').dispatchEvent(new w.Event('change'));
  assert.equal(w.localStorage.getItem('site:prenom'), 'Léa');

  // 2. Réinitialiser n'efface que le préfixe du projet
  w.localStorage.setItem('demo:major:a', '1');
  w.localStorage.setItem('demo:nextlevel:a', '1');
  w.localStorage.setItem('site:lang', 'fr');
  w.Portfolio.reinitialiser('major');
  assert.equal(w.localStorage.getItem('demo:major:a'), null);
  assert.equal(w.localStorage.getItem('demo:nextlevel:a'), '1');
  assert.equal(w.localStorage.getItem('site:lang'), 'fr');

  // 3. Chaque projet a sa démo ; Major : iframe, agent, « Sous le capot » rempli
  for (const p of ['nextlevel', 'major', 'lanyard', 'certifs']) assert.ok(q('#' + p + ' iframe[src="demos/' + p + '/"]'), 'démo ' + p);
  assert.ok(q('#certifs [data-action="agent"]').hidden, 'pas de trace d’agent pour Certifs');
  const s = q('#major');
  assert.ok(s.querySelector('iframe[src="demos/major/"]'), 'Major tourne dans son cadre');
  assert.ok(!s.querySelector('[data-action="agent"]').hidden, 'bouton « Voir l’agent » visible pour Major');
  s.querySelector('[data-action="capot"]').click();
  const pan = q('dialog.panneau');
  assert.ok(pan.open, 'le panneau s’ouvre');
  assert.match(pan.querySelector('.capot pre').textContent, /BOX_DAYS/);
  assert.equal(pan.querySelector('h2').textContent, 'Sous le capot');
  s.querySelector('[data-action="agent"]').click();
  await attendre(() => pan.querySelectorAll('.agent li').length > 0);
  assert.equal(pan.querySelector('h2').textContent, 'Voir l’agent'.replace('’', "'"));
  pan.querySelector('.fermer').click();
  assert.ok(!pan.open, 'le panneau se ferme');

  // 4. Lecteur de trace
  const div = w.document.createElement('div');
  await w.Trace.jouer(div, 'data/traces/exemple.json', 'en', false);
  assert.equal(div.querySelectorAll('li.vu').length, 5);

  // 5. Étude de cas
  const { window: e } = ouvrir('etude.html?p=nextlevel');
  await attendre(() => e.document.getElementById('nom').textContent === 'NextLevel');
  assert.ok(e.document.getElementById('bientot').hidden, 'étude écrite : pas de message « en cours »');
  assert.match(e.document.body.textContent, /garde-fou codé/, 'section « choix » remplie');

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
  const { window: m } = ouvrir('demos/major/', { prenom: '<b>Léa</b>' });
  await attendre(() => m.DemoTour && m.document.querySelector('#v-today').children.length > 0, 8000);
  const reelles = m.__clesReelles();
  assert.ok(reelles.length > 0, 'Major doit écrire quelque chose');
  assert.deepEqual(reelles.filter((k) => !k.startsWith('demo:major:') && k !== 'site:prenom'), [], 'clés hors du préfixe (Major)');
  assert.ok(!/Baptiste/.test(m.document.querySelector('#v-today').textContent), 'la démo salue le visiteur, pas moi');
  assert.equal(m.document.querySelector('.t-greet em').textContent, 'bLéab', 'prénom du visiteur, balises retirées');
  await m.DemoTour.demarrer({ lang: 'fr' });
  m.document.querySelector('.tour-bulle').click();
  await attendre(() => m.location.hash.startsWith('#/revise') && /espacée/.test(m.document.querySelector('.tour-bulle')?.textContent || ''));
  m.DemoTour.arreter();

  // 8. Démo Lanyard : les événements publics s'affichent, le stockage reste sous « demo:lanyard: »
  const { window: ly } = ouvrir('demos/lanyard/');
  await attendre(() => !/Chargement/.test(ly.document.getElementById('main').textContent), 5000);
  assert.ok(ly.document.getElementById('main').textContent.length > 200, 'événements affichés');
  ly.localStorage.setItem('ev-fav', '[]');
  assert.deepEqual(ly.__clesReelles().filter((k) => !k.startsWith('demo:lanyard:')), [], 'clés hors du préfixe (Lanyard)');

  // 9. Démo Parcours Certifs : cocher fait avancer l'anneau, la progression reste sous « demo:certifs: »
  const { window: pc } = ouvrir('demos/certifs/');
  await attendre(() => pc.document.getElementById('n')?.textContent === '3');
  assert.match(pc.document.getElementById('nom').textContent, /HubSpot – AEO/, 'prochaine = première non cochée');
  pc.document.querySelector('[data-id="hs-aeo"]').click();
  assert.equal(pc.document.getElementById('n').textContent, '4');
  assert.match(pc.document.getElementById('nom').textContent, /PMI – Generative/);
  assert.deepEqual(JSON.parse(pc.__clesReelles().includes('demo:certifs:progress') && pc.localStorage.getItem('progress')), ['an-fluency', 'g-genai', 'hs-aeo', 'oa-found']);
  assert.deepEqual(pc.__clesReelles().filter((k) => !k.startsWith('demo:certifs:')), [], 'clés hors du préfixe (Certifs)');
  pc.document.querySelector('[data-niveau="5"]').click();
  assert.equal(pc.document.querySelectorAll('#liste .ligne').length, 3, 'niveau 5 : 3 certifications');

  assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
  console.log('OK — page, langue, réinitialisation, sous le capot, trace, étude de cas, démo d’exemple, démos Major, Lanyard et Certifs');
  process.exit(0);
})().catch((e) => { console.error('ÉCHEC —', e.message, erreurs); console.error(e.actual ?? ''); process.exit(1); });
