// Visite guidée, chargée par chaque démo. Lit ./tour.json : [{cible:'[data-tour="x"]', texte:{fr,en}, aller?:'#/ecran'}].
// Messages : reçoit {type:'tour', action:'start'|'stop', lang, court} ; envoie {type:'ready'} et {type:'tour-end'}.
(function () {
  const PAS = 4000, COURT = 3;
  let etapes = null, i = 0, alle = -1, minuteur = null, lang = 'fr', max = 0, anneau = null, bulle = null;
  const dire = (msg) => window.parent !== window && window.parent.postMessage(msg, location.origin);

  const style = document.createElement('style');
  style.textContent = `
    .tour-anneau{position:fixed;z-index:2147483646;pointer-events:none;border:2px solid #3b6cff;border-radius:12px;
      box-shadow:0 0 0 9999px #07090d99,0 0 24px #3b6cff;transition:all .35s ease}
    .tour-bulle{position:fixed;z-index:2147483647;max-width:320px;padding:12px 14px;border-radius:12px;background:#0d1118;
      color:#e8ecf4;border:1px solid #3b6cff88;font:15px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px #000a;cursor:pointer}
    .tour-bulle small{display:block;margin-top:6px;font:12px ui-monospace,Menlo,monospace;color:#9fb3ff}
    @media (prefers-reduced-motion: reduce){.tour-anneau{transition:none}}`;
  document.head.append(style);

  async function demarrer(o = {}) {
    try { etapes ??= await fetch('tour.json').then((r) => r.json()); } catch (e) { return fin(); }
    arreter();
    lang = o.lang === 'en' ? 'en' : 'fr';
    max = o.court ? Math.min(COURT, etapes.length) : etapes.length;
    i = 0; alle = -1;
    anneau = Object.assign(document.createElement('div'), { className: 'tour-anneau' });
    bulle = Object.assign(document.createElement('div'), { className: 'tour-bulle', role: 'status' });
    bulle.addEventListener('click', suivant);
    document.body.append(anneau, bulle);
    montrer();
  }

  function montrer() {
    const e = etapes[i];
    if (e.aller && alle !== i) { alle = i; location.hash = e.aller; clearTimeout(minuteur); minuteur = setTimeout(montrer, 350); return; }
    const n = document.querySelector(e.cible);
    if (!n) return suivant();
    n.scrollIntoView({ block: 'center' });
    const r = n.getBoundingClientRect(), m = 6;
    Object.assign(anneau.style, { left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + 2 * m + 'px', height: r.height + 2 * m + 'px' });
    bulle.innerHTML = '';
    bulle.append(e.texte[lang], Object.assign(document.createElement('small'), { textContent: `${i + 1}/${max} · ${lang === 'fr' ? 'cliquez pour continuer' : 'click to continue'}` }));
    const bas = r.bottom + 14 + 120 < innerHeight;
    Object.assign(bulle.style, {
      left: Math.max(10, Math.min(r.left, innerWidth - 340)) + 'px',
      top: (bas ? r.bottom + 14 : Math.max(10, r.top - 14 - bulle.offsetHeight)) + 'px',
    });
    clearTimeout(minuteur);
    minuteur = setTimeout(suivant, PAS);
  }

  function suivant() { if (++i >= max) fin(); else montrer(); }
  function arreter() { clearTimeout(minuteur); anneau?.remove(); bulle?.remove(); anneau = bulle = null; }
  function fin() { arreter(); dire({ type: 'tour-end' }); }

  addEventListener('message', (m) => {
    if (m.origin !== location.origin || m.data?.type !== 'tour') return;
    m.data.action === 'start' ? demarrer(m.data) : arreter();
  });
  const pret = () => {
    dire({ type: 'ready' });
    if (new URLSearchParams(location.search).has('tour')) demarrer({ lang: (navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en' });
  };
  document.readyState === 'complete' ? pret() : addEventListener('load', pret);
  window.DemoTour = { demarrer, arreter };
})();
