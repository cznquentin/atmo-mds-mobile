/*
 * Projet Confort d'une pièce — objet Wokwi (ESP32)
 * Capteur DHT22 + servo (fenêtre) + relais/LED (VMC), le tout piloté en MQTT (HiveMQ Cloud, TLS).
 *
 * Contrat MQTT (à valider avec Quentin et Raphaël) :
 *   publie  piece/mesures         {"temperature":24.5,"humidite":61.2}   toutes les 10 s
 *   publie  piece/etat            {"fenetre":"ouverte","vmc":"allumee","mode":"auto"}  (retain)
 *   publie  piece/objet/statut    "en_ligne" / "hors_ligne" (Last Will, retain)
 *   écoute  piece/fenetre/commande {"action":"ouverte"|"fermee"}
 *   écoute  piece/vmc/commande     {"action":"allumee"|"coupee"}
 *   écoute  piece/mode             {"mode":"auto"|"manuel"}  (retain)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <ESP32Servo.h>
#include "secrets.h"  // MQTT_HOST, MQTT_PORT, MQTT_USER, MQTT_PASS (jamais committé)

#ifndef WIFI_SSID
#define WIFI_SSID "Wokwi-GUEST"  // réseau simulé de Wokwi
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD ""
#endif
#ifndef MQTT_TLS
#define MQTT_TLS 1
#endif

#if MQTT_TLS && !defined(MQTT_HAS_CA_CERT)
#error "MQTT_TLS vaut 1 mais secrets.h ne fournit pas MQTT_CA_CERT (voir secrets.example.h)"
#endif

// ---------- Broches ----------
#define PIN_DHT    15
#define PIN_SERVO  18
#define PIN_RELAIS_VMC 26
#define PIN_RELAIS_CHAUFFAGE 27

// Mettre false si le relais Wokwi est actif à l'état bas
#define RELAIS_ACTIF_VMC_HAUT true
#define RELAIS_ACTIF_CHAUFFAGE_HAUT true

// ---------- Seuils du mode auto (hystérésis pour éviter les oscillations) ----------
const float TEMP_OUVRIR_FENETRE = 28.0;  // °C : au-dessus, on ouvre
const float TEMP_FERMER_FENETRE = 26.0;  // °C : en dessous, on ferme
const float HUM_ALLUMER_VMC = 70.0;  // % : au-dessus, VMC on
const float HUM_COUPER_VMC = 60.0;  // % : en dessous, VMC off
const float TEMP_ALLUMER_CHAUFFAGE = 18.0; // °C : en-dessous, on allume
const float TEMP_COUPER_CHAUFFAGE = 19.0; // °C : au-dessus, on coupe

// ---------- Cadence ----------
const unsigned long PERIODE_LECTURE_MS = 2000;   // le DHT22 ne lit pas plus vite que ~0,5 Hz
const unsigned long PERIODE_PUBLI_MS   = 2500;  // publication des mesures
const unsigned long PERIODE_WIFI_MS    = 10000;
const unsigned long PERIODE_MQTT_MS    = 5000;
const int NB_ECHANTILLONS = 5;                   // moyenne glissante (lissage)
const float SEUIL_SAUT_TEMP = 3.0;               // °C : au-delà, on vide le tampon de lissage
const float SEUIL_SAUT_HUM  = 10.0;              // %  : idem pour l'humidité
const unsigned int TAILLE_MAX_COMMANDE = 16;

// ---------- Topics ----------
const char* T_MESURES = "piece/mesures";
const char* T_ETAT    = "piece/etat";
const char* T_STATUT  = "piece/objet/statut";
const char* T_FENETRE = "piece/fenetre/commande";
const char* T_VMC     = "piece/vmc/commande";
const char* T_CHAUFFAGE = "piece/chauffage/commande";
const char* T_MODE    = "piece/mode";

const char* CLIENT_ID = "objet-esp32";

// ---------- Objets ----------
DHT dht(PIN_DHT, DHT22);
Servo servoFenetre;
#if MQTT_TLS
WiFiClientSecure reseau;
#else
WiFiClient reseau;
#endif
PubSubClient mqtt(reseau);

// ---------- État ----------
bool fenetreOuverte = false;
bool vmcActive      = false;
bool chauffageAllume = false;
bool modeAuto       = true;

float bufT[NB_ECHANTILLONS], bufH[NB_ECHANTILLONS];
int   nbEch = 0, idxEch = 0;
float tLissee = NAN, hLissee = NAN;

unsigned long dernLecture = 0, dernPubli = 0, dernTentativeMqtt = 0, dernTentativeWifi = 0;
bool wifiConnecte = false;

void regulerAuto();

// ---------- Actionneurs ----------
void appliquerFenetre(bool ouverte) {
  fenetreOuverte = ouverte;
  servoFenetre.write(ouverte ? 90 : 0);
}

void appliquerVmc(bool allume) {
  vmcActive = allume;
  digitalWrite(PIN_RELAIS_VMC, (allume == RELAIS_ACTIF_VMC_HAUT) ? HIGH : LOW);
}

void appliquerChauffage(bool allume) {
  chauffageAllume = allume;
  digitalWrite(PIN_RELAIS_CHAUFFAGE, (allume == RELAIS_ACTIF_CHAUFFAGE_HAUT) ? HIGH : LOW);
}

void publierEtat() {
  if (!mqtt.connected()) return;
  JsonDocument doc;
  doc["fenetre"] = fenetreOuverte ? "ouverte" : "fermee";
  doc["vmc"] = vmcActive ? "allumee" : "coupee";
  doc["chauffage"] = chauffageAllume ? "allume" : "eteint";
  doc["mode"] = modeAuto ? "auto" : "manuel";
  char buf[128];
  serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(T_ETAT, buf, true);  // retain : l'app récupère l'état dès qu'elle se connecte
}

// ---------- Réception des commandes ----------
void surMessage(char* topic, byte* payload, unsigned int len) {
  if (len == 0 || len > TAILLE_MAX_COMMANDE) return;
  char msg[TAILLE_MAX_COMMANDE + 1];
  memcpy(msg, payload, len);
  msg[len] = '\0';

  if (strcmp(topic, T_MODE) == 0) {
    if (strcmp(msg, "auto") == 0)        modeAuto = true;
    else if (strcmp(msg, "manuel") == 0) modeAuto = false;
    else return;
    Serial.printf("Mode -> %s\n", msg);
    regulerAuto();
    publierEtat();
    return;
  }

  // Les commandes manuelles ne sont prises en compte qu'en mode manuel
  bool change = false;
  bool connue = false;
  if (strcmp(topic, T_FENETRE) == 0) {
    if (strcmp(msg, "ouvrir") == 0)      { connue = true; if (!modeAuto) { appliquerFenetre(true);  change = true; } }
    else if (strcmp(msg, "fermer") == 0) { connue = true; if (!modeAuto) { appliquerFenetre(false); change = true; } }
  } else if (strcmp(topic, T_VMC) == 0) {
    if (strcmp(msg, "allumer") == 0)     { connue = true; if (!modeAuto) { appliquerVmc(true);  change = true; } }
    else if (strcmp(msg, "couper") == 0) { connue = true; if (!modeAuto) { appliquerVmc(false); change = true; } }
  } else if (strcmp(topic, T_CHAUFFAGE) == 0) {
    if (strcmp(msg, "allumer") == 0)       { connue = true; if (!modeAuto) { appliquerChauffage(true);  change = true; } }
    else if (strcmp(msg, "eteindre") == 0) { connue = true; if (!modeAuto) { appliquerChauffage(false); change = true; } }
  }
  if (!connue) return;

  if (!change) Serial.println("Commande ignorée (mode auto)");
  publierEtat();
}

// à changer pour connexion wifi via externe ou juste simulation
// ---------- Connexions ----------
void gererWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!wifiConnecte) {
      wifiConnecte = true;
      Serial.printf("WiFi connecté (%s)\n", WiFi.localIP().toString().c_str());
#if MQTT_TLS
      configTime(0, 0, "pool.ntp.org");  // le certificat du broker ne peut être vérifié qu'avec une date correcte
#endif
    }
    return;
  }
  if (wifiConnecte) {
    wifiConnecte = false;
    Serial.println("WiFi perdu");
  }
  if (dernTentativeWifi == 0 || millis() - dernTentativeWifi > PERIODE_WIFI_MS) {
    dernTentativeWifi = millis();
    Serial.println("WiFi...");
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

bool heureValide() {
#if MQTT_TLS
  return time(nullptr) > 1700000000;  // heure NTP reçue
#else
  return true;
#endif
}

bool connecterMqtt() {
  Serial.print("MQTT...");
  // Last Will : si l'objet disparaît, le broker publie "hors_ligne"
  bool ok;
#if defined(MQTT_USER) && defined(MQTT_PASS)
  ok = mqtt.connect(CLIENT_ID, MQTT_USER, MQTT_PASS, T_STATUT, 1, true, "hors_ligne");
#else
  ok = mqtt.connect(CLIENT_ID, T_STATUT, 1, true, "hors_ligne");
#endif
  if (ok) {
    Serial.println(" ok");
    mqtt.publish(T_STATUT, "en_ligne", true);
    mqtt.subscribe(T_FENETRE, 1);
    mqtt.subscribe(T_VMC, 1);
    mqtt.subscribe(T_CHAUFFAGE, 1);
    mqtt.subscribe(T_MODE, 1);  // le message retain restaure le dernier mode choisi
    publierEtat();
    return true;
  }
  Serial.printf(" échec (rc=%d)\n", mqtt.state());
  return false;
}

// ---------- Capteur ----------
void lireCapteur() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    Serial.println("Lecture DHT22 invalide, ignorée");
    return;
  }
  // Grand saut (ex. valeur changée à la main dans le simulateur) : on repart de zéro
  // au lieu de moyenner avec les anciennes valeurs, sinon la mesure met ~10 s à suivre.
  if (nbEch > 0 && (fabs(t - tLissee) > SEUIL_SAUT_TEMP || fabs(h - hLissee) > SEUIL_SAUT_HUM)) {
    nbEch = 0;
    idxEch = 0;
  }
  bufT[idxEch] = t;
  bufH[idxEch] = h;
  idxEch = (idxEch + 1) % NB_ECHANTILLONS;
  if (nbEch < NB_ECHANTILLONS) nbEch++;

  float sT = 0, sH = 0;
  for (int i = 0; i < nbEch; i++) { sT += bufT[i]; sH += bufH[i]; }
  tLissee = sT / nbEch;
  hLissee = sH / nbEch;
}

// ---------- Mode auto ----------
void regulerAuto() {
  if (!modeAuto || isnan(tLissee)) return;
  bool change = false;

  if (!fenetreOuverte && tLissee > TEMP_OUVRIR_FENETRE) { appliquerFenetre(true);  change = true; }
  if (fenetreOuverte  && tLissee < TEMP_FERMER_FENETRE) { appliquerFenetre(false); change = true; }

  if (!vmcActive && hLissee > HUM_ALLUMER_VMC) { appliquerVmc(true);  change = true; }
  if (vmcActive  && hLissee < HUM_COUPER_VMC)  { appliquerVmc(false); change = true; }

  if (chauffageAllume && tLissee > TEMP_COUPER_CHAUFFAGE)  { appliquerChauffage(false); change = true; }
  if (!chauffageAllume && tLissee < TEMP_ALLUMER_CHAUFFAGE) { appliquerChauffage(true);  change = true; }

  if (change) publierEtat();
}

void publierMesures() {
  if (isnan(tLissee) || !mqtt.connected()) return;
  JsonDocument doc;
  doc["temperature"]  = round(tLissee * 10) / 10.0;
  doc["humidite"]  = round(hLissee * 10) / 10.0;
  char buf[64];
  serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(T_MESURES, buf);
  Serial.println(buf);
}

// ---------- Arduino ----------
void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAIS_VMC, OUTPUT);
  pinMode(PIN_RELAIS_CHAUFFAGE, OUTPUT);
  dht.begin();
  servoFenetre.attach(PIN_SERVO);
  appliquerFenetre(false);
  appliquerVmc(false);
  appliquerChauffage(false);

  WiFi.mode(WIFI_STA);
  gererWifi();

#if MQTT_TLS
  // Vérifie le certificat du broker pour éviter une attaque de type "homme du milieu".
  reseau.setCACert(MQTT_CA_CERT);
#endif
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(surMessage);
  mqtt.setKeepAlive(60);
  mqtt.setSocketTimeout(3);
}

void loop() {
  gererWifi();

  if (wifiConnecte && heureValide()) {
    if (!mqtt.connected()) {
      if (millis() - dernTentativeMqtt > PERIODE_MQTT_MS) {
        dernTentativeMqtt = millis();
        connecterMqtt();
      }
    } else {
      mqtt.loop();
    }
  }

  unsigned long now = millis();
  if (now - dernLecture >= PERIODE_LECTURE_MS) {
    dernLecture = now;
    lireCapteur();
    regulerAuto();  // le mode auto continue de tourner même si le broker est coupé
  }
  if (now - dernPubli >= PERIODE_PUBLI_MS) {
    dernPubli = now;
    publierMesures();
  }
}
