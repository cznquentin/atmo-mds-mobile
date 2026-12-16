import type { TextStyle } from 'react-native';

// Direction « maison accueillante » : fond blanc, cartes gris très clair aux coins bien arrondis,
// icônes Hugeicons dans des pastilles de couleur, grands chiffres aux décimales estompées.
// - Chaque équipement a sa couleur (chauffage orange, fenêtre bleue, VMC verte), reprise partout.
// - Tout en IBM Plex Sans ; chiffres alignés (tabular-nums) pour qu'ils ne « dansent » pas.

export const COULEURS = {
  fond: '#FFFFFF',
  surface: '#F4F5F7', // cartes posées sur le fond blanc
  surfaceCreuse: '#FFFFFF', // éléments posés sur une carte
  encre: '#15171A',
  discret: '#6B7280',
  estompe: '#A3A9B3', // décimales des grands chiffres
  trait: '#E5E7EB',
  desactive: '#C9CDD3',
  accent: '#D9502A', // radiateur, vanne chaude de la vue 3D
  accentFond: '#FBEAE3',
  chaud: '#B3261E',
  chaudFond: '#FBE9E7',
  froid: '#1565C0',
  froidFond: '#E3EEFA',
  humide: '#2B7BB9',
  humideFond: '#E4EFF7',
  confort: '#1E7D62',
  confortFond: '#E3F2EC',
  // Couleurs des équipements, de leurs pastilles d'icône et de leurs courbes
  chauffage: '#F26B2A',
  chauffageFond: '#FDEBE2',
  fenetre: '#2F80ED',
  fenetreFond: '#E3EEFD',
  vmc: '#12A66B',
  vmcFond: '#DFF5EA',
  conseil: '#2F80ED', // carte conseil, comme la carte bleue de la maquette
  conseilClair: '#5AA2F5',
};

// Une seule échelle d'espacement, appliquée partout.
export const ESPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

// Petite échelle de rayons : étiquettes, boutons, panneaux.
export const RAYON = { s: 8, m: 14, l: 22 } as const;

// Noms enregistrés par useFonts dans App.tsx. Une famille par graisse : sur Android,
// fontWeight ne sélectionne pas la graisse d'une police personnalisée.
export const POLICES = {
  texte: 'IBMPlexSans_400Regular',
  texteMoyen: 'IBMPlexSans_500Medium',
  texteGras: 'IBMPlexSans_600SemiBold',
  chiffre: 'IBMPlexSans_500Medium',
  chiffreGras: 'IBMPlexSans_600SemiBold',
};

export const TYPO = {
  titre: { fontFamily: POLICES.texteGras, fontSize: 26, color: COULEURS.encre, letterSpacing: -0.3 },
  etiquette: { fontFamily: POLICES.texteMoyen, fontSize: 13, color: COULEURS.discret },
  section: { fontFamily: POLICES.texteGras, fontSize: 18, color: COULEURS.encre, letterSpacing: -0.2 },
  nom: { fontFamily: POLICES.texteGras, fontSize: 16, color: COULEURS.encre },
  corps: { fontFamily: POLICES.texte, fontSize: 14, color: COULEURS.encre },
  detail: { fontFamily: POLICES.texte, fontSize: 13, color: COULEURS.discret },
  valeur: { fontFamily: POLICES.chiffreGras, fontSize: 40, color: COULEURS.encre, letterSpacing: -1, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;
