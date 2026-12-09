// Lecteur de trace d'agent : déroule les étapes enregistrées une par une, chacune dépliable.
window.Trace = {
  jeton: new WeakMap(),
  async jouer(el, url, lang, anime = true) {
    const moi = {}; this.jeton.set(el, moi);
    let etapes;
    try { etapes = await fetch(url).then((r) => r.json()); } catch (e) { el.textContent = '—'; return; }
    if (this.jeton.get(el) !== moi) return;
    const ol = document.createElement('ol');
    for (const e of etapes) {
      const li = document.createElement('li');
      li.innerHTML = '<details><summary><small></small><span></span></summary><p></p></details>';
      li.querySelector('small').textContent = e.etape;
      li.querySelector('span').textContent = e.titre[lang];
      li.querySelector('p').textContent = e.detail[lang];
      ol.append(li);
    }
    el.replaceChildren(ol);
    const lis = [...ol.children];
    if (!anime) return lis.forEach((li) => li.classList.add('vu'));
    for (let i = 0; i < lis.length; i++) {
      if (this.jeton.get(el) !== moi) return;
      lis[i].classList.add('vu');
      await new Promise((r) => setTimeout(r, etapes[i].duree_ms));
    }
  },
};
