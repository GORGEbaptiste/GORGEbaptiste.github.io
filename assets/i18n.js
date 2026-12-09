// FR = texte écrit dans le HTML (mémorisé au chargement). EN = ce dictionnaire.
(function () {
  const EN = {
    'nav.projets': 'Projects', 'nav.methode': 'Method', 'nav.parcours': 'Background',
    'hero.tag': 'Portfolio · looking for a final-year internship',
    'hero.lead': 'MSc student in Digital Strategy &amp; Innovation. I design useful applications and ship them by steering AI agents, from specification to tests. I am looking for a <strong>final-year internship in software development / AI</strong>.',
    'hero.essai': '› Every project below runs live. Click, test, break things: it is a demo account, and your changes stay in your browser.',
    'hero.60': 'Recruiter view · 60 s', 'hero.voir': 'See the projects',
    'hero.prenom': 'Your first name, so the demos talk to you (optional, it stays in your browser):',
    'act.tour': '▶ Guided tour', 'act.capot': 'Under the hood', 'act.agent': 'See the agent', 'act.plein': 'Full screen',
    'act.reset': 'Reset', 'act.etude': 'Case study', 'act.code': 'Code',
    'nl.tag': '01 · Web app · sports coaching · AI',
    'nl.accroche': 'A trail-running coaching app with two AI coaches that review every run and adapt the training plan.',
    'nl.p1': 'AI coaches bounded by coded guardrails: at most +10% weekly volume, immediate stop on any medical signal',
    'nl.p2': 'Calculations (load, fitness, paces) are done by tested code; the AI interprets, it never computes',
    'nl.p3': 'IGN maps, 3D terrain and loops computed to match the session’s distance and elevation',
    'nl.c1': 'automated tests', 'nl.c2': 'bounded AI coaches', 'nl.c3': 'maps and terrain',
    'mj.tag': '02 · Learning platform · AI',
    'mj.accroche': 'My MSc revision platform: every course document becomes flashcards, quizzes and exam questions.',
    'mj.p1': 'Daily spaced-repetition reviews (Leitner boxes), mastery radar per topic',
    'mj.p2': 'Weekly news digest linked to the courses, written by an AI agent and checked by an automatic filter',
    'mj.p3': 'Installable on iPhone and Mac, synced, works offline',
    'mj.c1': 'screens tested', 'mj.c2': 'review boxes', 'mj.c3': 'network needed',
    'ly.tag': '03 · macOS app · AI watch',
    'ly.accroche': 'A desktop widget and macOS app showing upcoming free tech &amp; AI events in Paris.',
    'ly.p1': '“Liquid Glass” badge on the desktop, event cards with speakers and add-to-calendar',
    'ly.p2': 'Hourly sync and reminders 14, 7 and 2 days before followed events',
    'ly.p3': 'Recorded talk → on-device transcription → AI summary, in one command',
    'ly.c1': 'between syncs', 'ly.c2': 'reminders per event', 'ly.c3': 'local transcription',
    'pc.tag': '04 · macOS widget · training',
    'pc.accroche': 'A desktop widget to track an AI certification path, level by level.',
    'pc.p1': 'Compact card that unfolds in one click, certifications ticked in place',
    'pc.p2': 'Built with Apple’s command-line tools only, no Xcode',
    'pc.p3': 'Starts at login, visible on every desktop',
    'pc.c1': 'certifications', 'pc.c2': 'levels', 'pc.c3': 'lines of Swift',
    'me.tag': 'Method', 'me.titre': 'I build with AI agents, with method.',
    'me.1t': 'Specify first', 'me.1': 'A design document approved section by section before any code.',
    'me.2t': 'Separate computing from judgment', 'me.2': 'Numbers come from tested code; the AI only interprets them.',
    'me.3t': 'Test the behaviour', 'me.3': 'Unit tests, smoke tests and exam grids for AI agents.',
    'me.4t': 'Ship and use', 'me.4': 'Every project runs in production and serves me daily.',
    'cv.tag': 'Background', 'cv.emn': 'Grande École Programme (Master’s level)',
    'cv.emn2': 'MSc Digital Strategy &amp; Innovation, AI management · year in Oxford',
    'cv.jbg': 'Executive assistant, operational finance', 'cv.jbg2': 'Financial KPIs, performance dashboards, cash monitoring',
    'cv.red': 'Event organiser', 'cv.red2': 'Car events, online ticketing, website',
    'cv.sh': 'B2B sales', 'cv.sh2': 'SaaS competitive intelligence, redesign of Pro and Enterprise offers',
    'cv.lt': 'Languages', 'cv.l': 'French (native) · English, fluent (TOEIC 820)',
    'pied.note': 'Demo data is fictional · no cookies',
    'et.retour': '← Back to the portfolio', 'et.probleme': 'Problem', 'et.contraintes': 'Constraints', 'et.choix': 'Technical choices',
    'et.echecs': 'What did not work', 'et.resultats': 'Results', 'et.referais': 'What I would do again',
    'et.bientot': 'The full case study is being written. Here is the summary.',
  };
  const JS = {
    fr: { attente: 'Démo en préparation', attente2: 'Le code est déjà public.', ouvrir: 'Ouvrir la démo', panne: 'La démo ne répond pas ici.',
          tests: 'Tests', archi: 'Architecture', code: 'Code clé', reset_ok: 'Démo réinitialisée', fermer: 'Fermer' },
    en: { attente: 'Demo in progress', attente2: 'The code is already public.', ouvrir: 'Open the demo', panne: 'The demo is not responding here.',
          tests: 'Tests', archi: 'Architecture', code: 'Key code', reset_ok: 'Demo reset', fermer: 'Close' },
  };
  const fr = new Map();
  const noeuds = () => document.querySelectorAll('[data-i18n],[data-i18n-html]');
  let lang = 'fr';
  function lire() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'fr' || q === 'en') return q;
    try { const s = localStorage.getItem('site:lang'); if (s) return s; } catch (e) {}
    return (navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en';
  }
  function set(l) {
    lang = l === 'en' ? 'en' : 'fr';
    document.documentElement.lang = lang;
    noeuds().forEach((n) => {
      const html = n.hasAttribute('data-i18n-html');
      const cle = n.getAttribute(html ? 'data-i18n-html' : 'data-i18n');
      if (!fr.has(n)) fr.set(n, n.innerHTML);
      const v = lang === 'en' ? EN[cle] : fr.get(n);
      if (v != null) n.innerHTML = v;
    });
    const b = document.querySelector('.langue');
    if (b) b.innerHTML = lang === 'fr' ? 'FR · <b>EN</b>' : '<b>FR</b> · EN';
    try { localStorage.setItem('site:lang', lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent('langue', { detail: lang }));
  }
  window.I18N = { EN, t: (k) => JS[lang][k], get lang() { return lang; }, set };
  document.addEventListener('DOMContentLoaded', () => {
    set(lire());
    document.querySelector('.langue')?.addEventListener('click', () => set(lang === 'fr' ? 'en' : 'fr'));
  });
})();
