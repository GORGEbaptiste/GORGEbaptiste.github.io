// Client Supabase de la démo NextLevel (remplace src/lib/supabase.ts dans la copie compilée).
// Les données de « Camille » (graine.json, fabriquée par graine.mjs) vivent dans le navigateur du visiteur, sous
// « demo:nextlevel: ». Les calculs (charge, forme, garde-fou, import GPX) sont ceux du vrai code serveur, chargés
// à la demande. Les réponses des coachs sont des réponses enregistrées : aucune IA n'est appelée.
import { Moteur, DEMO_USER } from './moteur.js'
import { fauxClient } from './client-base.js'
import { regles, surActivite, parisAuj } from './regles.js'
import graine from './graine.json'

const CLE = 'db' // demo-store.js le range sous « demo:nextlevel:db »
const BASE = import.meta.env?.BASE_URL ?? '/' // Vite la remplit ; absente dans Node (test.mjs)

// --- Les dates de la graine glissent jusqu'à aujourd'hui (la dernière sortie date toujours d'hier) -------------------
const jours = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
const plusJours = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
function decaler(v, n) {
  if (!n) return v
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return plusJours(v, n)
    if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/.test(v)) return new Date(Date.parse(v) + n * 86400000).toISOString()
    return v
  }
  if (Array.isArray(v)) return v.map((x) => decaler(x, n))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decaler(x, n)]))
  return v
}

let stockage = null
try { localStorage.setItem(CLE + ':t', '1'); localStorage.removeItem(CLE + ':t'); stockage = localStorage } catch (e) { /* navigation privée stricte */ }

// Remplace le prénom partout dans les données (profil, messages). L'état sauvegardé garde le prénom utilisé.
const PRENOM = globalThis.demoPrenom || 'Camille'
const renommer = (v, ancien) => (ancien === PRENOM ? v : JSON.parse(JSON.stringify(v).replaceAll(ancien, PRENOM)))

function charger() {
  const auj = parisAuj()
  try {
    const s = JSON.parse(stockage?.getItem(CLE) ?? 'null')
    if (s?.version === graine.genere_le) return { ...renommer(decaler(s.etat, jours(s.base, auj)), s.prenom ?? 'Camille'), base: auj }
  } catch (e) { /* données abîmées : on repart de la graine */ }
  return { tables: renommer(decaler(graine.tables, jours(graine.genere_le, auj)), 'Camille'), suivant: graine.suivant, base: auj }
}
const depart = charger()
let minuteur = null
const sauver = () => {
  clearTimeout(minuteur)
  minuteur = setTimeout(() => {
    try { stockage?.setItem(CLE, JSON.stringify({ version: graine.genere_le, base: depart.base, prenom: PRENOM, etat: moteur.etat() })) } catch (e) { /* plein : tant pis */ }
  }, 300)
}

const moteur = new Moteur(depart, { auChangement: sauver, declencheurs: { activity: surActivite, feeling: (r) => repondre('analyse', r), message: (r) => r.author === 'user' && repondre(r.thread, r) } })
const fichiers = {
  streams: new Map(), avatars: new Map(), documents: new Map(), 'pain-media': new Map(),
  charger: async (seau, chemin) => {
    if (seau !== 'streams') throw new Error('fichier introuvable')
    const r = await fetch(`${BASE}demo/streams/${chemin}`)
    if (!r.ok) throw new Error('trace introuvable')
    return r.blob()
  },
}

// --- Le vrai code serveur, chargé seulement quand on en a besoin ---------------------------------------------------------
const serveur = () => Promise.all([
  import('../../supabase/functions/_shared/ingest.ts'),
  import('../../supabase/functions/_shared/recompute.ts'),
  import('../../supabase/functions/_shared/core/guard.ts'),
  import('../../supabase/functions/coach/context.ts'),
  import('../../supabase/functions/_shared/plan.ts'),
]).then(([ingest, recompute, guard, context, plan]) => ({ ...ingest, ...recompute, ...guard, ...context, ...plan }))

const ajouter = (t, ligne) => moteur.from(t).insert(ligne).select('*').single().executer().data

const functions = {
  async 'metrics-recompute'({ activityId } = {}) {
    const s = await serveur()
    if (activityId) await s.updateLoads(DEMO_USER, activityId)
    await s.recomputeDaily(DEMO_USER)
    return { ok: true }
  },
  // Accepter une proposition : le garde-fou revérifie le plan, exactement comme la fonction plan-decide.
  async 'plan-decide'({ id, accept }) {
    const s = await serveur()
    const p = moteur.table('plan_proposal').find((x) => x.id === id && x.status === 'pending')
    if (!p) throw new Error('not found')
    if (accept && p.payload?.plan) {
      const plan = p.payload.plan
      const refus = s.validatePlan(await s.mergedPlan(DEMO_USER, plan.from, plan.to, plan.sessions), await s.guardContext(DEMO_USER))
      if (refus.length) {
        ajouter('message', { thread: 'theo', author: 'app', body: `🛑 Garde-fou : plan refusé.\n${refus.join('\n')}` })
        throw Object.assign(new Error('garde-fou'), { contexte: refus })
      }
      await s.writePlan(DEMO_USER, plan)
    }
    if (accept && Array.isArray(p.payload?.blocks)) await s.writeBlocks(DEMO_USER, p.payload.blocks)
    Object.assign(p, { status: accept ? 'accepted' : 'refused', decided_at: new Date().toISOString() })
    ajouter('message', { thread: p.author === 'valentin' ? 'valentin' : 'theo', author: 'user', body: `${accept ? '✅ J’accepte' : '❌ Je refuse'} ta proposition « ${p.title} ».` })
    return { ok: true }
  },
  // Importer un GPX : le vrai pipeline (altitudes IGN, météo, charge), mais la sortie reste dans ce navigateur.
  async 'import-activity'(body) {
    const s = await serveur()
    const meta = JSON.parse(String(body.get('meta') ?? '{}'))
    const file = body.get('file')
    const id = await s.ingestActivity(DEMO_USER, meta, file instanceof File ? await file.text() : null)
    await s.recomputeDaily(DEMO_USER)
    return { id }
  },
  async 'coach-setup'() {
    return { connected: true, last_fired_at: new Date().toISOString(), pending_jobs: moteur.table('job').filter((j) => j.status === 'running').length, issues: [] }
  },
}

