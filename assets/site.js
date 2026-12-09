// Page principale : cadres d'appareil, boutons, messages avec les démos, mode 60 s.
(async function () {
  if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r));
  const t = (k) => I18N.t(k);
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAILLE = { mac: [1280, 800], iphone: [390, 844] };
  const projets = await fetch('data/projets.json').then((r) => r.json()).catch(() => ({}));
  const etats = new Map(); // p -> { s, d, iframe, pret, enAttente, minuteur, finTour }
  // Panneau latéral « Sous le capot » / « Voir l'agent » : une seule boîte de dialogue native (Échap, focus, fond).
  const panneau = document.createElement('dialog');
  panneau.className = 'panneau';
  panneau.innerHTML = `<div class="panneau-corps"><header><div><small class="mono"></small><h2></h2></div>
    <button type="button" class="fermer" aria-label="${t('fermer')}">✕</button></header><div class="contenu"></div></div>`;
  document.body.append(panneau);
  panneau.addEventListener('click', (ev) => { if (ev.target === panneau || ev.target.closest('.fermer')) panneau.close(); });
  panneau.addEventListener('close', () => { panneau.pour?.b.focus(); panneau.pour = null; });
  function remplir(anime) {
    const { e, a, b } = panneau.pour, c = panneau.querySelector('.contenu');
    panneau.querySelector('small').textContent = e.d.nom || e.p;
    panneau.querySelector('h2').textContent = b.textContent;
    if (a === 'capot') SousCapot.rendre(c, e.d.capot, I18N.lang, t);
    else { c.innerHTML = '<div class="agent"></div>'; Trace.jouer(c.firstChild, `data/traces/${e.p}.json`, I18N.lang, anime); }
  }

  const echappe = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const bouton = (s, a) => s.querySelector(`[data-action="${a}"]`);

  for (const s of document.querySelectorAll('.projet')) monter(s);

  function monter(s) {
    // Sur téléphone, les démos « Mac » passent dans un cadre d'iPhone : ces applis savent s'afficher en largeur mobile.
    const p = s.dataset.p, dev = matchMedia('(max-width: 900px)').matches ? 'iphone' : s.dataset.device, d = projets[p] || {};
    const e = { s, d, p, pret: false };
    etats.set(p, e);
    const app = s.querySelector('.appareil');
    app.innerHTML = `<div class="device ${dev}"><div class="ecran"></div></div><div class="repli"></div>`;
    for (const a of ['tour', 'plein', 'reset']) bouton(s, a).hidden = !d.demo;
    bouton(s, 'agent').hidden = !d.trace;
    bouton(s, 'capot').hidden = !d.capot;
    if (d.demo) {
      const [w, h] = TAILLE[dev];
      const f = Object.assign(document.createElement('iframe'), { src: `demos/${p}/`, loading: 'lazy', width: w, height: h, title: d.nom || p });
      const ecran = app.querySelector('.ecran');
      ecran.append(f);
      new ResizeObserver(() => (f.style.transform = `scale(${ecran.clientWidth / w})`)).observe(ecran);
      f.addEventListener('load', () => {
        e.pret = false; clearTimeout(e.minuteur);
        e.minuteur = setTimeout(() => { if (!e.pret) panne(e); }, 8000);
      });
      e.iframe = f;
    }
    textes(e);
  }

  function textes(e) {
    const { s, d, p } = e, nom = echappe(d.nom || p);
    const ouvrir = `<a class="btn" href="demos/${p}/" target="_blank" rel="noopener">${t('ouvrir')}</a>`;
    const repli = s.querySelector('.repli');
    if (d.demo) repli.innerHTML = `<b>${nom}</b>${ouvrir}`;
    else {
      const code = s.querySelector('[data-action] ~ a[href^="https://github.com"]')?.href || 'https://github.com/GORGEbaptiste';
      const html = `<b>${nom}</b><span>${t('attente')}. ${t('attente2')}</span><a class="btn" href="${code}">GitHub</a>`;
      s.querySelector('.ecran').innerHTML = `<div class="attente">${html}</div>`;
      repli.innerHTML = html;
    }
    if (panneau.pour?.e === e) remplir(false); // changement de langue, panneau ouvert
  }

  function panne(e) {
    const div = document.createElement('div');
    div.className = 'attente';
    div.innerHTML = `<b>${echappe(e.d.nom || e.p)}</b><span>${t('panne')}</span><a class="btn" href="demos/${e.p}/" target="_blank" rel="noopener">${t('ouvrir')}</a>`;
    e.iframe.after(div);
  }

  const envoyer = (e, msg) => {
    if (!e.iframe) return;
    if (e.pret) e.iframe.contentWindow.postMessage(msg, location.origin);
    else { e.enAttente = msg; e.iframe.loading = 'eager'; }
  };
  const tour = (e, court = false) => envoyer(e, { type: 'tour', action: 'start', lang: I18N.lang, court });

  addEventListener('message', (m) => {
    if (m.origin !== location.origin) return;
    const e = [...etats.values()].find((x) => x.iframe && x.iframe.contentWindow === m.source);
    if (!e) return;
    if (m.data?.type === 'ready') {
      e.pret = true; clearTimeout(e.minuteur);
      if (e.enAttente) { envoyer(e, e.enAttente); e.enAttente = null; }
    }
    if (m.data?.type === 'tour-end') e.finTour?.();
  });

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'soixante') return soixante();
    const e = etats.get(b.closest('.projet')?.dataset.p);
    if (!e) return;
    if (a === 'tour') { e.s.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'center' }); tour(e); }
    if (a === 'plein') open(`demos/${e.p}/`, '_blank', 'noopener');
    if (a === 'capot' || a === 'agent') { panneau.pour = { e, a, b }; remplir(doux); if (!panneau.open) panneau.showModal(); }
    if (a === 'reset') {
      reinitialiser(e.p);
      e.iframe?.contentWindow.location.reload();
      const avant = b.innerHTML; b.textContent = t('reset_ok');
      setTimeout(() => (b.innerHTML = avant), 1600);
    }
  });

  // Prénom du visiteur : gardé sous « site:prenom », lu par les démos (demo-store.js) ; on les recharge pour l'appliquer.
  const champ = document.getElementById('prenom');
  if (champ) {
    try { champ.value = localStorage.getItem('site:prenom') || ''; } catch (err) { /* stockage bloqué */ }
    champ.addEventListener('change', () => {
      try { localStorage.setItem('site:prenom', champ.value.trim()); } catch (err) { return; }
      etats.forEach((e) => e.iframe?.contentWindow?.location.reload());
    });
  }

  function reinitialiser(p) {
    try {
      const prefixe = `demo:${p}:`;
      Object.keys(localStorage).filter((k) => k.startsWith(prefixe)).forEach((k) => localStorage.removeItem(k));
    } catch (err) { /* stockage bloqué : la démo vit en mémoire, le rechargement suffit */ }
  }

  // Mode « 60 secondes » : la page défile seule et lance une visite courte dans chaque démo.
  let arret = null;
  function soixante() {
    if (arret) return arret();
    const liste = [...etats.values()], pas = 60000 / liste.length, debut = Date.now();
    const barre = document.querySelector('.progression'), jauge = barre.firstElementChild;
    barre.hidden = false;
    let i = -1, minuteur;
    const suivant = () => {
      if (++i >= liste.length) return arret();
      const e = liste[i];
      e.s.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'center' });
      if (e.d.demo) tour(e, true);
      minuteur = setTimeout(suivant, pas);
    };
    const avance = setInterval(() => (jauge.style.width = Math.min(100, ((Date.now() - debut) / 600)) + '%'), 250);
    const evts = ['wheel', 'keydown', 'pointerdown', 'touchstart'];
    arret = () => {
      clearTimeout(minuteur); clearInterval(avance); barre.hidden = true; jauge.style.width = 0;
      evts.forEach((x) => removeEventListener(x, arret, true));
      liste.forEach((e) => e.pret && envoyer(e, { type: 'tour', action: 'stop' }));
      arret = null;
    };
    setTimeout(() => evts.forEach((x) => addEventListener(x, arret, true)), 0);
    suivant();
  }

  document.addEventListener('langue', () => etats.forEach(textes));
  window.Portfolio = { reinitialiser, etats };
})();
