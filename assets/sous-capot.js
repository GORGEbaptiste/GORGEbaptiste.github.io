// Panneau « Sous le capot » : couches d'architecture, extrait de code clé, tests.
window.SousCapot = {
  rendre(el, capot, lang, t) {
    if (!capot) return;
    el.innerHTML = `<div class="capot"><h3>${t('archi')}</h3><div class="couches"></div><h3>${t('code')}</h3><pre></pre><h3>${t('tests')}</h3><p></p></div>`;
    const couches = el.querySelector('.couches');
    for (const c of capot.couches) couches.append(Object.assign(document.createElement('div'), { textContent: c[lang] }));
    el.querySelector('pre').textContent = capot.code;
    el.querySelector('p').textContent = capot.tests[lang];
  },
};
