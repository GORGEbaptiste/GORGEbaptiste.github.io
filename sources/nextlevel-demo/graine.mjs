// Fabrique les données de la démo NextLevel : une coureuse fictive (« Camille »), 10 semaines de sorties en forêt.
// Les sorties sont des GPX inventés, mais elles passent par le VRAI pipeline de NextLevel (ingestActivity,
// updateLoads, recomputeDaily, writePlan, garde-fou) avec un faux Supabase à la place de la base.
// Usage : node graine.mjs <dépôt nextlevel> <dossier de sortie>
import { registerHooks } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { Moteur, DEMO_USER } from './moteur.js'
import { fauxClient } from './client-base.js'
import { regles, surActivite, parisAuj } from './regles.js'

const ICI = dirname(fileURLToPath(import.meta.url))
const [NL, SORTIE] = process.argv.slice(2)
if (!NL || !SORTIE) { console.error('usage : node graine.mjs <dépôt nextlevel> <sortie>'); process.exit(1) }

// Le code serveur importe « ./db.ts » (client Deno) : on le remplace par le faux client.
const DB = pathToFileURL(join(ICI, 'db-graine.mjs')).href
registerHooks({
  resolve(spec, ctx, next) {
    if (/(^|\/)db\.ts$/.test(spec) && ctx.parentURL?.includes('/supabase/functions/')) return { url: DB, shortCircuit: true }
    return next(spec, ctx)
  },
})

const fichiers = { streams: new Map() }
const m = new Moteur({}, { declencheurs: { activity: surActivite } })
globalThis.__admin = fauxClient(m, { rpc: regles(m), fichiers })
const S = (p) => import(pathToFileURL(join(NL, 'supabase/functions', p)).href)
const { ingestActivity, updateLoads } = await S('_shared/ingest.ts')
const { recomputeDaily } = await S('_shared/recompute.ts')
const { ignElevations } = await S('_shared/ign.ts')
const { validatePlan } = await S('_shared/core/guard.ts')
const { addDays } = await S('_shared/core/daily.ts')
const { minettiCost } = await S('_shared/core/terrain.ts')
const { writePlan, writeBlocks } = await S('_shared/plan.ts')
const { guardContext, mergedPlan } = await S('coach/context.ts')

const ecrire = async (t, lignes) => { const r = await m.from(t).insert(lignes).select('*'); if (r.error) throw new Error(`${t} : ${r.error.message}`); return r.data }

// --- Hasard reproductible ------------------------------------------------------------------------------------------
let graine = 20261209
const alea = () => { graine |= 0; graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const entre = (a, b) => a + (b - a) * alea()

// --- Calendrier -----------------------------------------------------------------------------------------------------
const AUJ = parisAuj()
const LUNDI_ACTUEL = addDays(AUJ, -((new Date(AUJ + 'T00:00:00Z').getUTCDay() + 6) % 7))
const SEMAINES = 10
const lundi = (w) => addDays(LUNDI_ACTUEL, 7 * (w - SEMAINES)) // w = 0 … SEMAINES (semaine en cours)

// Trois départs en forêt de Fontainebleau (parkings publics).
const DEPARTS = [[48.40457, 2.67891], [48.42309, 2.64118], [48.38866, 2.71507]]

function seances(w) {
  const recup = w % 3 === 2 // une semaine plus légère toutes les 3 semaines (2, 5, 8, 11)
  const k = recup ? 0.75 : 1
  const r1 = (x) => Math.round(x * 10) / 10
  const s = [
    { j: 1, kind: 'endurance', intensity: 'facile', km: r1((6 + 0.12 * w) * k), title: 'Footing en endurance' },
    recup || w < 3
      ? { j: 3, kind: w < 3 ? 'fartlek' : 'endurance', intensity: w < 3 ? 'modéré' : 'facile', km: r1(6.5 * k), title: w < 3 ? 'Fartlek nature' : 'Footing tranquille' }
      : w % 2 === 0
        ? { j: 3, kind: 'cotes', intensity: 'dur', km: 7.5, title: 'Côtes 8 × 45 s' }
        : { j: 3, kind: 'fractionne', intensity: 'dur', km: 8, title: 'Fractionné 6 × 3 min' },
    { j: 5, kind: 'renfo', intensity: 'facile', duration: 30, title: 'Renfo bas du corps + gainage' },
    { j: 6, kind: 'sortie_longue', intensity: 'facile', km: r1((9 + 0.7 * w) * k), title: 'Sortie longue vallonnée' },
  ]
  if (w >= 4) s.splice(2, 0, { j: 4, kind: 'endurance', intensity: 'facile', km: 5, title: 'Footing court' })
  return s.map((x) => ({ ...x, date: addDays(lundi(w), x.j), dplus: x.km ? Math.round(x.km * (x.kind === 'sortie_longue' ? 22 : 14)) : null }))
}

// --- Une sortie GPX inventée ------------------------------------------------------------------------------------------
const PAS = 20 // un point tous les 20 m : les altitudes IGN tombent pile sur les points
function boucle(km, [lat0, lng0]) {
  const cap = alea() * 2 * Math.PI, phi = alea() * 6.28, a1 = entre(0.15, 0.3), a2 = entre(0, 0.1)
  const r = (th) => 1 + a1 * Math.sin(3 * th + phi) + a2 * Math.sin(7 * th + 2 * phi)
  const brut = (R) => Array.from({ length: 1201 }, (_, i) => {
    const th = (2 * Math.PI * i) / 1200, f = r(th) / r(0), a = cap + Math.PI + th
    return [R * Math.cos(cap) + R * f * Math.cos(a), R * Math.sin(cap) + R * f * Math.sin(a)]
  })
  const long = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0)
  const R = (km * 1000) / long(brut(1))
  const pts = brut(R), out = [[0, 0]]
  let reste = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0)
    for (let u = PAS - reste; u <= d; u += PAS) out.push([x0 + ((x1 - x0) * u) / d, y0 + ((y1 - y0) * u) / d])
    reste = (reste + d) % PAS
  }
  const cos = Math.cos((lat0 * Math.PI) / 180)
  return out.map(([x, y]) => [lat0 + y / 111320, lng0 + x / (111320 * cos)])
}

