import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SEUIL_FROID, SEUIL_HUMIDITE, SEUIL_TEMPERATURE } from './config';
import { GraphiqueTemperature, useHistorique } from './GraphiqueTemperature';
import { PieceIsometrique } from './PieceIsometrique';
import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import type { Mesures, Piece } from './types';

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

// ---------- Commande ----------

type CommandeProps = {
  nom: string;
  etat: string;
  actif: boolean | null; // null : état inconnu
  action: string;
  desactive: boolean;
  onPress: () => void;
};

function LigneCommande({ nom, etat, actif, action, desactive, onPress }: CommandeProps) {
  return (
    <View style={styles.ligne}>
      <View style={styles.ligneTexte}>
        <Text style={TYPO.nom}>{nom}</Text>
        <View style={styles.etat}>
          <View
            style={[
              styles.voyant,
              { backgroundColor: actif ? COULEURS.accent : actif === false ? COULEURS.discret : COULEURS.desactive },
            ]}
          />
          <Text style={[TYPO.detail, actif && styles.etatActif]}>{etat}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${action} : ${nom}`}
        accessibilityState={{ disabled: desactive }}
        disabled={desactive}
        onPress={onPress}
        style={({ pressed }) => [styles.bouton, desactive && styles.boutonDesactive, pressed && styles.boutonPresse]}
      >
        <Text style={[styles.boutonTexte, desactive && styles.boutonTexteDesactive]}>{action}</Text>
      </Pressable>
    </View>
  );
}

// ---------- Écran ----------

export function HomeScreen({ piece }: { piece: Piece }) {
  const { mesures, recuA, etat } = piece;
  const historique = useHistorique(mesures, recuA, etat);
  const auto = etat?.mode === 'auto';
  const fenetreOuverte = etat?.fenetre === 'ouverte';
  const vmcAllumee = etat?.vmc === 'allumee';
  const chauffageAllume = etat?.chauffage === 'allume';
  // Pas de commande tant qu'on ne connaît pas l'état réel de l'objet, ni s'il ne peut pas la recevoir.
  const injoignable = etat === null || piece.broker !== 'connecte' || piece.objet === 'hors_ligne';
  const commandesBloquees = auto || injoignable;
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
    <SafeAreaView style={styles.ecran}>
      <ScrollView contentContainerStyle={styles.contenu}>
        <View style={styles.entete}>
          <Text style={TYPO.etiquette}>Confort de la pièce</Text>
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

        <View style={styles.section}>
          <Text style={TYPO.etiquette}>Commandes</Text>
          <View style={styles.panneau}>
            <View style={styles.ligne}>
              <View style={styles.ligneTexte}>
                <Text style={TYPO.nom}>Mode auto</Text>
                <Text style={TYPO.detail}>
                  {etat === null
                    ? "État de l'objet inconnu"
                    : auto
                      ? "L'objet pilote fenêtre, VMC et chauffage"
                      : 'Vous pilotez fenêtre, VMC et chauffage'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Mode auto"
                value={auto}
                disabled={injoignable}
                onValueChange={(actif) => piece.changerMode(actif ? 'auto' : 'manuel')}
                trackColor={{ true: COULEURS.accent, false: COULEURS.desactive }}
                thumbColor={COULEURS.surface}
                // react-native-web colore le curseur actif à part (vert par défaut).
                {...({ activeThumbColor: COULEURS.surface } as object)}
              />
            </View>
            <View style={styles.separateur} />
            <LigneCommande
              nom="Fenêtre"
              etat={etat ? (fenetreOuverte ? 'Ouverte' : 'Fermée') : 'Inconnu'}
              actif={etat ? fenetreOuverte : null}
              action={fenetreOuverte ? 'Fermer' : 'Ouvrir'}
              desactive={commandesBloquees}
              onPress={() => piece.commanderFenetre(fenetreOuverte ? 'fermer' : 'ouvrir')}
            />
            <View style={styles.separateur} />
            <LigneCommande
              nom="VMC"
              etat={etat ? (vmcAllumee ? 'Allumée' : 'Coupée') : 'Inconnu'}
              actif={etat ? vmcAllumee : null}
              action={vmcAllumee ? 'Couper' : 'Allumer'}
              desactive={commandesBloquees}
              onPress={() => piece.commanderVmc(vmcAllumee ? 'couper' : 'allumer')}
            />
            <View style={styles.separateur} />
            <LigneCommande
              nom="Chauffage"
              etat={
                !etat
                  ? 'Inconnu'
                  : chauffageAllume
                    ? 'Allumé'
                    : fenetreOuverte
                      ? 'Coupé : fenêtre ouverte'
                      : 'Éteint'
              }
              actif={etat ? chauffageAllume : null}
              action={chauffageAllume ? 'Éteindre' : 'Allumer'}
              // On ne chauffe pas fenêtre ouverte (l'éteindre reste possible).
              desactive={commandesBloquees || (fenetreOuverte && !chauffageAllume)}
              onPress={() => piece.commanderChauffage(chauffageAllume ? 'eteindre' : 'allumer')}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: COULEURS.fond },
  contenu: { padding: ESPACE.l, paddingBottom: ESPACE.xl, gap: ESPACE.l },

  entete: { gap: ESPACE.xs, paddingTop: ESPACE.s },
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

  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACE.m,
    minHeight: 48,
  },
  ligneTexte: { flex: 1, gap: 2 },
  etat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etatActif: { color: COULEURS.encre },
  voyant: { width: 8, height: 8, borderRadius: 4 },
  separateur: { height: 1, backgroundColor: COULEURS.trait, marginVertical: ESPACE.m },

  bouton: {
    minWidth: 96,
    minHeight: 44,
    paddingHorizontal: ESPACE.l,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RAYON.m,
    borderWidth: 1.5,
    borderColor: COULEURS.encre,
    backgroundColor: COULEURS.surface,
  },
  boutonPresse: { backgroundColor: COULEURS.surfaceCreuse },
  boutonDesactive: { borderColor: COULEURS.trait, backgroundColor: COULEURS.surfaceCreuse },
  boutonTexte: { fontFamily: POLICES.texteGras, fontSize: 15, color: COULEURS.encre },
  boutonTexteDesactive: { color: COULEURS.discret },
});
