// Démo : range tout le stockage de l'appli sous « demo:major: » (contrat du portfolio).
// Si le navigateur bloque le stockage, la démo tourne en mémoire et un bandeau le signale.
(function () {
  const P = 'demo:major:';
  let vrai = null;
  try { vrai = window.localStorage; vrai.setItem(P + '_t', '1'); vrai.removeItem(P + '_t'); } catch (e) { vrai = null; }
  const memoire = new Map();
  const cles = () => (vrai ? Object.keys(vrai).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)) : [...memoire.keys()]);
  const store = {
    getItem: (k) => (vrai ? vrai.getItem(P + k) : memoire.has(k) ? memoire.get(k) : null),
    setItem: (k, v) => (vrai ? vrai.setItem(P + k, String(v)) : memoire.set(k, String(v))),
    removeItem: (k) => (vrai ? vrai.removeItem(P + k) : memoire.delete(k)),
    key: (i) => cles()[i] ?? null,
    get length() { return cles().length; },
    clear() { cles().forEach((k) => store.removeItem(k)); },
  };
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
  if (!vrai) addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('afterbegin',
    '<div style="position:fixed;z-index:9999;top:0;left:0;right:0;padding:6px;text-align:center;background:#fff3c4;font:14px system-ui">' +
    'Navigation privée : votre progression ne sera pas gardée. · Private browsing: your progress will not be kept.</div>'));
})();
