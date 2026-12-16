import { SEUIL_FROID, SEUIL_HUMIDITE, SEUIL_TEMPERATURE } from './config';
import type { Etat, Mesures } from './types';

// Hystérésis identiques au firmware (sketch.ino) : on ne bascule pas à chaque dixième de degré.
const FERMER_FENETRE = SEUIL_TEMPERATURE - 2; // 26 °C
const COUPER_VMC = SEUIL_HUMIDITE - 10; // 60 %
const COUPER_CHAUFFAGE = SEUIL_FROID + 2; // 21 °C

// Règle de sécurité, dans tous les modes : on ne chauffe pas fenêtre ouverte.
export function securiser(e: Etat): Etat {
  return e.fenetre === 'ouverte' && e.chauffage === 'allume' ? { ...e, chauffage: 'eteint' } : e;
}

// Décision du mode auto à partir de la dernière mesure.
export function decisionAuto({ temperature: t, humidite: h }: Mesures, e: Etat): Etat {
  let { fenetre, vmc, chauffage } = e;
  if (t >= SEUIL_TEMPERATURE) fenetre = 'ouverte';
  else if (t <= FERMER_FENETRE) fenetre = 'fermee';

  if (h >= SEUIL_HUMIDITE) vmc = 'allumee';
  else if (h <= COUPER_VMC) vmc = 'coupee';

  if (t < SEUIL_FROID) chauffage = 'allume';
  else if (t >= COUPER_CHAUFFAGE) chauffage = 'eteint';

  return securiser({ ...e, fenetre, vmc, chauffage });
}

// ---------- Commandes en attente de confirmation ----------
// L'objet confirme sur piece/etat au bout de 5 à 10 s en émulation Velxio. En attendant, l'écran montre
// la valeur demandée ; il revient à l'état réel dès que l'objet confirme, ou après DELAI_CONFIRMATION_MS
// si l'objet a répondu autre chose (commande ignorée en mode auto, par exemple) ou n'a pas répondu.
export const DELAI_CONFIRMATION_MS = 20_000;

export type Demandes = { [K in keyof Etat]?: { valeur: Etat[K]; a: number } };

export function etatAffiche(etat: Etat | null, demandes: Demandes): Etat | null {
  if (etat === null) return null;
  const affiche = { ...etat };
  for (const cle of Object.keys(demandes) as (keyof Etat)[]) {
    const demande = demandes[cle];
    if (demande) (affiche as Record<keyof Etat, string>)[cle] = demande.valeur;
  }
  return affiche;
}

// Retire les demandes confirmées par l'objet et celles restées sans confirmation trop longtemps.
export function demandesRestantes(demandes: Demandes, etat: Etat | null, maintenant: number): Demandes {
  if (etat === null) return {};
  const restantes: Demandes = {};
  for (const cle of Object.keys(demandes) as (keyof Etat)[]) {
    const demande = demandes[cle];
    if (demande && demande.valeur !== etat[cle] && maintenant - demande.a < DELAI_CONFIRMATION_MS) {
      (restantes as Record<string, unknown>)[cle] = demande;
    }
  }
  return restantes;
}

// ---------- Simulation de la pièce (mode démo) ----------
export const EXTERIEUR = { temperature: 9, humidite: 75 }; // journée d'automne

const borner = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const arrondi = (v: number) => Math.round(v * 10) / 10;

// Un pas de simulation (≈ quelques minutes de temps réel, accéléré pour la démo).
// bruit : entre -1 et 1, pour que les courbes ne soient pas parfaitement lisses.
export function evoluer(m: Mesures, e: Etat, bruit = 0): Mesures {
  const ouverte = e.fenetre === 'ouverte';
  const ecartT = m.temperature - EXTERIEUR.temperature;
  const dT =
    (e.chauffage === 'allume' ? 0.45 : 0) - // radiateur
    ecartT * (ouverte ? 0.09 : 0.012) + // pertes : murs, et beaucoup plus fenêtre ouverte
    (e.vmc === 'allumee' ? -0.04 : 0) + // la VMC renouvelle l'air, donc le refroidit un peu
    bruit * 0.05;

  const dH =
    0.35 - // occupants, cuisine, douche…
    (e.vmc === 'allumee' ? (m.humidite - 35) * 0.07 : 0) -
    (ouverte ? (m.humidite - EXTERIEUR.humidite * 0.6) * 0.05 : 0) - // air extérieur, plus sec une fois réchauffé
    (e.chauffage === 'allume' ? 0.15 : 0) + // l'air chauffé est relativement plus sec
    bruit * 0.3;

  return {
    temperature: arrondi(borner(m.temperature + dT, -10, 45)),
    humidite: arrondi(borner(m.humidite + dH, 15, 99)),
  };
}
