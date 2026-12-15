import type { TextStyle } from 'react-native';

// Direction « instrument / thermostat » : l'app pilote un objet physique, elle se lit comme un cadran.
// - Neutres froids et quasi blancs (pas de crème) : la vue 3D et les données portent la couleur.
// - Un seul accent, l'orange du radiateur de la vue 3D : c'est l'équipement que l'on commande.
// - Chiffres en IBM Plex Mono (chasse fixe, les valeurs ne « dansent » pas à chaque mesure),
//   texte en IBM Plex Sans, de la même famille, dessinée pour l'outillage technique.

export const COULEURS = {
  fond: '#EEF0EF',
  surface: '#FFFFFF',
  surfaceCreuse: '#F6F7F7',
  encre: '#141816',
  discret: '#5C6562',
  trait: '#D9DDDB',
  desactive: '#C8CECC',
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
};

// Une seule échelle d'espacement, appliquée partout.
export const ESPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

// Petite échelle de rayons : étiquettes, boutons, panneaux.
export const RAYON = { s: 6, m: 10, l: 14 } as const;

// Noms enregistrés par useFonts dans App.tsx. Une famille par graisse : sur Android,
// fontWeight ne sélectionne pas la graisse d'une police personnalisée.
export const POLICES = {
  texte: 'IBMPlexSans_400Regular',
  texteMoyen: 'IBMPlexSans_500Medium',
  texteGras: 'IBMPlexSans_600SemiBold',
  chiffre: 'IBMPlexMono_500Medium',
  chiffreGras: 'IBMPlexMono_600SemiBold',
};

export const TYPO = {
  titre: { fontFamily: POLICES.texteGras, fontSize: 26, color: COULEURS.encre, letterSpacing: -0.3 },
  etiquette: {
    fontFamily: POLICES.chiffre,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COULEURS.discret,
  },
  nom: { fontFamily: POLICES.texteGras, fontSize: 16, color: COULEURS.encre },
  corps: { fontFamily: POLICES.texte, fontSize: 14, color: COULEURS.encre },
  detail: { fontFamily: POLICES.texte, fontSize: 13, color: COULEURS.discret },
  valeur: { fontFamily: POLICES.chiffreGras, fontSize: 40, color: COULEURS.encre, letterSpacing: -1 },
} satisfies Record<string, TextStyle>;