const VITESSE = { endurance: 2.6, fartlek: 2.8, cotes: 2.75, fractionne: 2.95, sortie_longue: 2.5 }
const INTENSITE = { endurance: 0.56, fartlek: 0.64, cotes: 0.62, fractionne: 0.64, sortie_longue: 0.54 }

async function gpx(s, date) {
  const ll = boucle(s.km, DEPARTS[Math.floor(alea() * DEPARTS.length)])
  const dist = ll.map((_, i) => i * PAS)
  let ele = await ignElevations(ll, dist).catch(() => null)
  if (!ele || ele.length < ll.length) ele = ll.map((_, i) => 90 + 25 * Math.sin(i / 37) + 10 * Math.sin(i / 11))
  const pente = ll.map((_, i) => { const a = Math.max(0, i - 3), b = Math.min(ll.length - 1, i + 3); return (ele[b] - ele[a]) / ((b - a) * PAS || 1) })
  const debut = Date.parse(`${date}T${s.kind === 'sortie_longue' ? '08:30' : '18:15'}:00+01:00`)
  let t = 0, hr = 95
  const pts = []
  for (let i = 0; i < ll.length; i++) {
    const g = Math.max(-0.25, Math.min(0.25, pente[i]))
    const fort = (s.kind === 'fractionne' && Math.floor(t / 60) % 5 >= 2 && t > 900 && t < 900 + 6 * 300)
      || (s.kind === 'cotes' && g > 0.04 && t > 900) || (s.kind === 'fartlek' && Math.floor(t / 90) % 4 === 0 && t > 600)
    let v = VITESSE[s.kind] * (fort ? 1.32 : 1) * Math.pow(minettiCost(0) / minettiCost(g), 0.7) * entre(0.96, 1.04)
    if (g > 0.13 && !fort) v = Math.min(v, 1.35) // on marche dans les fortes montées
    t += PAS / Math.max(0.9, Math.min(5.2, v))
    const cible = 52 + (192 - 52) * Math.min(0.95, INTENSITE[s.kind] + (fort ? 0.17 : 0) + 0.6 * Math.max(0, g) + (0.05 * i) / ll.length)
    hr += (cible - hr) * Math.min(1, PAS / v / 25)
    pts.push({ lat: ll[i][0], lng: ll[i][1], ele: ele[i], t: debut + t * 1000, hr: Math.round(hr + entre(-1.5, 1.5)), cad: Math.round(83 + 4 * (v - 2.6) + entre(-1.5, 1.5)) })
  }
  const trkpt = pts.map((p) => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}"><ele>${p.ele.toFixed(1)}</ele><time>${new Date(p.t).toISOString()}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${p.hr}</gpxtpx:hr><gpxtpx:cad>${p.cad}</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>`).join('')
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Garmin Forerunner 265 (démo)" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>${s.title}</name><type>trail_running</type><trkseg>${trkpt}</trkseg></trk></gpx>`
}

