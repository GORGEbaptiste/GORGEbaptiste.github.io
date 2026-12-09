// Faux Supabase : des tables en mémoire et la même syntaxe de requêtes que supabase-js (le sous-ensemble utilisé
// par NextLevel). Sert à la fois dans Node (fabrication des données de démo) et dans le navigateur (la démo).
// ponytail: un seul utilisateur, pas de RLS ; tri et filtres en JavaScript, assez rapide pour quelques milliers de lignes.

export const DEMO_USER = '00000000-0000-4000-8000-000000000001'

// Clé primaire de chaque table (par défaut « id », numéro généré).
const CLES = {
  profile: ['user_id'], feeling: ['activity_id'], daily_metrics: ['user_id', 'date'], gear: ['id'],
  push_subscription: ['endpoint'], coach_config: ['id'], coach_token: ['hash'], pain_daily: ['report_id', 'date'],
  avatar_slot: ['user_id', 'who', 'mood'], import_key: ['user_id'], adaptation: ['user_id', 'key'], day_off: ['user_id', 'date'],
}
const cle = (t) => CLES[t] ?? ['id']

const auj = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())
const DEFAUTS = {
  profile: () => ({ trimp_factor: 1.92, srpe_k: 0.4, pred_bias: 1 }),
  activity: () => ({ detail_status: 'pending', detail_attempts: 0 }),
  feeling: () => ({ pain_level: 0 }),
  gear: () => ({ retired: false, primary_gear: false }),
  pain_report: () => ({ moments: [], swelling: false, status: 'open' }),
  restriction: () => ({ start_date: auj(), created_by: 'valentin' }),
  rehab_program: () => ({ start_date: auj(), active: true }),
  rehab_exercise: () => ({ position: 0 }),
  route: () => ({ is_race: false }),
  job: () => ({ not_before: new Date().toISOString(), status: 'pending', attempts: 0 }),
  planned_session: () => ({ status: 'planned' }),
  plan_proposal: () => ({ author: 'theo', payload: {}, status: 'pending' }),
}
// Jointures « table(*) » utilisées par l'appli : colonne de la table fille qui pointe vers la mère.
const LIENS = { rehab_exercise: 'program_id' }

const egal = (a, b) => a === b || (a != null && b != null && String(a) === String(b))
const compare = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)
const copie = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)))

export class Moteur {
  constructor(etat = {}, { auChangement = () => {}, declencheurs = {} } = {}) {
    this.tables = etat.tables ?? {}
    this.suivant = etat.suivant ?? {}
    this.auChangement = auChangement
    this.declencheurs = declencheurs // { activity: (ligne, moteur) => void } : comme les triggers Postgres
  }
  etat() { return { tables: this.tables, suivant: this.suivant } }
  table(t) { return (this.tables[t] ??= []) }
  from(t) { return new Requete(this, t) }
  nouvelId(t) {
    const max = Math.max(0, ...this.table(t).map((r) => (typeof r.id === 'number' ? r.id : 0)))
    this.suivant[t] = Math.max(this.suivant[t] ?? 1, max + 1)
    return this.suivant[t]++
  }
  completer(t, ligne) {
    const r = { ...(DEFAUTS[t]?.() ?? {}), ...copie(ligne) }
    if (!('created_at' in r)) r.created_at = new Date().toISOString()
    if (t !== 'coach_config' && !('user_id' in r)) r.user_id = DEMO_USER
    if (cle(t)[0] === 'id' && r.id == null && !['gear', 'coach_config'].includes(t)) r.id = this.nouvelId(t)
    return r
  }
}

