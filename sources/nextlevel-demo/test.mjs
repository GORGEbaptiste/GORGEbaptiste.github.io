// Test de la démo NextLevel dans Node : les VRAIES fonctions de l'appli (src/lib/queries.ts, coach.ts, game.ts)
// interrogent le client de la démo (client.js + graine). Vérifie que le faux Supabase répond comme le vrai.
// Usage : node test.mjs <dépôt nextlevel> <dossier de graine>
import { registerHooks } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import assert from 'node:assert/strict'

const ICI = dirname(fileURLToPath(import.meta.url))
const [NL, GRAINE] = process.argv.slice(2).map((p) => p && p.replace(/\/$/, ''))
if (!NL || !GRAINE) { console.error('usage : node test.mjs <dépôt nextlevel> <graine>'); process.exit(1) }
const CLIENT = pathToFileURL(join(ICI, 'client.js')).href
const url = (p) => pathToFileURL(p).href

registerHooks({
  resolve(spec, ctx, next) {
    const parent = ctx.parentURL ?? ''
    if (/(^|\/)db\.ts$/.test(spec) && parent.includes('/supabase/functions/')) return { url: CLIENT, shortCircuit: true }
    if (spec === './supabase' && parent.includes('/src/lib/')) return { url: CLIENT, shortCircuit: true }
    if (spec === './graine.json' && parent === CLIENT) return { url: url(join(GRAINE, 'graine.json')), shortCircuit: true, format: 'json' }
    if (spec.startsWith('../../supabase/') && parent === CLIENT) return { url: url(join(NL, spec.slice(6))), shortCircuit: true }
    if (spec.startsWith('.') && !/\.\w+$/.test(spec)) { // import sans extension (style Vite)
      const base = fileURLToPath(new URL(spec, parent))
      for (const ext of ['.ts', '.tsx', '.js']) if (existsSync(base + ext)) return { url: url(base + ext), shortCircuit: true }
    }
    return next(spec, ctx)
  },
  load(u, ctx, next) {
    if (u.endsWith('.json')) return { format: 'module', source: `export default ${readFileSync(fileURLToPath(u), 'utf8')}`, shortCircuit: true }
    return next(u, ctx)
  },
})

const lib = (p) => import(url(join(NL, 'src/lib', p)))
globalThis.demoPrenom = 'Léa' // prénom saisi sur le site par le visiteur
const { supabase } = await import(CLIENT)
const q = await lib('queries.ts')
const coach = await lib('coach.ts')
const { fetchGame } = await lib('game.ts')
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

// 1. Profil, sorties, métriques
assert.equal((await q.fetchProfile()).first_name, 'Léa')
{ const { data } = await supabase.from('message').select('body'); assert.ok(data.some((m) => /Salut Léa/.test(m.body)) && !data.some((m) => /Camille/.test(m.body)), 'les coachs écrivent au visiteur') }
const acts = await q.fetchActivities()
assert.ok(acts.length >= 30, `${acts.length} sorties`)
assert.ok(acts.every((a, i) => i === 0 || a.start_date <= acts[i - 1].start_date), 'tri décroissant')
const auj = await q.fetchToday()
assert.ok(auj && auj.readiness >= 40, `forme du jour verte ou orange attendue (${auj?.readiness})`)
assert.ok((await q.fetchDaily()).length > 60)

// 2. Une sortie à noter : la dernière
const enAttente = await q.fetchPendingFeelings()
assert.equal(enAttente.length, 1, 'une seule sortie sans ressenti')
const derniere = await q.fetchActivity(enAttente[0].id)
assert.ok(derniere.streams_path && derniere.zones_s?.length === 5 && derniere.weather)

// 3. Plan, proposition, jeu
const fin = new Date(Date.now() + 13 * 86400000).toISOString().slice(0, 10)
const plan = await coach.fetchPlan(new Date().toISOString().slice(0, 10), fin)
assert.ok(plan.length >= 8 && plan.some((s) => s.prediction), 'plan des 14 jours avec prédictions')
const game = await fetchGame()
assert.ok(game.records.length && game.streak.current >= 1, 'records et série')
assert.equal((await coach.lastMessages()).theo?.author, 'coach')

// 4. Le visiteur note la sortie : updateLoads + recomputeDaily (vrai code), puis réponse enregistrée de Théo
await q.saveFeeling({ activity_id: derniere.id, rpe: 8, legs: 2, mood: 3, pain_level: 0, pain_where: null, note: null })
assert.equal((await q.fetchPendingFeelings()).length, 0)
const recalc = (await supabase.from('activity').select('rpe_used,rpe_estimated').eq('id', derniere.id).single()).data
assert.deepEqual(recalc, { rpe_used: 8, rpe_estimated: false }, 'updateLoads a pris le ressenti du visiteur')
await attendre(5600)
const analyse = await coach.fetchAnalysis(derniere.id)
assert.match(analyse.at(-1).body, /réponse enregistrée/)

// 5. Accepter la proposition : le garde-fou revérifie et le plan est réécrit
const [prop] = await coach.fetchProposals()
assert.ok(prop, 'une proposition en attente')
await coach.decideProposal(prop.id, true)
assert.equal((await coach.fetchProposals()).length, 0)
assert.ok((await coach.fetchPlan(new Date().toISOString().slice(0, 10), fin)).some((s) => s.dplus_m === 380), 'plan de la proposition écrit')

// 6. Déplacer une séance (fonction move_session réécrite) et message libre
const futur = (await coach.fetchPlan(new Date(Date.now() + 86400000).toISOString().slice(0, 10), fin)).find((s) => s.status === 'planned')
await coach.moveSession(futur.id, fin)
assert.equal((await supabase.from('planned_session').select('date').eq('id', futur.id).single()).data.date, fin)
await coach.sendMessage('theo', 'Je veux faire +40 % de volume')
await attendre(5600)
assert.match((await coach.fetchMessages('theo')).at(-1).body, /garde-fou/)

console.log('OK — NextLevel démo : profil, sorties, forme, ressenti → charge + Théo, proposition → garde-fou, déplacement, messages')
process.exit(0)