export const supabase = fauxClient(moteur, { rpc: regles(moteur), functions, fichiers })
export { supabase as admin }

// --- Réponses enregistrées des coachs -------------------------------------------------------------------------------
const SIGNE = '\n\n— réponse enregistrée de la démo'
const allure = (s) => (s ? `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}/km` : '—')
function reponse(quoi, r) {
  if (quoi === 'analyse') {
    const a = moteur.table('activity').find((x) => x.id === r.activity_id)
    if (!a) return null
    const km = (a.distance_m / 1000).toFixed(1).replace('.', ',')
    const corps = r.pain_level >= 3
      ? `Merci pour le ressenti. Douleur à ${r.pain_level}/10 : je passe la main à Valentin, il t'écrit.\nEn attendant, pas de descente rapide demain.`
      : r.rpe >= 7
        ? `${km} km, et tu l'as senti passer (${r.rpe}/10).\n\n✅ Bien : allure à plat corrigée de la pente à ${allure(a.gap_s_per_km)}.\n🔧 À surveiller : la fatigue des prochains jours. Demain, ce sera facile, promis.`
        : `${km} km et ${Math.round(a.gain_m ?? 0)} m de D+ : autrement dit, une formalité.\n\n✅ Bien : ${r.rpe}/10 de ressenti, pile ce qu'on voulait.\n💡 Conseil : continue de marcher dans les montées raides, ça coûte moins cher qu'on ne croit.`
    return { thread: 'theo', body: corps + SIGNE, mood: r.rpe >= 7 ? 'serieux' : 'fier', activity_id: a.id }
  }
  const txt = r.body.toLowerCase()
  if (quoi === 'valentin') return { thread: 'valentin', mood: 'calme', body: `Bien noté. Où exactement, depuis quand, et est-ce que ça fait mal au repos ou la nuit ?\nEn attendant, on évite les descentes rapides.${SIGNE}` }
  if (/proposition/.test(txt)) return { thread: 'theo', mood: 'fier', body: `Noté. Le plan est à jour, et le garde-fou l'a revérifié avant de l'écrire.${SIGNE}` }
  if (/mal|douleur|genou|cheville|tendon/.test(txt)) return { thread: 'theo', mood: 'serieux', body: `Une douleur, c'est le rayon de Valentin. Je lui passe la main, écris-lui dans sa conversation.\nD'ici là, rien de dur.${SIGNE}` }
  if (/volume|plus|%|davantage|tous les jours/.test(txt)) return { thread: 'theo', mood: 'serieux', body: `J'adore l'enthousiasme. La réponse est non. 😇\nLe garde-fou bloque tout plan à plus de +10 % par semaine, et le repos fait partie du plan.${SIGNE}` }
  return { thread: 'theo', mood: null, body: `Bien reçu. Dans la vraie appli, je te réponds en quelques minutes avec tes chiffres du jour.\nIci, c'est une démo : essaie de me parler de volume, ou d'une douleur.${SIGNE}` }
}
// Comme la vraie appli : une fiche « Théo écrit… », puis la réponse quelques secondes plus tard.
function repondre(quoi, r) {
  const rep = reponse(quoi, r)
  if (!rep) return
  setTimeout(() => {
    const job = ajouter('job', { kind: quoi === 'analyse' ? 'analyse_activity' : `reply_${rep.thread}`, status: 'running', not_before: new Date().toISOString() })
    setTimeout(() => {
      job.status = 'done'
      moteur.auChangement('job')
      ajouter('message', { author: 'coach', activity_id: null, media: null, ...rep })
      if (quoi === 'analyse' && r.pain_level >= 3) ajouter('message', { thread: 'valentin', author: 'coach', mood: 'calme', body: `Théo m'a prévenu : douleur à ${r.pain_level}/10${r.pain_where ? ` (${r.pain_where})` : ''}. Depuis quand, et est-ce que ça fait mal au repos ?${SIGNE}` })
    }, 4500)
  }, 600)
}

// --- Visite guidée du portfolio : repères posés sur l'interface une fois affichée ---------------------------------------
const REPERES = { seance: '.hero-title', forme: '.gauge-card', onglets: '.tabbar', page: 'main' }
if (typeof document !== 'undefined') {
  const poser = () => { for (const [nom, sel] of Object.entries(REPERES)) document.querySelector(sel)?.setAttribute('data-tour', nom) }
  new MutationObserver(poser).observe(document.documentElement, { childList: true, subtree: true })
  if (!stockage) addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('afterbegin',
    '<div style="position:fixed;z-index:9999;top:0;left:0;right:0;padding:6px;text-align:center;background:#fff3c4;font:13px system-ui">Navigation privée : votre progression ne sera pas gardée.</div>'))
}
