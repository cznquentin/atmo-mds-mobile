import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from './Logo';
import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import type { Identifiants } from './types';

type Props = {
  erreur: string | null; // message à afficher après un refus du broker
  onValider: (identifiants: Identifiants) => void;
};

// Premier lancement : compte MQTT de l'app (« app »), fourni par Raphaël.
// Les identifiants ne sont enregistrés qu'une fois acceptés par le broker (voir App.tsx).
export function EcranConnexion({ erreur, onValider }: Props) {
  const [utilisateur, setUtilisateur] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const complet = utilisateur.trim() !== '' && motDePasse !== '';

  const valider = () => {
    if (complet) onValider({ utilisateur: utilisateur.trim(), motDePasse });
  };

  return (
    <SafeAreaView style={styles.ecran}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.centre}>
        <View style={styles.panneau}>
          <View style={styles.marque}>
            <Logo taille={36} />
          </View>
          <Text style={TYPO.titre} accessibilityRole="header">
            Connexion au broker
          </Text>
          <Text style={TYPO.detail}>
            Saisis le compte de l'application. Il reste enregistré de façon sécurisée sur ce téléphone.
          </Text>

          <View style={styles.champ}>
            <Text style={TYPO.etiquette}>Compte</Text>
            <TextInput
              style={styles.saisie}
              value={utilisateur}
              onChangeText={setUtilisateur}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              accessibilityLabel="Compte"
            />
          </View>

          <View style={styles.champ}>
            <Text style={TYPO.etiquette}>Mot de passe</Text>
            <TextInput
              style={styles.saisie}
              value={motDePasse}
              onChangeText={setMotDePasse}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={valider}
              accessibilityLabel="Mot de passe"
            />
          </View>

          {erreur && (
            <Text style={styles.erreur} accessibilityRole="alert">
              {erreur}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !complet }}
            disabled={!complet}
            onPress={valider}
            style={({ pressed }) => [styles.bouton, !complet && styles.boutonDesactive, pressed && styles.boutonPresse]}
          >
            <Text style={[styles.boutonTexte, !complet && styles.boutonTexteDesactive]}>Se connecter</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: COULEURS.fond },
  centre: { flex: 1, justifyContent: 'center', padding: ESPACE.l },
  panneau: {
    backgroundColor: COULEURS.surface,
    borderRadius: RAYON.l,
    padding: ESPACE.xl,
    gap: ESPACE.m,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  marque: { marginBottom: ESPACE.s },
  champ: { gap: ESPACE.xs },
  saisie: {
    minHeight: 44,
    paddingHorizontal: ESPACE.m,
    borderRadius: RAYON.m,
    borderWidth: 1,
    borderColor: COULEURS.trait,
    backgroundColor: COULEURS.surfaceCreuse,
    fontFamily: POLICES.texte,
    fontSize: 16,
    color: COULEURS.encre,
  },
  erreur: {
    fontFamily: POLICES.texteMoyen,
    fontSize: 14,
    color: COULEURS.chaud,
    backgroundColor: COULEURS.chaudFond,
    borderRadius: RAYON.s,
    padding: ESPACE.s,
  },
  bouton: {
    minHeight: 44,
    marginTop: ESPACE.s,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RAYON.m,
    backgroundColor: COULEURS.encre,
  },
  boutonPresse: { opacity: 0.8 },
  boutonDesactive: { backgroundColor: COULEURS.desactive },
  boutonTexte: { fontFamily: POLICES.texteGras, fontSize: 15, color: COULEURS.surface },
  boutonTexteDesactive: { color: COULEURS.discret },
});
