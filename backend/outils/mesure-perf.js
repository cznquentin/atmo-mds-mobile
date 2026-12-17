// Mesures de performance et de volume, en local (aucun accès réseau extérieur).
// Usage : node --disable-warning=ExperimentalWarning outils/mesure-perf.js
// 1. Latence objet -> app et app -> objet sur un broker MQTT local (QoS 0 et QoS 1).
// 2. Taille des messages du contrat et volume de données par jour.
// 3. Back-end : insertion de 30 jours de mesures et temps de réponse de l'API.
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import mqtt from 'mqtt'
import mqttPacket from 'mqtt-packet'
import { demarrerBroker, MOT_DE_PASSE } from '../test/broker-local.js'
import { ouvrirStockage } from '../src/stockage.js'
import { creerApi } from '../src/api.js'

const N = 500
const stats = (v) => {
  const t = [...v].sort((a, b) => a - b)
  const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))]
  return { mediane: q(0.5).toFixed(2), p95: q(0.95).toFixed(2), max: t[t.length - 1].toFixed(2), n: t.length }
}
const ms = (debut) => Number(process.hrtime.bigint() - debut) / 1e6

// ---------- 1. Latence ----------
async function latence(emetteur, recepteur, topic, contenu, qos) {
  const valeurs = []
  await recepteur.subscribeAsync(topic, { qos })
  for (let i = 0; i < N; i++) {
    const recu = new Promise((fin) => recepteur.once('message', fin))
    const debut = process.hrtime.bigint()
    emetteur.publish(topic, contenu(i), { qos })
    await recu
    valeurs.push(ms(debut))
  }
  await recepteur.unsubscribeAsync(topic)
  return stats(valeurs)
}

const broker = await demarrerBroker()
const objet = await mqtt.connectAsync(broker.url, { username: 'objet', password: MOT_DE_PASSE })
const app = await mqtt.connectAsync(broker.url, { username: 'app', password: MOT_DE_PASSE })
const mesure = (i) => JSON.stringify({ temperature: 20 + (i % 100) / 10, humidite: 50 })

console.log(`\n1. Latence sur broker local (${N} messages par essai, en ms)`)
for (const qos of [0, 1]) {
  console.log(`  mesure objet -> app, QoS ${qos} :`, await latence(objet, app, 'piece/mesures', mesure, qos))
}
for (const qos of [0, 1]) {
  console.log(`  commande app -> objet, QoS ${qos} :`, await latence(app, objet, 'piece/fenetre/commande', () => 'ouvrir', qos))
}
await objet.endAsync()
await app.endAsync()
await broker.arreter()

// ---------- 2. Taille et volume ----------
const taille = (topic, payload, qos) =>
  mqttPacket.generate({ cmd: 'publish', topic, payload, qos, messageId: qos ? 1 : undefined, retain: false }).length
const exMesure = '{"temperature":23.4,"humidite":51.2}'
const exEtat = '{"fenetre":"fermee","vmc":"coupee","chauffage":"eteint","mode":"auto"}'
const PUBACK = 4
console.log('\n2. Taille des messages (octets, hors TLS et en-têtes TCP/IP)')
console.log(`  contenu mesure : ${Buffer.byteLength(exMesure)} ; paquet PUBLISH QoS 0 : ${taille('piece/mesures', exMesure, 0)} ; QoS 1 : ${taille('piece/mesures', exMesure, 1)} + PUBACK ${PUBACK}`)
console.log(`  contenu état : ${Buffer.byteLength(exEtat)} ; paquet PUBLISH QoS 1 : ${taille('piece/etat', exEtat, 1)}`)
console.log(`  commande « ouvrir » : paquet PUBLISH QoS 1 : ${taille('piece/fenetre/commande', 'ouvrir', 1)}`)
for (const periode of [10, 2.5]) {
  const parJour = 86400 / periode
  const octets = parJour * taille('piece/mesures', exMesure, 0)
  console.log(`  mesures toutes les ${periode} s : ${parJour} messages/jour, ${(octets / 1024).toFixed(0)} Kio/jour par abonné, ${((octets * 30) / 1024 / 1024).toFixed(1)} Mio/mois par abonné`)
}

// ---------- 3. Back-end ----------
const dossier = mkdtempSync(join(tmpdir(), 'perf-'))
const fichier = join(dossier, 'historique.db')
const stockage = ouvrirStockage(fichier)
const maintenant = Date.now()
const LIGNES = 30 * 8640
let debut = process.hrtime.bigint()
for (let i = 0; i < LIGNES; i++) {
  stockage.ajouter({ temperature: 20 + Math.sin(i / 500) * 3, humidite: 55 + Math.cos(i / 700) * 10 }, maintenant - (LIGNES - i) * 10_000)
}
const dureeInsertion = ms(debut)
console.log(`\n3. Back-end : ${LIGNES} mesures (30 jours à 10 s)`)
console.log(`  insertion : ${(dureeInsertion / 1000).toFixed(1)} s au total, ${((dureeInsertion * 1000) / LIGNES).toFixed(1)} µs par mesure`)
console.log(`  taille du fichier SQLite : ${(statSync(fichier).size / 1024 / 1024).toFixed(1)} Mio`)

const api = creerApi(stockage, { mqtt: 'connecte' }).listen(0, '127.0.0.1')
await new Promise((fin) => api.once('listening', fin))
const base = `http://127.0.0.1:${api.address().port}`
const routes = {
  'dernière mesure': '/api/mesures/derniere',
  '24 h brutes (limite 1000)': '/api/mesures',
  '24 h, moyennes 10 min': '/api/mesures?pas=600',
  '30 jours, moyennes 1 h': `/api/mesures?depuis=${maintenant - 30 * 86400e3}&pas=3600&limite=5000`,
}
for (const [nom, route] of Object.entries(routes)) {
  const valeurs = []
  let points = 0
  let octets = 0
  for (let i = 0; i < 50; i++) {
    debut = process.hrtime.bigint()
    const texte = await (await fetch(base + route)).text()
    valeurs.push(ms(debut))
    octets = Buffer.byteLength(texte)
    const json = JSON.parse(texte)
    points = Array.isArray(json) ? json.length : 1
  }
  console.log(`  ${nom} : ${points} points, ${(octets / 1024).toFixed(1)} Kio, temps (ms) :`, stats(valeurs))
}
await new Promise((fin) => api.close(fin))
stockage.fermer()
rmSync(dossier, { recursive: true })