class Requete {
  constructor(m, t) {
    Object.assign(this, { m, t, filtres: [], tris: [], max: null, debut: 0, colonnes: null, action: 'select', options: {}, unique: null, retour: false })
  }
  // --- lecture et options -------------------------------------------------------------------------------------------
  select(cols = '*', opts = {}) {
    if (this.action === 'select') { this.colonnes = cols; this.options = opts } else { this.retour = true; this.colonnes = cols }
    return this
  }
  eq(c, v) { return this.filtre((r) => egal(r[c], v)) }
  neq(c, v) { return this.filtre((r) => !egal(r[c], v)) }
  gt(c, v) { return this.filtre((r) => r[c] != null && compare(r[c], v) > 0) }
  gte(c, v) { return this.filtre((r) => r[c] != null && compare(r[c], v) >= 0) }
  lt(c, v) { return this.filtre((r) => r[c] != null && compare(r[c], v) < 0) }
  lte(c, v) { return this.filtre((r) => r[c] != null && compare(r[c], v) <= 0) }
  in(c, vs) { return this.filtre((r) => vs.some((v) => egal(r[c], v))) }
  is(c, v) { return this.filtre((r) => (v === null ? r[c] == null : r[c] === v)) }
  match(o) { for (const [c, v] of Object.entries(o)) this.eq(c, v); return this }
  not(c, op, v) {
    const f = op === 'is' ? (r) => (v === null || v === 'null' ? r[c] == null : r[c] === v)
      : op === 'eq' ? (r) => egal(r[c], v)
      : op === 'in' ? (r) => String(v).replace(/[()]/g, '').split(',').some((x) => egal(r[c], x))
      : null
    if (!f) throw new Error(`not(${op}) non géré par la démo`)
    return this.filtre((r) => !f(r))
  }
  filter(c, op, v) { return op === 'is' ? this.is(c, v === 'null' ? null : v) : this[op](c, v) }
  // or('end_date.is.null,end_date.gte.2026-12-09') : seulement des conditions simples séparées par des virgules.
  or(expr) {
    const conds = expr.split(',').map((s) => {
      const [c, op, ...rest] = s.split('.')
      const v = rest.join('.')
      const q = new Requete(this.m, this.t)
      op === 'is' ? q.is(c, v === 'null' ? null : v === 'true' ? true : v === 'false' ? false : v) : q[op](c, v)
      return q.filtres[0]
    })
    return this.filtre((r) => conds.some((f) => f(r)))
  }
  filtre(f) { this.filtres.push(f); return this }
  // Comme Postgres : nulls en dernier en ordre croissant, en premier en ordre décroissant.
  order(c, { ascending = true, nullsFirst } = {}) { this.tris.push({ c, sens: ascending ? 1 : -1, nullsFirst: nullsFirst ?? !ascending }); return this }
  limit(n) { this.max = n; return this }
  range(a, b) { this.debut = a; this.max = b - a + 1; return this }
  single() { this.unique = 'single'; return this }
  maybeSingle() { this.unique = 'maybe'; return this }
  // --- écriture -----------------------------------------------------------------------------------------------------
  insert(lignes) { this.action = 'insert'; this.lignes = [].concat(lignes); return this }
  upsert(lignes, { onConflict } = {}) {
    this.action = 'upsert'; this.lignes = [].concat(lignes)
    this.conflit = onConflict ? onConflict.split(',').map((s) => s.trim()) : cle(this.t)
    return this
  }
  update(patch) { this.action = 'update'; this.patch = patch; return this }
  delete() { this.action = 'delete'; return this }
  // --- exécution ----------------------------------------------------------------------------------------------------
  then(ok, ko) { return Promise.resolve().then(() => this.executer()).then(ok, ko) }
  executer() {
    try { return this.resultat(this.lancer()) } catch (e) { return { data: null, error: { message: e.message }, count: null } }
  }
  garde(r) { return this.filtres.every((f) => f(r)) }
  lancer() {
    const m = this.m, tab = m.table(this.t)
    if (this.action === 'select') return tab.filter((r) => this.garde(r))
    if (this.action === 'delete') {
      const parties = tab.filter((r) => this.garde(r))
      m.tables[this.t] = tab.filter((r) => !parties.includes(r))
      m.auChangement(this.t)
      return parties
    }
    if (this.action === 'update') {
      const cibles = tab.filter((r) => this.garde(r))
      for (const r of cibles) Object.assign(r, copie(this.patch))
      if (cibles.length) m.auChangement(this.t)
      return cibles
    }
    const faites = []
    for (const l of this.lignes) {
      const conflit = this.action === 'upsert' ? this.conflit : []
      const existante = conflit.length && conflit.every((c) => l[c] != null) ? tab.find((r) => conflit.every((c) => egal(r[c], l[c]))) : null
      if (existante) { Object.assign(existante, copie(l)); faites.push(existante); continue }
      const r = m.completer(this.t, l)
      tab.push(r)
      faites.push(r)
      m.declencheurs[this.t]?.(r, m)
    }
    m.auChangement(this.t)
    return faites
  }
  resultat(lignes) {
    if (this.action !== 'select' && !this.retour) return { data: null, error: null, count: null }
    const rows = [...lignes].sort((a, b) => {
      for (const { c, sens, nullsFirst } of this.tris) {
        const x = a[c], y = b[c]
        if (x == null && y == null) continue
        if (x == null) return nullsFirst ? -1 : 1
        if (y == null) return nullsFirst ? 1 : -1
        const d = compare(x, y) * sens
        if (d) return d
      }
      return 0
    })
    const count = this.options.count ? rows.length : null
    if (this.options.head) return { data: null, error: null, count }
    const page = rows.slice(this.debut, this.max == null ? undefined : this.debut + this.max).map((r) => this.projeter(r))
    if (!this.unique) return { data: page, error: null, count }
    if (page.length > 1) return { data: null, error: { message: 'plusieurs lignes' }, count }
    if (!page.length) return this.unique === 'single' ? { data: null, error: { message: 'aucune ligne', code: 'PGRST116' }, count } : { data: null, error: null, count }
    return { data: page[0], error: null, count }
  }
  projeter(r) {
    const cols = (this.colonnes ?? '*').replace(/\s/g, '')
    const out = {}
    for (const p of cols.match(/\w+\(\*\)|[^,]+/g) ?? ['*']) {
      const j = /^(\w+)\(\*\)$/.exec(p)
      if (p === '*') Object.assign(out, copie(r))
      else if (j) out[j[1]] = this.m.table(j[1]).filter((x) => egal(x[LIENS[j[1]]], r.id)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map(copie)
      else out[p] = copie(r[p] ?? null)
    }
    return out
  }
}
