import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SEUIL_FROID, SEUIL_HUMIDITE, SEUIL_TEMPERATURE } from './config';
import { BarreCommandes } from './BarreCommandes';
import { GraphiqueTemperature, useHistorique } from './GraphiqueTemperature';
import { Logo } from './Logo';
import { PieceIsometrique } from './PieceIsometrique';
import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import { DELAI_CONFIRMATION_MS, type Demandes, demandesRestantes, etatAffiche } from './logique';
import type { Etat, Mesures, Piece } from './types';

// ---------- Verdict : ce que l'on veut savoir en premier en ouvrant l'app ----------

type Verdict = { texte: string; couleur: string };

function verdict(mesures: Mesures | null): Verdict {
  if (mesures === null) return { texte: 'En attente de mesures', couleur: COULEURS.desactive };
  const chaud = mesures.temperature >= SEUIL_TEMPERATURE;
  const froid = mesures.temperature < SEUIL_FROID;
  const humide = mesures.humidite >= SEUIL_HUMIDITE;
  if (chaud) return { texte: humide ? 'Trop chaud et humide' : 'Trop chaud', couleur: COULEURS.chaud };
  if (froid) return { texte: humide ? 'Trop froid et humide' : 'Trop froid', couleur: COULEURS.froid };
  if (humide) return { texte: 'Trop humide', couleur: COULEURS.humide };
  return { texte: 'Confortable', couleur: COULEURS.confort };
}

// ---------- Mesure ----------

type MesureProps = {
  libelle: string;
  valeur: number | null; // null tant qu'aucune mesure n'est reçue
  unite: string;
  seuil: number;
  messageAlerte: string;
  seuilBas?: number; // en dessous : affichage « froid », en bleu
  messageBas?: string;
};

function Mesure({ libelle, valeur, unite, seuil, messageAlerte, seuilBas, messageBas }: MesureProps) {
  const haut = valeur !== null && valeur >= seuil;
  const bas = valeur !== null && seuilBas !== undefined && valeur < seuilBas;
  const couleur = haut ? COULEURS.chaud : bas ? COULEURS.froid : COULEURS.encre;
  const fondEtiquette = haut ? COULEURS.chaudFond : bas ? COULEURS.froidFond : COULEURS.surfaceCreuse;
  const etiquette = haut
    ? messageAlerte
    : bas
      ? messageBas
      : seuilBas === undefined
        ? `Seuil ${seuil} ${unite}`
        : `Confort ${seuilBas}–${seuil} ${unite}`;

  return (
    <View style={styles.mesure}>
      <Text style={TYPO.etiquette}>{libelle}</Text>
      <Text style={[TYPO.valeur, { color: couleur }]}>
        {valeur === null ? '—' : valeur.toFixed(1)}
        <Text style={styles.unite}> {unite}</Text>
      </Text>
      <View style={[styles.repere, { backgroundColor: fondEtiquette }]}>
        <Text style={[styles.repereTexte, (haut || bas) && { color: couleur }]}>{etiquette}</Text>
      </View>
    </View>
  );
}

// ---------- Écran ----------

// Affiche une commande dès le clic, sans attendre la confirmation de l'objet (voir logique.ts).
function useEtatDemande(etatReel: Etat | null, injoignable: boolean) {
  const [demandes, setDemandes] = useState<Demandes>({});

  // Nouvel état publié par l'objet : on retire ce qu'il a confirmé. Objet injoignable : on oublie tout.
  useEffect(() => {
    setDemandes((d) => (injoignable ? {} : demandesRestantes(d, etatReel, Date.now())));
  }, [etatReel, injoignable]);

  // Sans confirmation à temps, l'écran revient à l'état réel.
  useEffect(() => {
    const dates = Object.values(demandes).map((d) => d.a);
    if (dates.length === 0) return;
    const attente = Math.min(...dates) + DELAI_CONFIRMATION_MS - Date.now();
    const minuteur = setTimeout(
      () => setDemandes((d) => demandesRestantes(d, etatReel, Date.now())),
      Math.max(0, attente),
    );
    return () => clearTimeout(minuteur);
  }, [demandes, etatReel]);

  const demander = <K extends keyof Etat>(cle: K, valeur: Etat[K]) =>
    setDemandes((d) => ({ ...d, [cle]: { valeur, a: Date.now() } }));

  return { etat: etatAffiche(etatReel, demandes), demander };
}

