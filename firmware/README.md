# Firmware ESP32 — Confort d'une pièce

Firmware de l'objet connecté du projet AtmoMDS. Un ESP32 mesure la température et l'humidité d'une pièce, pilote une fenêtre, une VMC et un chauffage, et échange avec l'application mobile via MQTT.

Le firmware est conçu pour la simulation sur [Velxio](https://github.com/davidmonterocrespo24/velxio) et [Wokwi](https://wokwi.com).

**Mainteneur :** Keyrhan

## Fonctionnalités

- Mesure température / humidité (DHT22) toutes les 2 s, lissée par moyenne glissante sur 5 échantillons.
- Publication des mesures toutes les 10 s.
- Régulation automatique avec hystérésis, ou pilotage manuel depuis l'application.
- État des actionneurs publié en retain ; présence de l'objet signalée par Last Will.
- Reconnexion WiFi et MQTT non bloquante : la régulation continue sans réseau.
- MQTT sur TLS avec vérification du certificat du broker et authentification.

## Matériel

| Composant | Rôle | Broche |
| --- | --- | --- |
| DHT22 | Température et humidité | GPIO 15 |
| Servomoteur | Fenêtre (0° fermée, 90° ouverte) | GPIO 18 |
| Relais + LED RGB (vert) | VMC | GPIO 26 |
| Relais + LED RGB (rouge) | Chauffage | GPIO 27 |

Le montage complet est décrit dans [`diagram.json`](diagram.json).

## Régulation automatique

| Actionneur | Activation | Désactivation |
| --- | --- | --- |
| Fenêtre | T > 28 °C | T < 26 °C |
| VMC | HR > 70 % | HR < 60 % |
| Chauffage | T < 18 °C | T > 19 °C |

Les seuils sont définis en tête de [`sketch.ino`](sketch.ino). En mode manuel, la régulation est suspendue et les commandes de l'application sont appliquées ; en mode auto, elles sont ignorées.

## Interface MQTT

La référence est le [contrat MQTT](../docs/contrat-mqtt.md). Identifiant client : `objet-esp32`.

| Topic | Sens | QoS | Retain | Contenu |
| --- | --- | --- | --- | --- |
| `piece/mesures` | publié | 0 | non | `{"temperature": 23.4, "humidite": 51.2}` |
| `piece/etat` | publié | 0 | oui | `{"fenetre": "fermee", "vmc": "coupee", "chauffage": "eteint", "mode": "auto"}` |
| `piece/objet/statut` | publié (Last Will) | 0 (Will : 1) | oui | `en_ligne` \| `hors_ligne` |
| `piece/mode` | souscrit | 1 | oui | `auto` \| `manuel` |
| `piece/fenetre/commande` | souscrit | 1 | non | `ouvrir` \| `fermer` |
| `piece/vmc/commande` | souscrit | 1 | non | `allumer` \| `couper` |
| `piece/chauffage/commande` | souscrit | 1 | non | `allumer` \| `eteindre` |

Les commandes sont en texte brut. Tout contenu inconnu ou de plus de 16 caractères est ignoré.

## Configuration

La configuration réseau est lue depuis `secrets.h`, exclu du dépôt. Partir du modèle :

```sh
cp secrets.example.h secrets.h
```

| Macro | Description | Défaut |
| --- | --- | --- |
| `WIFI_SSID` / `WIFI_PASSWORD` | Réseau WiFi | `Wokwi-GUEST`, sans mot de passe |
| `MQTT_TLS` | `1` : TLS avec vérification du certificat, `0` : MQTT en clair | `1` |
| `MQTT_HOST` / `MQTT_PORT` | Adresse du broker | — |
| `MQTT_USER` / `MQTT_PASS` | Identifiants MQTT (optionnels si le broker est anonyme) | — |
| `MQTT_CA_CERT` | Certificat de l'autorité du broker (PEM), requis si `MQTT_TLS 1` ; celui d'EMQX est fourni dans le modèle | — |

Le mode `MQTT_TLS 0` est réservé aux tests sur un broker local.

## Simulation

Bibliothèques requises (voir [`libraries.txt`](libraries.txt)) : PubSubClient, ArduinoJson 7, DHT sensor library, Adafruit Unified Sensor, ESP32Servo.

### Velxio

- Carte : ESP32 DevKit C V4.
- Bibliothèques à installer via le Library Manager.
- Le SSID `Wokwi-GUEST` est remplacé automatiquement par `Velxio-GUEST` à la compilation.
- En instance locale (Docker), un broker exécuté sur l'hôte est joignable via la passerelle Docker `172.17.0.1`.

### Wokwi

- Carte : ESP32. Dans `diagram.json`, remplacer le type `board-velxio-esp32-devkit-c-v4` par `board-esp32-devkit-c-v4`.
- Bibliothèques installées automatiquement depuis `libraries.txt`.
- Le réseau `Wokwi-GUEST` ne donne accès qu'à Internet : utiliser un broker accessible publiquement.

## Structure

```
firmware/
├── sketch.ino          # Code de l'ESP32
├── diagram.json        # Montage du circuit
├── libraries.txt       # Dépendances Arduino
├── secrets.example.h   # Modèle de configuration
└── wokwi-project.txt   # Métadonnées d'export Velxio
```

## Limites connues

- Les bobines des relais sont alimentées directement par les GPIO (3,3 V en simulation) ; un montage réel nécessite un transistor de commande.
- Un seul capteur : tous les actionneurs suivent la même mesure.
- Le topic `piece/chauffage/commande` et le champ `chauffage` de `piece/etat` ne figurent pas encore dans le contrat MQTT.