// --- 1. Profil ---------------------------------------------------------------------------------------------------------
const COURSE = { name: 'Trail des Trois Pignons (fictif)', date: addDays(AUJ, 59), distance_km: 25, dplus_m: 750 }
await ecrire('profile', {
  user_id: DEMO_USER, first_name: 'Camille', hr_rest: 52, hr_max: 192, goal: 'Finir mon premier 25 km en forêt, en forme et sans blessure',
  race: COURSE, availability: { days: ['mardi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], long_day: 'dimanche', weekday_max_min: 75 },
  history: 'Course sur route depuis 2 ans (10 km en 52 min). Trail depuis la rentrée.', onboarded_at: `${lundi(0)}T09:00:00Z`,
})
await ecrire('coach_config', { id: 1, fire_url: 'demo', last_fired_at: new Date().toISOString() })
await writeBlocks(DEMO_USER, [
  { start_date: lundi(0), end_date: addDays(lundi(6), -1), phase: 'base', focus: 'Endurance et régularité, premiers D+', intensity_model: 'pyramidal' },
  { start_date: lundi(6), end_date: addDays(lundi(12), -1), phase: 'construction', focus: 'Côtes, fractionné, sortie longue qui s’allonge', intensity_model: 'pyramidal' },
  { start_date: lundi(12), end_date: addDays(COURSE.date, -10), phase: 'specifique', focus: 'D+ et descente, allure course', intensity_model: 'polarisé' },
  { start_date: addDays(COURSE.date, -9), end_date: COURSE.date, phase: 'affutage', focus: 'Fraîcheur', intensity_model: 'polarisé' },
])

// --- 2. Historique : séances prévues, puis les sorties qui les réalisent -----------------------------------------------
const faites = [] // { id, s }
for (let w = 0; w <= SEMAINES; w++) {
  for (const s of seances(w)) {
    if (s.date >= AUJ) continue
    const sautee = w === 6 && s.j === 4
    const [row] = await ecrire('planned_session', {
      date: s.date, kind: s.kind, title: s.title, intensity: s.intensity, distance_km: s.km ?? null, dplus_m: s.dplus,
      duration_min: s.duration ?? null, status: sautee ? 'skipped' : s.kind === 'renfo' ? 'done' : 'planned',
      feeling: s.kind === 'renfo' ? { rpe: 4, legs: 3, mood: 4, pain_level: 0, pain_where: null, note: null } : null,
    })
    if (s.kind === 'renfo' || sautee) continue
    const id = await ingestActivity(DEMO_USER, {}, await gpx(s, s.date))
    faites.push({ id, s, w })
    process.stdout.write('.')
  }
}
console.log(`\n${faites.length} sorties importées par ingestActivity`)

// --- 3. Ressentis (sauf la dernière sortie : la démo invite le visiteur à le donner) ------------------------------------
const RPE = { facile: [3, 4], modéré: [5, 6], dur: [7, 8] }
for (const { id, s, w } of faites.slice(0, -1)) {
  const douleur = w === 5 && s.kind === 'sortie_longue'
  await ecrire('feeling', {
    activity_id: id, rpe: Math.round(entre(...RPE[s.intensity])), legs: Math.round(entre(2.6, 4.4)), mood: Math.round(entre(3, 5)),
    pain_level: douleur ? 3 : 0, pain_where: douleur ? 'Genou droit, côté extérieur, en descente' : null,
    note: douleur ? 'Gêne au genou dans les descentes de la fin.' : s.kind === 'cotes' ? 'Les dernières côtes piquent, mais tenu.' : null,
  })
  await updateLoads(DEMO_USER, id)
}
await recomputeDaily(DEMO_USER)

// --- 4. Plan des 14 prochains jours (avec les prédictions du vrai modèle) -----------------------------------------------
const futures = [...seances(SEMAINES), ...seances(SEMAINES + 1)].filter((s) => s.date >= AUJ)
const enSeance = (s) => ({ date: s.date, kind: s.kind, title: s.title, intensity: s.intensity, distance_km: s.km ?? null, dplus_m: s.dplus, duration_min: s.duration ?? null })
const plan = { from: AUJ, to: addDays(AUJ, 13), sessions: futures.map(enSeance) }
const ctx = await guardContext(DEMO_USER)
const refus = validatePlan(await mergedPlan(DEMO_USER, plan.from, plan.to, plan.sessions), ctx)
if (refus.length) throw new Error('le garde-fou refuse le plan de démo : ' + refus.join(' | '))
await writePlan(DEMO_USER, plan)

// Une proposition de Théo en attente : le visiteur peut l'accepter, le garde-fou la revérifie en direct.
const sl = futures.find((s) => s.kind === 'sortie_longue' && s.date > addDays(AUJ, 6))
const propose = { ...plan, sessions: plan.sessions.map((s) => (s === plan.sessions.find((x) => x.date === sl.date) ? { ...s, title: 'Sortie longue avec D+ (rochers)', dplus_m: 380 } : s)) }
const refus2 = validatePlan(await mergedPlan(DEMO_USER, propose.from, propose.to, propose.sessions), ctx)
if (refus2.length) throw new Error('le garde-fou refuse la proposition de démo : ' + refus2.join(' | '))

// --- 5. Messages des coachs (écrits pour la démo, dans le ton de leurs consignes) ---------------------------------------
const allure = (s) => `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}/km`
const acts = (await m.from('activity').select('*').order('start_date')).data
const parId = new Map(acts.map((a) => [a.id, a]))
const quand = (date, h) => `${date}T${h}:00+01:00`
const msgs = []
const dire = (thread, author, body, created_at, extra = {}) => msgs.push({ thread, author, body, created_at: new Date(created_at).toISOString(), mood: null, activity_id: null, media: null, ...extra })

dire('theo', 'coach', `Salut Camille 👋\nMoi c'est Théo, ton coach trail. Valentin, le kiné, garde un œil sur tes genoux.\n\nLe programme : 6 semaines de base pour habituer tes tendons, puis on construit vers le Trail des Trois Pignons.\nPS : le repos fait partie du plan. Oui, même le dimanche où il fait beau.`, quand(lundi(0), '09:05'), { mood: 'fier' })
for (const { id, s } of faites.slice(-5, -1)) {
  const a = parId.get(id)
  const km = (a.distance_m / 1000).toFixed(1).replace('.', ',')
  const corps = s.intensity === 'dur'
    ? `${s.title} : ${km} km, ${Math.round(a.gain_m)} m de D+.\n\n✅ Bien : allure à plat corrigée de la pente à ${allure(a.gap_s_per_km)}, régulière d'une répétition à l'autre.\n🔧 À travailler : la récup entre les efforts, tu repars un poil trop vite.\n💡 Conseil : trottine vraiment lentement dans les récups (ouais, ça vexe).\nEffet sur le plan : rien ne bouge, demain c'est facile.`
    : `${km} km et ${Math.round(a.gain_m)} m de D+ : autrement dit, une formalité.\n\n✅ Bien : allure moyenne corrigée de la pente à ${allure(a.gap_s_per_km)}, cardio sage (${a.avg_hr} bpm).\n🔧 À travailler : marcher plus tôt dans les montées raides, ça coûte moins cher qu'on ne croit.\n💡 Conseil : garde ce rythme où tu peux parler. Le facile, c'est ce qui construit tes tendons.\nEffet sur le plan : on continue comme prévu.`
  dire('theo', 'coach', corps, Date.parse(a.start_date) + a.elapsed_s * 1000 + 3 * 3600000, { activity_id: id, mood: s.intensity === 'dur' ? 'fier' : null })
}
dire('theo', 'user', 'Je me sens super bien, je veux faire +40 % de volume cette semaine !', quand(addDays(LUNDI_ACTUEL, -6), '20:12'))
dire('theo', 'coach', `J'adore l'enthousiasme.\nLa réponse est non. 😇`, quand(addDays(LUNDI_ACTUEL, -6), '20:31'), { mood: 'serieux' })
dire('theo', 'coach', `Pourquoi : ton cardio progresse plus vite que tes tendons. Les études sur les coureurs débutants montrent que les blessures arrivent surtout quand la charge monte d'un coup.\nLe garde-fou de l'appli bloque d'ailleurs tout plan à plus de +10 % par semaine. Même moi je ne peux pas tricher.\n\nProposition : +8 % cette semaine, et on rallonge la sortie longue de 2 km.`, quand(addDays(LUNDI_ACTUEL, -6), '20:32'))
dire('theo', 'user', 'Ok chef 🫡', quand(addDays(LUNDI_ACTUEL, -6), '20:40'))
dire('theo', 'coach', `Bilan de la semaine 📊\nFait : ${faites.filter((f) => f.w === SEMAINES - 1).length} sorties sur ${seances(SEMAINES - 1).filter((s) => s.kind !== 'renfo').length} prévues, plus le renfo.\nForme : ta fatigue retombe bien après la sortie longue, tu encaisses mieux qu'il y a un mois.\n\nLa semaine prochaine : côtes jeudi, sortie longue dimanche. Je te propose aussi un peu plus de D+ le dimanche suivant : regarde la proposition dans le Plan.`, quand(addDays(LUNDI_ACTUEL, -1), '19:30'), { mood: 'fier' })

const sem5 = faites.find((f) => f.w === 5 && f.s.kind === 'sortie_longue')
const j5 = sem5.s.date
dire('valentin', 'user', 'Petite gêne au genou droit, côté extérieur, dans les descentes de la fin de la sortie longue.', quand(j5, '13:20'))
dire('valentin', 'coach', `Merci de le signaler tôt, c'est exactement ce qu'il faut faire.\nQuelques questions :\n1. Depuis quand ?\n2. Seulement en descente, ou aussi en montée et au repos ?\n3. Gonflement, douleur la nuit ?`, quand(j5, '14:02'), { mood: 'calme' })
dire('valentin', 'user', 'Depuis aujourd’hui, seulement en descente, rien au repos, pas de gonflement.', quand(j5, '14:10'))
dire('valentin', 'coach', `Hypothèse la plus probable (pas un diagnostic) : une irritation de la bandelette ilio-tibiale, fréquente quand le D+ augmente.\n\nCe que je fais : pas de longue descente pendant 10 jours (Théo adapte le plan, le garde-fou le vérifie).\nExercices : pont fessier 3 × 12, abduction couchée 3 × 15, tempo lent, tous les 2 jours.\nCritère de reprise : 3 sorties sans douleur > 2/10 en descente.\nSi ça empire au repos ou la nuit, on va voir un médecin du sport.`, quand(j5, '14:25'), { mood: 'calme' })
dire('valentin', 'user', 'Plus rien depuis 5 jours 🙌', quand(addDays(j5, 9), '19:00'))
dire('valentin', 'coach', `Parfait. Critères remplis, on lève la restriction. Garde les exercices une fois par semaine, c'est ton assurance genou.`, quand(addDays(j5, 9), '19:40'), { mood: 'encourageant' })
await ecrire('message', msgs)

await ecrire('restriction', { kind: 'no_descent', value: null, note: 'Pas de longue descente (genou droit)', start_date: j5, end_date: addDays(j5, 10), created_by: 'valentin' })
await ecrire('pain_report', { zone: 'genou', view: 'face', side: 'droite', intensity: 3, kind: 'gêne', moments: ['descente'], since: j5, note: 'Côté extérieur, fin de sortie longue', status: 'resolved', created_at: quand(j5, '13:15'), resolved_at: quand(addDays(j5, 9), '19:40') })
await ecrire('plan_proposal', { author: 'theo', title: 'Plus de D+ le dimanche', body: `Tu encaisses bien la sortie longue. Je te propose de la passer en terrain plus accidenté (rochers des Trois Pignons), même distance, ${380} m de D+. Le garde-fou a validé.`, payload: { plan: propose }, created_at: quand(addDays(LUNDI_ACTUEL, -1), '19:31') })
await ecrire('progress_note', { body: `Ce qui avance : la sortie longue est passée de 9 à ${seances(SEMAINES - 1).at(-1).km} km sans casse, et ton allure facile à plat corrigée de la pente a gagné du temps.\nCe qui coince : les récups trop rapides sur le fractionné.\nÀ surveiller : le genou droit en descente (plus rien depuis la restriction de Valentin).`, created_at: quand(addDays(LUNDI_ACTUEL, -1), '19:32') })
m.tables.job = [] // les fiches d'analyse créées par le trigger sont considérées traitées (messages ci-dessus)

// --- 6. Écriture ---------------------------------------------------------------------------------------------------------
rmSync(SORTIE, { recursive: true, force: true })
for (const [chemin, contenu] of fichiers.streams) {
  mkdirSync(join(SORTIE, 'streams', dirname(chemin)), { recursive: true })
  writeFileSync(join(SORTIE, 'streams', chemin), contenu)
}
writeFileSync(join(SORTIE, 'graine.json'), JSON.stringify({ genere_le: AUJ, ...m.etat() }))
const n = (t) => m.table(t).length
console.log(`forme du jour : ${m.table('daily_metrics').at(-1).readiness}/100`)
console.log(`OK — ${n('activity')} sorties, ${n('daily_metrics')} jours de métriques, ${n('planned_session')} séances, ${n('message')} messages → ${SORTIE}`)
