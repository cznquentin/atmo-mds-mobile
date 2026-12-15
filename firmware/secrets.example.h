// Modèle : copier en secrets.h et remplir. Ne jamais commiter secrets.h.
#pragma once

// ---------- WiFi ----------
// Sans définition, le sketch utilise "Wokwi-GUEST" (Wokwi), que Velxio remplace par son réseau "Velxio-GUEST".
// #define WIFI_SSID     "Wokwi-GUEST"
// #define WIFI_PASSWORD ""

// ========== Cas 1 : broker en ligne du projet (EMQX Cloud Serverless, version finale) ==========
#define MQTT_TLS  1 // mettre 0 pour tests avec broker local (Docker)
#define MQTT_HOST "xxxxxxxx.ala.eu-central-1.emqxsl.com"  // adresse fournie par Raphaël ou ip local du broker HiveMQ (Docker)
#define MQTT_PORT 8883 // port fourni par Raphaël ou 1883 pour le broker HiveMQ (Docker)
#define MQTT_USER "objet"       // compte MQTT de l'objet créé par Raphaël
#define MQTT_PASS ""            // mot de passe de ce compte
// Certificat de l'autorité du broker EMQX (DigiCert Global Root G2) : https://assets.emqx.com/data/emqxsl-ca.crt
// Public. Pour un autre broker TLS, remplacer par le certificat de son autorité.
#define MQTT_HAS_CA_CERT
static const char MQTT_CA_CERT[] = R"EOF(
-----BEGIN CERTIFICATE-----
MIIDjjCCAnagAwIBAgIQAzrx5qcRqaC7KGSxHQn65TANBgkqhkiG9w0BAQsFADBh
MQswCQYDVQQGEwJVUzEVMBMGA1UEChMMRGlnaUNlcnQgSW5jMRkwFwYDVQQLExB3
d3cuZGlnaWNlcnQuY29tMSAwHgYDVQQDExdEaWdpQ2VydCBHbG9iYWwgUm9vdCBH
MjAeFw0xMzA4MDExMjAwMDBaFw0zODAxMTUxMjAwMDBaMGExCzAJBgNVBAYTAlVT
MRUwEwYDVQQKEwxEaWdpQ2VydCBJbmMxGTAXBgNVBAsTEHd3dy5kaWdpY2VydC5j
b20xIDAeBgNVBAMTF0RpZ2lDZXJ0IEdsb2JhbCBSb290IEcyMIIBIjANBgkqhkiG
9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuzfNNNx7a8myaJCtSnX/RrohCgiN9RlUyfuI
2/Ou8jqJkTx65qsGGmvPrC3oXgkkRLpimn7Wo6h+4FR1IAWsULecYxpsMNzaHxmx
1x7e/dfgy5SDN67sH0NO3Xss0r0upS/kqbitOtSZpLYl6ZtrAGCSYP9PIUkY92eQ
q2EGnI/yuum06ZIya7XzV+hdG82MHauVBJVJ8zUtluNJbd134/tJS7SsVQepj5Wz
tCO7TG1F8PapspUwtP1MVYwnSlcUfIKdzXOS0xZKBgyMUNGPHgm+F6HmIcr9g+UQ
vIOlCsRnKPZzFBQ9RnbDhxSJITRNrw9FDKZJobq7nMWxM4MphQIDAQABo0IwQDAP
BgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBhjAdBgNVHQ4EFgQUTiJUIBiV
5uNu5g/6+rkS7QYXjzkwDQYJKoZIhvcNAQELBQADggEBAGBnKJRvDkhj6zHd6mcY
1Yl9PMWLSn/pvtsrF9+wX3N3KjITOYFnQoQj8kVnNeyIv/iPsGEMNKSuIEyExtv4
NeF22d+mQrvHRAiGfzZ0JFrabA0UWTW98kndth/Jsw1HKj2ZL7tcu7XUIOGZX1NG
Fdtom/DzMNU+MeKNhJ7jitralj41E6Vf8PlwUHBHQRFXGU7Aj64GxJUTFy8bJZ91
8rGOmaFvE7FBcf6IKshPECBV1/MUReXgRPTqh5Uykw7+U0b6LJ3/iyK5S9kJRaTe
pLiaWN0bfVKfjllDiIGknibVb63dDcY3fe0Dkhvld1927jyNxF1WW6LZZm6zNTfl
MrY=
-----END CERTIFICATE-----
)EOF";

// ========== Cas 2 : broker HiveMQ en local dans Docker (tests uniquement) ==========
// Remplacer tout le cas 1 par ces lignes. Pas de TLS ni de compte : réservé à ta machine.
// #define MQTT_TLS  0
// #define MQTT_HOST "172.17.0.1"  // passerelle Docker : depuis Velxio en local, c'est ton PC
// #define MQTT_PORT 1883
