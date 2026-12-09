// Un objet qui ressemble au client supabase-js, branché sur le Moteur. Partagé par Node (graine) et le navigateur.
import { DEMO_USER } from './moteur.js'

const ok = (data) => ({ data, error: null })
const ko = (message) => ({ data: null, error: { message } })

export function fauxClient(moteur, { rpc = {}, functions = {}, fichiers = {} } = {}) {
  // Temps réel : les écouteurs « postgres_changes » sont prévenus à chaque écriture dans leur table.
  const ecouteurs = new Set()
  const prevenir = moteur.auChangement
  moteur.auChangement = (t) => { prevenir(t); for (const e of ecouteurs) if (e.table === t) setTimeout(e.cb, 0) }

  const user = { id: DEMO_USER, email: 'demo@nextlevel.example', user_metadata: {} }
  const session = { user, access_token: 'demo', refresh_token: 'demo', expires_at: 4102444800 }

  return {
    from: (t) => moteur.from(t),
    rpc: async (nom, args = {}) => {
      if (!rpc[nom]) return ko(`fonction ${nom} absente de la démo`)
      try { return ok(await rpc[nom](args)) } catch (e) { return ko(e.message) }
    },
    functions: {
      invoke: async (nom, { body } = {}) => {
        if (!functions[nom]) return ko(`fonction ${nom} absente de la démo`)
        try { return ok(await functions[nom](body)) } catch (e) { return { data: null, error: { message: e.message, context: e.contexte } } }
      },
    },
    storage: {
      from: (seau) => ({
        upload: async (chemin, contenu) => { (fichiers[seau] ??= new Map()).set(chemin, contenu); return ok({ path: chemin }) },
        download: async (chemin) => {
          const local = fichiers[seau]?.get(chemin)
          if (local != null) return ok(local instanceof Blob ? local : new Blob([local]))
          if (!fichiers.charger) return ko('fichier introuvable')
          try { return ok(await fichiers.charger(seau, chemin)) } catch (e) { return ko(e.message) }
        },
        remove: async (chemins) => { chemins.forEach((c) => fichiers[seau]?.delete(c)); return ok([]) },
        createSignedUrl: async (chemin) => {
          const f = fichiers[seau]?.get(chemin)
          return f instanceof Blob ? ok({ signedUrl: URL.createObjectURL(f) }) : ko('fichier introuvable')
        },
        createSignedUrls: async (chemins) => ok(chemins.flatMap((c) => {
          const f = fichiers[seau]?.get(c)
          return f instanceof Blob ? [{ path: c, signedUrl: URL.createObjectURL(f) }] : []
        })),
        getPublicUrl: (chemin) => ({ data: { publicUrl: '' + chemin } }),
      }),
    },
    channel: () => {
      const mien = []
      const canal = {
        on: (_type, { table }, cb) => { mien.push({ table, cb }); return canal },
        subscribe: () => { mien.forEach((e) => ecouteurs.add(e)); return canal },
        unsubscribe: () => mien.forEach((e) => ecouteurs.delete(e)),
      }
      return canal
    },
    removeChannel: async (canal) => { canal.unsubscribe(); return 'ok' },
    auth: {
      getSession: async () => ok({ session }),
      getUser: async () => ok({ user }),
      onAuthStateChange: (cb) => { setTimeout(() => cb('INITIAL_SESSION', session), 0); return { data: { subscription: { unsubscribe() {} } } } },
      signInWithPassword: async () => ok({ session, user }),
      signOut: async () => ({ error: null }), // compte de démo : on reste connecté
    },
  }
}
