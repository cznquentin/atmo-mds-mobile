import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icone, type NomIcone } from './Icone';
import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import type { Etat, Mode, Piece } from './types';

// Barre fixe en bas de l'écran : on agit sur la pièce sans faire défiler.

type Props = {
  piece: Piece;
  etat: Etat | null; // état affiché (avec les commandes pas encore confirmées)
  injoignable: boolean;
  demander: <K extends keyof Etat>(cle: K, valeur: Etat[K]) => void;
};

// ---------- Tuile d'un équipement ----------

type TuileProps = {
  nom: string;
  etat: string;
  actif: boolean | null; // null : état inconnu
  action: string; // pour les lecteurs d'écran, ex. « Ouvrir »
  desactive: boolean;
  icone: NomIcone;
  couleur: string; // couleur de l'équipement, quand il est en marche
  fond: string;
  onPress: () => void;
};

// En marche : pastille pleine de la couleur de l'équipement, icône blanche. À l'arrêt : pastille blanche.
function Tuile({ nom, etat, actif, action, desactive, icone, couleur, fond, onPress }: TuileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nom}, ${etat}. ${action}`}
      accessibilityState={{ disabled: desactive, checked: actif ?? undefined }}
      disabled={desactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tuile,
        actif && { backgroundColor: fond },
        desactive && styles.tuileDesactivee,
        pressed && styles.tuilePressee,
      ]}
    >
      <View style={[styles.pastille, actif && { backgroundColor: couleur }]}>
        <Icone nom={icone} taille={22} couleur={actif ? '#FFFFFF' : COULEURS.encre} />
      </View>
      <Text style={styles.tuileNom}>{nom}</Text>
      <Text style={[styles.tuileEtat, actif && { color: couleur }]} numberOfLines={1}>
        {etat}
      </Text>
    </Pressable>
  );
}

// ---------- Choix du mode ----------

// Capsule à deux choix ; la pilule noire glisse vers l'option choisie (animation native, sans JavaScript).
const LARGEUR_SEGMENT = 104;
const OPTIONS: { valeur: Mode; libelle: string }[] = [
  { valeur: 'auto', libelle: 'Auto' },
  { valeur: 'manuel', libelle: 'Manuel' },
];

function ChoixMode({ mode, desactive, onChoisir }: { mode: Mode | null; desactive: boolean; onChoisir: (m: Mode) => void }) {
  const position = useRef(new Animated.Value(mode === 'manuel' ? 1 : 0)).current;
  useEffect(() => {
    if (mode === null) return;
    Animated.spring(position, {
      toValue: mode === 'manuel' ? 1 : 0,
      useNativeDriver: Platform.OS !== 'web',
      speed: 18,
      bounciness: 6,
    }).start();
  }, [mode, position]);

  return (
    <View style={[styles.segments, desactive && styles.tuileDesactivee]} accessibilityRole="radiogroup">
      {mode !== null && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pilule,
            { transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, LARGEUR_SEGMENT] }) }] },
          ]}
        />
      )}
      {OPTIONS.map(({ valeur, libelle }) => {
        const choisi = mode === valeur;
        return (
          <Pressable
            key={valeur}
            accessibilityRole="radio"
            accessibilityLabel={`Mode ${libelle}`}
            accessibilityState={{ selected: choisi, disabled: desactive }}
            disabled={desactive || choisi}
            onPress={() => onChoisir(valeur)}
            style={styles.segment}
          >
            <Icone nom={valeur} taille={16} couleur={choisi ? '#FFFFFF' : COULEURS.discret} />
            <Text style={[styles.segmentTexte, choisi && styles.segmentTexteChoisi]}>{libelle}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Barre ----------

export function BarreCommandes({ piece, etat, injoignable, demander }: Props) {
  const insets = useSafeAreaInsets();
  const auto = etat?.mode === 'auto';
  const fenetreOuverte = etat?.fenetre === 'ouverte';
  const vmcAllumee = etat?.vmc === 'allumee';
  const chauffageAllume = etat?.chauffage === 'allume';
  const bloquees = auto || injoignable;

  const consigne = injoignable
    ? etat === null
      ? "État de l'objet inconnu"
      : 'Objet injoignable'
    : auto
      ? "L'objet pilote seul"
      : 'Vous pilotez';

  return (
    <View style={[styles.barre, { paddingBottom: Math.max(insets.bottom, ESPACE.m) }]}>
      <View style={styles.rangeeMode}>
        <View style={styles.texteMode}>
          <Text style={TYPO.nom}>Commandes</Text>
          <Text style={TYPO.detail} numberOfLines={1}>
            {consigne}
          </Text>
        </View>
        <ChoixMode
          mode={etat?.mode ?? null}
          desactive={injoignable}
          onChoisir={(mode) => {
            demander('mode', mode);
            piece.changerMode(mode);
          }}
        />
      </View>

      <View style={styles.tuiles}>
        <Tuile
          nom="Fenêtre"
          etat={etat ? (fenetreOuverte ? 'Ouverte' : 'Fermée') : 'Inconnu'}
          actif={etat ? fenetreOuverte : null}
          action={fenetreOuverte ? 'Fermer' : 'Ouvrir'}
          desactive={bloquees}
          icone="fenetre"
          couleur={COULEURS.fenetre}
          fond={COULEURS.fenetreFond}
          onPress={() => {
            demander('fenetre', fenetreOuverte ? 'fermee' : 'ouverte');
            piece.commanderFenetre(fenetreOuverte ? 'fermer' : 'ouvrir');
          }}
        />
        <Tuile
          nom="VMC"
          etat={etat ? (vmcAllumee ? 'Allumée' : 'Coupée') : 'Inconnu'}
          actif={etat ? vmcAllumee : null}
          action={vmcAllumee ? 'Couper' : 'Allumer'}
          desactive={bloquees}
          icone="vmc"
          couleur={COULEURS.vmc}
          fond={COULEURS.vmcFond}
          onPress={() => {
            demander('vmc', vmcAllumee ? 'coupee' : 'allumee');
            piece.commanderVmc(vmcAllumee ? 'couper' : 'allumer');
          }}
        />
        <Tuile
          nom="Chauffage"
          etat={!etat ? 'Inconnu' : chauffageAllume ? 'Allumé' : fenetreOuverte ? 'Fenêtre ouverte' : 'Éteint'}
          actif={etat ? chauffageAllume : null}
          action={chauffageAllume ? 'Éteindre' : 'Allumer'}
          // On ne chauffe pas fenêtre ouverte (l'éteindre reste possible).
          desactive={bloquees || (fenetreOuverte && !chauffageAllume)}
          icone="chauffage"
          couleur={COULEURS.chauffage}
          fond={COULEURS.chauffageFond}
          onPress={() => {
            demander('chauffage', chauffageAllume ? 'eteint' : 'allume');
            piece.commanderChauffage(chauffageAllume ? 'eteindre' : 'allumer');
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barre: {
    backgroundColor: COULEURS.fond,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: ESPACE.l,
    paddingHorizontal: ESPACE.l,
    gap: ESPACE.m + 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },

  rangeeMode: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACE.m },
  texteMode: { flex: 1, gap: 1 },

  // Choix du mode : capsule grise, l'option choisie en noir
  segments: { flexDirection: 'row', backgroundColor: COULEURS.surface, borderRadius: 999, padding: 4 },
  segment: {
    flexDirection: 'row',
    gap: 6,
    width: LARGEUR_SEGMENT,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  // Pilule noire sous l'option choisie, déplacée par l'animation
  pilule: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    width: LARGEUR_SEGMENT,
    borderRadius: 999,
    backgroundColor: COULEURS.encre,
  },
  segmentTexte: { fontFamily: POLICES.texteMoyen, fontSize: 14, color: COULEURS.discret },
  segmentTexteChoisi: { fontFamily: POLICES.texteGras, color: '#FFFFFF' },

  tuiles: { flexDirection: 'row', gap: ESPACE.s + 2 },
  tuile: {
    flex: 1,
    minHeight: 104,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: ESPACE.m,
    paddingHorizontal: ESPACE.xs,
    borderRadius: RAYON.l - 2,
    backgroundColor: COULEURS.surface,
  },
  pastille: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACE.s,
  },
  tuileDesactivee: { opacity: 0.45 },
  tuilePressee: { transform: [{ scale: 0.96 }] },
  tuileNom: { fontFamily: POLICES.texteGras, fontSize: 14, color: COULEURS.encre },
  tuileEtat: { fontFamily: POLICES.texteMoyen, fontSize: 12, color: COULEURS.discret },
});
