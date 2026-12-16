import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import type { Etat, Mode, Piece } from './types';

// Barre fixe en bas de l'écran : on agit sur la pièce sans faire défiler.

type Props = {
  piece: Piece;
  etat: Etat | null; // état affiché (avec les commandes pas encore confirmées)
  injoignable: boolean;
  demander: <K extends keyof Etat>(cle: K, valeur: Etat[K]) => void;
};

// ---------- Icônes (24 × 24, trait) ----------

function IconeFenetre({ couleur, ouverte }: { couleur: string; ouverte: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8}>
      <Rect x={3} y={3} width={18} height={18} rx={2} />
      <Line x1={3} y1={12} x2={21} y2={12} />
      {ouverte ? <Path d="M12 3 L16 6 L16 21 L12 21" strokeLinejoin="round" /> : <Line x1={12} y1={3} x2={12} y2={21} />}
    </Svg>
  );
}

function IconeVmc({ couleur }: { couleur: string }) {
  const pale = 'M12 12 C11 7 13 4 15.5 5 C17.5 6 16 10 12 12 Z';
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8}>
      <Circle cx={12} cy={12} r={10} />
      <G strokeLinejoin="round">
        <Path d={pale} />
        <Path d={pale} transform="rotate(120 12 12)" />
        <Path d={pale} transform="rotate(240 12 12)" />
      </G>
    </Svg>
  );
}

function IconeChauffage({ couleur }: { couleur: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8}>
      {[4, 9, 14, 19].map((x) => (
        <Rect key={x} x={x - 1.5} y={4} width={3} height={14} rx={1.5} />
      ))}
      <Line x1={3} y1={21} x2={21} y2={21} strokeLinecap="round" />
    </Svg>
  );
}

// ---------- Tuile d'un équipement ----------

type TuileProps = {
  nom: string;
  etat: string;
  actif: boolean | null; // null : état inconnu
  action: string; // pour les lecteurs d'écran, ex. « Ouvrir »
  desactive: boolean;
  icone: (couleur: string) => ReactNode;
  onPress: () => void;
};

function Tuile({ nom, etat, actif, action, desactive, icone, onPress }: TuileProps) {
  const couleur = actif ? COULEURS.accent : COULEURS.discret;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nom}, ${etat}. ${action}`}
      accessibilityState={{ disabled: desactive, checked: actif ?? undefined }}
      disabled={desactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tuile,
        actif && styles.tuileActive,
        desactive && styles.tuileDesactivee,
        pressed && styles.tuilePressee,
      ]}
    >
      {icone(couleur)}
      <Text style={styles.tuileNom}>{nom}</Text>
      <Text style={[styles.tuileEtat, actif && { color: COULEURS.accent }]} numberOfLines={1}>
        {etat}
      </Text>
    </Pressable>
  );
}

// ---------- Choix du mode ----------

function ChoixMode({ mode, desactive, onChoisir }: { mode: Mode | null; desactive: boolean; onChoisir: (m: Mode) => void }) {
  const options: { valeur: Mode; libelle: string }[] = [
    { valeur: 'auto', libelle: 'Auto' },
    { valeur: 'manuel', libelle: 'Manuel' },
  ];
  return (
    <View style={[styles.segments, desactive && styles.tuileDesactivee]} accessibilityRole="radiogroup">
      {options.map(({ valeur, libelle }) => {
        const choisi = mode === valeur;
        return (
          <Pressable
            key={valeur}
            accessibilityRole="radio"
            accessibilityLabel={`Mode ${libelle}`}
            accessibilityState={{ selected: choisi, disabled: desactive }}
            disabled={desactive || choisi}
            onPress={() => onChoisir(valeur)}
            style={[styles.segment, choisi && styles.segmentChoisi]}
          >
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
          <Text style={TYPO.etiquette}>Commandes</Text>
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
          icone={(c) => <IconeFenetre couleur={c} ouverte={fenetreOuverte} />}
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
          icone={(c) => <IconeVmc couleur={c} />}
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
          icone={(c) => <IconeChauffage couleur={c} />}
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
    backgroundColor: COULEURS.surface,
    borderTopWidth: 1,
    borderTopColor: COULEURS.trait,
    paddingTop: ESPACE.m,
    paddingHorizontal: ESPACE.l,
    gap: ESPACE.m,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },

  rangeeMode: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACE.m },
  texteMode: { flex: 1, gap: 2 },

  segments: {
    flexDirection: 'row',
    backgroundColor: COULEURS.surfaceCreuse,
    borderRadius: RAYON.m,
    borderWidth: 1,
    borderColor: COULEURS.trait,
    padding: 3,
  },
  segment: { minHeight: 36, minWidth: 72, paddingHorizontal: ESPACE.m, alignItems: 'center', justifyContent: 'center', borderRadius: RAYON.s },
  segmentChoisi: { backgroundColor: COULEURS.encre },
  segmentTexte: { fontFamily: POLICES.texteMoyen, fontSize: 14, color: COULEURS.discret },
  segmentTexteChoisi: { fontFamily: POLICES.texteGras, color: COULEURS.surface },

  tuiles: { flexDirection: 'row', gap: ESPACE.s },
  tuile: {
    flex: 1,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: ESPACE.s,
    paddingHorizontal: ESPACE.xs,
    borderRadius: RAYON.m,
    borderWidth: 1.5,
    borderColor: COULEURS.trait,
    backgroundColor: COULEURS.surfaceCreuse,
  },
  tuileActive: { borderColor: COULEURS.accent, backgroundColor: COULEURS.accentFond },
  tuileDesactivee: { opacity: 0.5 },
  tuilePressee: { transform: [{ scale: 0.97 }] },
  tuileNom: { fontFamily: POLICES.texteGras, fontSize: 13, color: COULEURS.encre, marginTop: 4 },
  tuileEtat: { fontFamily: POLICES.texte, fontSize: 12, color: COULEURS.discret },
});
