import { IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { API_URL, MQTT_URL } from './src/config';
import { EcranConnexion } from './src/EcranConnexion';
import { HomeScreen } from './src/HomeScreen';
import { effacerIdentifiants, enregistrerIdentifiants, lireIdentifiants } from './src/identifiants';
import type { Identifiants } from './src/types';
import { usePieceApi } from './src/usePieceApi';
import { usePieceFactice } from './src/usePieceFactice';
import { usePieceMqtt } from './src/usePieceMqtt';

// Sans broker : API (mesures seules), sinon démo. Aucun compte à saisir.
const usePieceSansCompte = API_URL ? usePieceApi : usePieceFactice;

function PieceSansCompte() {
  return <HomeScreen piece={usePieceSansCompte()} />;
}

// Avec un compte : le broker l'accepte (on l'enregistre) ou le refuse (retour à la saisie).
function PieceMqtt({ identifiants, onRefus }: { identifiants: Identifiants; onRefus: () => void }) {
  const piece = usePieceMqtt(identifiants);

  useEffect(() => {
    if (piece.broker === 'connecte') enregistrerIdentifiants(identifiants).catch(() => {});
    if (piece.broker === 'refuse') onRefus();
  }, [piece.broker, identifiants, onRefus]);

  return <HomeScreen piece={piece} />;
}

// Broker défini dans mobile/.env : compte « app » saisi au premier lancement, puis relu au démarrage.
function AppMqtt() {
  // undefined : lecture du stockage sécurisé en cours ; null : rien d'enregistré.
  const [identifiants, setIdentifiants] = useState<Identifiants | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    lireIdentifiants()
      .then(setIdentifiants)
      .catch(() => setIdentifiants(null));
  }, []);

  const [onRefus] = useState(() => () => {
    effacerIdentifiants().catch(() => {});
    setErreur('Compte ou mot de passe refusé par le broker.');
    setIdentifiants(null);
  });

  if (identifiants === undefined) return null;
  if (identifiants === null) {
    return (
      <EcranConnexion
        erreur={erreur}
        onValider={(saisis) => {
          setErreur(null);
          setIdentifiants(saisis);
        }}
      />
    );
  }
  return <PieceMqtt identifiants={identifiants} onRefus={onRefus} />;
}

export default function App() {
  // Polices embarquées dans l'app (pas de réseau) : le chargement est quasi immédiat.
  // En cas d'erreur, on affiche quand même l'écran avec la police système.
  const [policesChargees, erreurPolices] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });

  if (!policesChargees && !erreurPolices) return null;

  return (
    <SafeAreaProvider>
      {MQTT_URL ? <AppMqtt /> : <PieceSansCompte />}
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
