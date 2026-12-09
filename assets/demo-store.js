// Démo : range tout le stockage de l'appli sous « demo:<p>: » (contrat du portfolio).
// Usage, avant tout autre script : une balise script vers /assets/demo-store.js avec data-prefixe="major".
// On préfixe les méthodes de Storage dans la page de la démo seulement (chaque iframe a les siennes) :
// l'appli continue d'appeler localStorage.getItem('x') sans rien savoir.
(function () {
  const P = 'demo:' + document.currentScript.dataset.prefixe + ':';
  const S = Storage.prototype;
  const o = { get: S.getItem, set: S.setItem, rm: S.removeItem, key: S.key, len: Object.getOwnPropertyDescriptor(S, 'length').get };
  try { o.set.call(localStorage, P + '_t', '1'); o.rm.call(localStorage, P + '_t'); } catch (e) {
    // Stockage bloqué (navigation privée stricte) : l'appli gère déjà l'échec, on prévient seulement le visiteur.
    addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('afterbegin',
      '<div style="position:fixed;z-index:9999;top:0;left:0;right:0;padding:6px;text-align:center;background:#fff3c4;font:14px system-ui">' +
      'Navigation privée : votre progression ne sera pas gardée. · Private browsing: your progress will not be kept.</div>'));
    return;
  }
  const miennes = (st) => {
    const out = [];
    for (let i = 0; i < o.len.call(st); i++) { const k = o.key.call(st, i); if (k.startsWith(P)) out.push(k.slice(P.length)); }
    return out;
  };
  // Prénom saisi sur le site (« site:prenom »), lu avant le préfixage. Nettoyé ici : aucune démo n'a besoin de l'échapper.
  window.demoPrenom = (o.get.call(localStorage, 'site:prenom') || '').replace(/[^\p{L}\p{M} '’-]/gu, '').trim().slice(0, 30);
  S.getItem = function (k) { return o.get.call(this, P + k); };
  S.setItem = function (k, v) { return o.set.call(this, P + k, v); };
  S.removeItem = function (k) { return o.rm.call(this, P + k); };
  S.key = function (i) { return miennes(this)[i] ?? null; };
  S.clear = function () { miennes(this).forEach((k) => o.rm.call(this, P + k)); };
  Object.defineProperty(S, 'length', { configurable: true, get() { return miennes(this).length; } });
})();
