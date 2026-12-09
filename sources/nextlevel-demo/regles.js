// Les fonctions et triggers Postgres de NextLevel, réécrits ligne à ligne en JavaScript pour la démo
// (sources : supabase/migrations/20261103120000_move_session.sql et 20261104150000_adaptation.sql).
import { DEMO_USER } from './moteur.js'

export const parisAuj = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())

export function regles(m) {
  const sessions = () => m.table('planned_session')
  const app_alert = ({ p_key, p_body }) => {
    if (m.table('adaptation').some((a) => a.key === p_key)) return false
    m.from('adaptation').insert({ key: p_key }).executer()
    m.from('message').insert({ thread: 'theo', author: 'app', body: p_body }).executer()
    return true
  }
  return {
    move_session({ p_id, p_date }) {
      const today = parisAuj()
      const s = sessions().find((x) => x.id === p_id)
      if (!s) throw new Error('séance introuvable')
      if (s.status !== 'planned' || s.date < today || p_date < today) throw new Error('séance passée ou déjà faite')
      if (s.date === p_date) return null
      for (const o of sessions()) if (o.date === p_date && o.status === 'planned' && o.id !== p_id) o.date = s.date
      s.date = p_date
      m.auChangement('planned_session')
      return null
    },
    set_session_status({ p_id, p_status, p_feeling = null }) {
      if (!['done', 'skipped', 'planned'].includes(p_status)) throw new Error('statut invalide')
      const s = sessions().find((x) => x.id === p_id && x.activity_id == null && ['renfo', 'mobilite'].includes(x.kind) && x.date <= parisAuj())
      if (s) { s.status = p_status; s.feeling = p_status === 'done' ? p_feeling : null; m.auChangement('planned_session') }
      return null
    },
    request_adaptation({ p_key, p_body }) {
      if (!/^(meteo|off)-/.test(p_key) || p_body.length > 600) throw new Error('demande invalide')
      return app_alert({ p_key, p_body })
    },
    app_alert,
  }
}

// Trigger on_activity : une sortie arrivée récemment crée une fiche d'analyse pour Théo, et coche la séance du jour.
export function surActivite(r, m) {
  if (Date.parse(r.start_date) > Date.now() - 3 * 86400000) {
    m.from('job').insert({ user_id: DEMO_USER, kind: 'analyse_activity', ref_id: r.id, not_before: new Date(Date.now() + 3 * 3600000).toISOString() }).executer()
  }
  const s = m.table('planned_session')
    .filter((x) => x.date === r.local_date && ['planned', 'skipped'].includes(x.status) && x.intensity !== 'repos' && !['renfo', 'mobilite'].includes(x.kind))
    .sort((a, b) => (a.status === b.status ? a.id - b.id : a.status < b.status ? -1 : 1))[0]
  if (s) { s.status = 'done'; s.activity_id = r.id }
}
