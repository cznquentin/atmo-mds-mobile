// Mesure les temps de réponse réels du serveur du projet (API HTTPS et broker MQTT), depuis ce PC.
// Usage : node --env-file-if-exists=.env.outils outils/mesure-reseau.js   (comptes dans .env.outils, ajouter API_URL)
// 1. API : 30 appels par route, temps médian et 95 %.
// 2. Broker : temps de connexion TLS du compte app.
// 3. Broker : aller app -> broker -> objet sur piece/fenetre/commande, en QoS 0 et 1.
//    Le contenu « mesure-latence » est inconnu du firmware, qui l'ignore : la fenêtre ne bouge pas.
//    Rien n'est publié sur piece/mesures ni piece/etat, pour ne pas fausser l'historique ni l'état affiché.
import mqtt from 'mqtt'

const env = process.env
const URL_MQTT = env.MQTT_URL
const URL_API = (env.API_URL || '').replace(/\/$/, '')
const aRemplir = ['MQTT_URL', 'API_URL', 'OBJET_USERNAME', 'OBJET_PASSWORD', 'APP_USERNAME', 'APP_PASSWORD']
  .filter((nom) => !env[nom] || env[nom].includes('xxxxxxxx'))
if (aRemplir.length) {
  console.error(`À remplir dans .env.outils : ${aRemplir.join(', ')}`)
  process.exit(1)
}

const N_API = 30
const N_MQTT = 100
const ms = (debut) => Number(process.hrtime.bigint() - debut) / 1e6
const stats = (v) => {
  const t = [...v].sort((a, b) => a - b)
  const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))]
  return `médiane ${q(0.5).toFixed(1)} ms, 95 % ${q(0.95).toFixed(1)} ms, max ${t[t.length - 1].toFixed(1)} ms (${t.length} essais)`
}
const suffixe = () => Math.random().toString(16).slice(2, 8)

// ---------- 1. API ----------
console.log(`\n1. API ${URL_API}`)
const routes = ['/api/sante', '/api/mesures/derniere', '/api/mesures?pas=600', '/api/mesures']
for (const route of routes) {
  const valeurs = []
  let statut = 0
  let octets = 0
  for (let i = 0; i < N_API; i++) {
    const debut = process.hrtime.bigint()
    const reponse = await fetch(URL_API + route)
    const texte = await reponse.text()
    valeurs.push(ms(debut))
    statut = reponse.status
    octets = Buffer.byteLength(texte)
  }
  console.log(`  ${route} : HTTP ${statut}, ${(octets / 1024).toFixed(1)} Kio, ${stats(valeurs)}`)
}

// ---------- 2. Connexion ----------
console.log(`\n2. Connexion au broker ${URL_MQTT}`)
const connexions = []
for (let i = 0; i < 5; i++) {
  const debut = process.hrtime.bigint()
  const client = await mqtt.connectAsync(URL_MQTT, { username: env.APP_USERNAME, password: env.APP_PASSWORD, clientId: `app-mesure-${suffixe()}`, reconnectPeriod: 0 })
  connexions.push(ms(debut))
  await client.endAsync()
}
console.log(`  connexion TLS + MQTT du compte app : ${stats(connexions)}`)

// ---------- 3. Aller app -> objet ----------
console.log('\n3. Commande app -> broker -> objet (piece/fenetre/commande)')
const app = await mqtt.connectAsync(URL_MQTT, { username: env.APP_USERNAME, password: env.APP_PASSWORD, clientId: `app-mesure-${suffixe()}`, reconnectPeriod: 0 })
const objet = await mqtt.connectAsync(URL_MQTT, { username: env.OBJET_USERNAME, password: env.OBJET_PASSWORD, clientId: `objet-mesure-${suffixe()}`, reconnectPeriod: 0 })
const TOPIC = 'piece/fenetre/commande'
for (const qos of [0, 1]) {
  await objet.subscribeAsync(TOPIC, { qos })
  const valeurs = []
  for (let i = 0; i < N_MQTT; i++) {
    const recu = new Promise((fin, echec) => {
      const delai = setTimeout(() => echec(new Error('message non reçu en 5 s')), 5000)
      objet.once('message', () => { clearTimeout(delai); fin() })
    })
    const debut = process.hrtime.bigint()
    app.publish(TOPIC, 'mesure-latence', { qos })
    await recu
    valeurs.push(ms(debut))
  }
  await objet.unsubscribeAsync(TOPIC)
  console.log(`  QoS ${qos} : ${stats(valeurs)}`)
}
await app.endAsync()
await objet.endAsync()