export function HomeScreen({ piece }: { piece: Piece }) {
  const { mesures, recuA } = piece;
  const historique = useHistorique(mesures, recuA, piece.etat);
  // Pas de commande tant qu'on ne connaît pas l'état réel de l'objet, ni s'il ne peut pas la recevoir.
  const injoignable = piece.etat === null || piece.broker !== 'connecte' || piece.objet === 'hors_ligne';
  // État affiché : celui de l'objet, avec les commandes pas encore confirmées.
  const { etat, demander } = useEtatDemande(piece.etat, injoignable);
  const prefixe =
    piece.source === 'demo'
      ? 'Données factices · '
      : piece.broker === 'reconnexion'
        ? `${piece.source === 'api' ? 'API' : 'Broker'} injoignable · `
        : piece.objet === 'hors_ligne'
          ? 'Objet hors ligne · '
          : '';
  const sousTitre =
    prefixe +
    (recuA ? `dernière mesure à ${recuA.toLocaleTimeString('fr-FR')}` : 'En attente de la première mesure');
  const { texte: texteVerdict, couleur: couleurVerdict } = verdict(mesures);

  return (
    <SafeAreaView style={styles.ecran} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.contenu}>
        <View style={styles.entete}>
          <View style={styles.barreMarque}>
            <Logo taille={30} />
            <Text style={TYPO.etiquette}>Confort de la pièce</Text>
          </View>
          <View style={styles.verdict}>
            <View style={[styles.voyantVerdict, { backgroundColor: couleurVerdict }]} />
            <Text style={[TYPO.titre, styles.verdictTexte]} accessibilityRole="header">
              {texteVerdict}
            </Text>
          </View>
          <Text style={TYPO.detail}>{sousTitre}</Text>
        </View>

        <View style={styles.panneauVue}>
          <PieceIsometrique mesures={mesures} etat={etat} />
        </View>

        <View style={[styles.panneau, styles.mesures]}>
          <Mesure
            libelle="Température"
            valeur={mesures?.temperature ?? null}
            unite="°C"
            seuil={SEUIL_TEMPERATURE}
            messageAlerte="Trop chaud"
            seuilBas={SEUIL_FROID}
            messageBas="Trop froid"
          />
          <View style={styles.separateurVertical} />
          <Mesure
            libelle="Humidité"
            valeur={mesures?.humidite ?? null}
            unite="%"
            seuil={SEUIL_HUMIDITE}
            messageAlerte="Trop humide"
          />
        </View>

        <View style={styles.section}>
          <Text style={TYPO.etiquette}>Historique</Text>
          <View style={styles.panneau}>
            <GraphiqueTemperature points={historique} />
          </View>
        </View>
      </ScrollView>
      <BarreCommandes piece={piece} etat={etat} injoignable={injoignable} demander={demander} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: COULEURS.fond },
  contenu: { padding: ESPACE.l, paddingBottom: ESPACE.xl, gap: ESPACE.l },

  entete: { gap: ESPACE.xs, paddingTop: ESPACE.s },
  barreMarque: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: ESPACE.m,
    marginBottom: ESPACE.s,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.trait,
  },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
  voyantVerdict: { width: 12, height: 12, borderRadius: RAYON.s },
  verdictTexte: { flexShrink: 1 },

  panneau: { backgroundColor: COULEURS.surface, borderRadius: RAYON.l, padding: ESPACE.l },
  panneauVue: { backgroundColor: COULEURS.surface, borderRadius: RAYON.l, padding: ESPACE.s, overflow: 'hidden' },
  section: { gap: ESPACE.s },

  mesures: { flexDirection: 'row', alignItems: 'stretch', gap: ESPACE.l },
  mesure: { flex: 1, gap: ESPACE.xs, alignItems: 'flex-start' },
  unite: { fontFamily: POLICES.texteMoyen, fontSize: 16, letterSpacing: 0, color: COULEURS.discret },
  repere: { borderRadius: RAYON.s, paddingHorizontal: ESPACE.s, paddingVertical: 2 },
  repereTexte: { fontFamily: POLICES.texteMoyen, fontSize: 12, color: COULEURS.discret },
  separateurVertical: { width: 1, backgroundColor: COULEURS.trait },
});
