import { type ReactNode, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { BarreCommandes } from './BarreCommandes';
import { SEUIL_FROID, SEUIL_HUMIDITE, SEUIL_TEMPERATURE } from './config';
import { GraphiqueTemperature, useHistorique } from './GraphiqueTemperature';
import { Icone, type NomIcone } from './Icone';
import { DELAI_CONFIRMATION_MS, type Demandes, demandesRestantes, etatAffiche } from './logique';
import { LogoMarque } from './Logo';
import { PieceIsometrique } from './PieceIsometrique';
import { COULEURS, ESPACE, POLICES, RAYON, TYPO } from './theme';
import type { Etat, Mesures, Piece } from './types';

// ---------- Verdict et conseil : ce que l'on veut savoir en premier en ouvrant l'app ----------

type EtatMesure = { texte: string; couleur: string; fond: string };

// État de chaque mesure, affiché dans sa carte.
function etatsMesures(mesures: Mesures | null): [EtatMesure, EtatMesure] {
  const attente = { texte: 'En attente', couleur: COULEURS.discret, fond: COULEURS.fond };
  if (mesures === null) return [attente, attente];
  const { temperature: t, humidite: h } = mesures;
  const temperature =
    t >= SEUIL_TEMPERATURE
      ? { texte: 'Trop chaud', couleur: COULEURS.chaud, fond: COULEURS.chaudFond }
      : t < SEUIL_FROID
        ? { texte: 'Trop froid', couleur: COULEURS.froid, fond: COULEURS.froidFond }
        : { texte: 'Confortable', couleur: COULEURS.confort, fond: COULEURS.confortFond };
  const humidite =
    h >= SEUIL_HUMIDITE
      ? { texte: 'Trop humide', couleur: COULEURS.chaud, fond: COULEURS.chaudFond }
      : { texte: 'Normale', couleur: COULEURS.confort, fond: COULEURS.confortFond };
  return [temperature, humidite];
}

// Une phrase simple : ce qui se passe, et ce que l'objet fait (mode auto) ou ce que l'on peut faire.
function conseil(mesures: Mesures | null, etat: Etat | null): string {
  if (mesures === null) return 'Dès la première mesure, Atmo vous dira si la pièce est confortable.';
  const auto = etat?.mode === 'auto';
  if (mesures.temperature >= SEUIL_TEMPERATURE)
    return auto
      ? "Il fait trop chaud : l'objet ouvre la fenêtre pour rafraîchir la pièce."
      : 'Il fait trop chaud : ouvrez la fenêtre pour rafraîchir la pièce.';
  if (mesures.temperature < SEUIL_FROID)
    return auto ? "Il fait un peu froid : l'objet allume le chauffage." : 'Il fait un peu froid : fermez la fenêtre et allumez le chauffage.';
  if (mesures.humidite >= SEUIL_HUMIDITE)
    return auto ? "L'air est humide : l'objet met la VMC en marche." : "L'air est humide : allumez la VMC pour le renouveler.";
  return 'Tout va bien : la pièce est confortable.';
}

// ---------- Petits éléments ----------

// Grand chiffre aux décimales estompées, comme un solde bancaire : « 18,5 °C ».
function Chiffre({ valeur, decimales = 1, unite, taille = 48 }: { valeur: number | null; decimales?: number; unite: string; taille?: number }) {
  if (valeur === null) return <Text style={[styles.chiffre, { fontSize: taille }]}>—</Text>;
  const [entier, decimal] = valeur.toFixed(decimales).split('.');
  return (
    <Text style={[styles.chiffre, { fontSize: taille, lineHeight: taille * 1.15 }]}>
      {entier}
      <Text style={styles.estompe}>
        {decimal ? `,${decimal}` : ''} {unite}
      </Text>
    </Text>
  );
}

// Icône dans une pastille de couleur.
function Pastille({ nom, couleur, fond, taille = 40 }: { nom: NomIcone; couleur: string; fond: string; taille?: number }) {
  return (
    <View style={[styles.pastille, { width: taille, height: taille, borderRadius: taille * 0.32, backgroundColor: fond }]}>
      <Icone nom={nom} taille={taille * 0.55} couleur={couleur} />
    </View>
  );
}

function Puce({ texte, couleur, fond, icone }: { texte: string; couleur: string; fond: string; icone?: NomIcone }) {
  return (
    <View style={[styles.puce, { backgroundColor: fond }]}>
      {icone ? <Icone nom={icone} taille={15} couleur={couleur} /> : <View style={[styles.puceVoyant, { backgroundColor: couleur }]} />}
      <Text style={[styles.puceTexte, { color: couleur }]}>{texte}</Text>
    </View>
  );
}

// Petite carte d'information : pastille, libellé, valeur.
function Carte({ icone, couleur, fond, libelle, children }: { icone: NomIcone; couleur: string; fond: string; libelle: string; children: ReactNode }) {
  return (
    <View style={styles.carte}>
      <Pastille nom={icone} couleur={couleur} fond={fond} taille={36} />
      <Text style={styles.carteLibelle}>{libelle}</Text>
      {children}
    </View>
  );
}

// Carte bleue en dégradé, comme la carte « insight » de la maquette.
function CarteConseil({ texte }: { texte: string }) {
  return (
    <View style={styles.conseil}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="conseil" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={COULEURS.conseil} />
            <Stop offset="1" stopColor={COULEURS.conseilClair} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#conseil)" />
      </Svg>
      <View style={styles.conseilIcone}>
        <Icone nom="conseil" taille={22} couleur="#FFFFFF" />
      </View>
      <Text style={styles.conseilTexte}>{texte}</Text>
      <Text style={styles.conseilSource}>Conseil Atmo</Text>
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
  const statut =
    piece.source === 'demo'
      ? 'Données factices'
      : piece.broker === 'reconnexion'
        ? `${piece.source === 'api' ? 'API' : 'Broker'} injoignable`
        : piece.objet === 'hors_ligne'
          ? 'Objet hors ligne'
          : null;
  const derniere = recuA ? `dernière mesure à ${recuA.toLocaleTimeString('fr-FR')}` : 'en attente de la première mesure';
  const sousTitre = statut ? `${statut} · ${derniere}` : derniere.charAt(0).toUpperCase() + derniere.slice(1);
  const [etatT, etatH] = etatsMesures(mesures);

  return (
    <SafeAreaView style={styles.ecran} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.contenu}>
        {/* En-tête : logo et salutation (l'état de la connexion est dans le sous-titre) */}
        <View style={styles.entete}>
          <LogoMarque taille={40} />
          <View style={styles.salutation}>
            <Text style={styles.bonjour} accessibilityRole="header">
              Bonjour !
            </Text>
            <Text style={TYPO.detail} numberOfLines={1}>
              {sousTitre}
            </Text>
          </View>
        </View>

        {/* Les deux mesures, chacune dans sa carte */}
        <View style={styles.cartes}>
          <Carte icone="temperature" couleur="#FFFFFF" fond={COULEURS.chauffage} libelle="Température">
            <Chiffre valeur={mesures?.temperature ?? null} unite="°C" taille={30} />
            <Puce texte={etatT.texte} couleur={etatT.couleur} fond={etatT.fond} />
          </Carte>
          <Carte icone="humidite" couleur="#FFFFFF" fond={COULEURS.fenetre} libelle="Humidité">
            <Chiffre valeur={mesures?.humidite ?? null} unite="%" taille={30} />
            <Puce texte={etatH.texte} couleur={etatH.couleur} fond={etatH.fond} />
          </Carte>
        </View>

        {/* La pièce en 3D */}
        <View style={styles.panneauVue}>
          <PieceIsometrique mesures={mesures} etat={etat} />
        </View>

        <CarteConseil texte={conseil(mesures, etat)} />

        <View style={styles.section}>
          <Text style={TYPO.section}>Historique</Text>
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
  contenu: { padding: ESPACE.l + 4, paddingBottom: ESPACE.xl, gap: ESPACE.xl - 2 },

  entete: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, paddingTop: ESPACE.s },
  salutation: { flex: 1, gap: 1 },
  bonjour: { fontFamily: POLICES.texteGras, fontSize: 18, color: COULEURS.encre },

  chiffre: { fontFamily: POLICES.chiffreGras, color: COULEURS.encre, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  estompe: { color: COULEURS.estompe },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, marginTop: 6 },
  puceVoyant: { width: 8, height: 8, borderRadius: 4 },
  puceTexte: { fontFamily: POLICES.texteGras, fontSize: 13 },

  cartes: { flexDirection: 'row', gap: ESPACE.m },
  carte: { flex: 1, alignItems: 'flex-start', backgroundColor: COULEURS.surface, borderRadius: RAYON.m + 4, padding: ESPACE.m + 2, gap: ESPACE.xs },
  pastille: { alignItems: 'center', justifyContent: 'center', marginBottom: ESPACE.s },
  carteLibelle: { fontFamily: POLICES.texteMoyen, fontSize: 13, color: COULEURS.discret },

  panneau: { backgroundColor: COULEURS.surface, borderRadius: RAYON.l, padding: ESPACE.l },
  panneauVue: { backgroundColor: COULEURS.surface, borderRadius: RAYON.l, padding: ESPACE.s, overflow: 'hidden' },
  section: { gap: ESPACE.m },

  conseil: { borderRadius: RAYON.l, padding: ESPACE.l + 2, gap: ESPACE.s, overflow: 'hidden' },
  conseilIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACE.xs,
  },
  conseilTexte: { fontFamily: POLICES.texteMoyen, fontSize: 17, lineHeight: 23, color: '#FFFFFF' },
  conseilSource: { fontFamily: POLICES.texte, fontSize: 13, color: 'rgba(255, 255, 255, 0.8)' },
});
