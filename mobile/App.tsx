import { IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { API_URL, MQTT_URL } from './src/config';
import { HomeScreen } from './src/HomeScreen';
import { usePieceApi } from './src/usePieceApi';
import { usePieceFactice } from './src/usePieceFactice';
import { usePieceMqtt } from './src/usePieceMqtt';

// Source des données selon mobile/.env, choisie une fois au démarrage :
// broker MQTT (mesures, état et commandes), sinon API (mesures seules), sinon démo.
const usePiece = MQTT_URL ? usePieceMqtt : API_URL ? usePieceApi : usePieceFactice;

export default function App() {
  const piece = usePiece();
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
      <HomeScreen piece={piece} />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
