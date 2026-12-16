import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { COULEURS, POLICES } from './theme';

// Logo Atmo : un cadran de thermostat (l'objet que l'on pilote) avec un souffle d'air au centre.
// Même tracé que les icônes de l'app (assets/icon.png…) : le modifier ici et là ensemble.
export const TRACE_LOGO = {
  cadran: 'M20.69 45.31 A16 16 0 1 1 43.31 45.31', // 270°, ouvert en bas
  aiguille: 'M20.69 45.31 A16 16 0 0 1 40 20.14', // part réglée du cadran
  souffle: 'M23.5 35 q4.25 -4.5 8.5 0 t8.5 0',
};

export function LogoMarque({ taille = 32 }: { taille?: number }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 64 64">
      <Rect width={64} height={64} rx={16} fill={COULEURS.encre} />
      <Path d={TRACE_LOGO.cadran} stroke="#FFFFFF" strokeOpacity={0.25} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={TRACE_LOGO.aiguille} stroke={COULEURS.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={TRACE_LOGO.souffle} stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

// Marque et nom côte à côte, pour l'en-tête des écrans.
export function Logo({ taille = 32 }: { taille?: number }) {
  return (
    <View style={styles.logo} accessible accessibilityRole="image" accessibilityLabel="Atmo">
      <LogoMarque taille={taille} />
      <Text style={[styles.nom, { fontSize: taille * 0.75 }]}>atmo</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nom: { fontFamily: POLICES.texteGras, color: COULEURS.encre, letterSpacing: -0.6, includeFontPadding: false },
});
