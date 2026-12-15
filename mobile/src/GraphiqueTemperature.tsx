import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { SEUIL_FROID, SEUIL_HUMIDITE, SEUIL_TEMPERATURE } from './config';
import type { Etat, Mesures } from './types';
import { COULEURS, POLICES, RAYON } from './theme';

// ---------- Historique ----------
export type Point = { t: number; temperature: number; humidite: number; chauffage: boolean; fenetre: boolean; vmc: boolean };

const MAX_POINTS = 300; // 10 min en démo (2 s), 50 min avec l'objet (10 s)

// Garde les dernières mesures en mémoire, avec l'état des équipements au même instant.
// ponytail: mémoire seulement, l'historique repart à zéro au redémarrage ; lire l'API du back-end si besoin de plus.
export function useHistorique(mesures: Mesures | null, recuA: Date | null, etat: Etat | null): Point[] {
  const [points, setPoints] = useState<Point[]>([]);
  const t = recuA?.getTime() ?? null;
  useEffect(() => {
    if (t === null || mesures === null) return;
    setPoints((p) => {
      if (p.length && p[p.length - 1].t === t) return p;
      const point: Point = {
        t,
        temperature: mesures.temperature,
        humidite: mesures.humidite,
        chauffage: etat?.chauffage === 'allume',
        fenetre: etat?.fenetre === 'ouverte',
        vmc: etat?.vmc === 'allumee',
      };
      return [...p, point].slice(-MAX_POINTS);
    });
    // Un point par mesure reçue : seul l'horodatage déclenche l'ajout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  return points;
}

// ---------- Couleurs ----------
const C = {
  texte: COULEURS.encre,
  discret: COULEURS.discret,
  grille: '#E6E9E8',
  fond: COULEURS.surfaceCreuse,
  trait: COULEURS.trait,
  froid: '#1565C0',
  chaud: '#B3261E',
  humidite: '#2B7BB9',
  confort: '#1E7D62',
  // Validées (scripts dataviz) : séparables pour les daltoniens, chaque ligne porte aussi son nom.
  chauffage: '#E8710A',
  fenetre: '#3B82C4',
  vmc: '#10A37F',
};

// Fond uni. La courbe est verte ; elle ne change de couleur qu'à partir du moment où elle dépasse un seuil,
// et seulement sur la partie qui le dépasse : rouge au-dessus du seuil haut, bleu sous le seuil bas. Sans transition.
// Bandes du haut vers le bas : [valeur minimale de la bande, couleur].
const BANDES_T: [number, string][] = [
  [SEUIL_TEMPERATURE, C.chaud],
  [SEUIL_FROID, C.confort],
  [-Infinity, C.froid],
];
const BANDES_H: [number, string][] = [
  [SEUIL_HUMIDITE, C.chaud],
  [-Infinity, C.confort],
];
const couleurBande = (bandes: [number, string][], v: number) => (bandes.find(([min]) => v >= min) ?? bandes[bandes.length - 1])[1];
const couleurTemperature = (v: number) => couleurBande(BANDES_T, v);
const couleurHumidite = (v: number) => couleurBande(BANDES_H, v);

// ---------- Géométrie ----------
// Sur le web, le texte SVG retomberait sur une police à empattements.
// Sans (pas mono) : les libellés d'axe tiennent dans la marge gauche du graphique.
const POLICE = POLICES.texte;
// Domaines fixes des axes : l'échelle ne bouge pas, quelles que soient les mesures.
const T_MIN = -15; // °C
const T_MAX = 50; // °C
const H_MIN = 0; // %
const H_MAX = 100; // %
const MARGE = { gauche: 36, droite: 18 }; // la marge de droite laisse la place au point de la dernière mesure
const Y_T = 14; // haut de la courbe de température
const H_T = 170;
const Y_H = Y_T + H_T + 40; // haut de la courbe d'humidité
const H_H = 80;
const Y_E = Y_H + H_H + 34; // haut des lignes d'équipements
const H_BANDE = 14;
const ECART_BANDE = 6;
const EQUIPEMENTS = [
  { cle: 'chauffage', nom: 'Chauffage', court: 'Chauf.', on: 'allumé', off: 'éteint', couleur: C.chauffage },
  { cle: 'fenetre', nom: 'Fenêtre', court: 'Fen.', on: 'ouverte', off: 'fermée', couleur: C.fenetre },
  { cle: 'vmc', nom: 'VMC', court: 'VMC', on: 'allumée', off: 'coupée', couleur: C.vmc },
] as const;
type CleEquipement = (typeof EQUIPEMENTS)[number]['cle'];
const H_TOTAL = Y_E + EQUIPEMENTS.length * (H_BANDE + ECART_BANDE) + 4;

const PERIODES = [
  { nom: '1 min', ms: 60_000 },
  { nom: '5 min', ms: 300_000 },
  { nom: 'Tout', ms: Infinity },
] as const;

const heure = (t: number) => new Date(t).toLocaleTimeString('fr-FR');
const heureCourte = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const borner = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Pentes de la courbe lisse (interpolation monotone) : écarts en x et pente en chaque point.
function pentes(p: [number, number][]): { dx: number[]; t: number[] } {
  const n = p.length;
  const dx = p.slice(1).map((q, i) => q[0] - p[i][0]);
  const m = p.slice(1).map((q, i) => (dx[i] ? (q[1] - p[i][1]) / dx[i] : 0)); // pentes entre points
  const t = [m[0], ...m.slice(1).map((v, i) => (m[i] * v <= 0 ? 0 : (m[i] + v) / 2)), m[n - 2]]; // pentes aux points
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const [a, b] = [t[i] / m[i], t[i + 1] / m[i]];
    const s = a * a + b * b;
    if (s > 9) {
      t[i] = (3 / Math.sqrt(s)) * a * m[i];
      t[i + 1] = (3 / Math.sqrt(s)) * b * m[i];
    }
  }
  return { dx, t };
}

// Points de la même courbe, échantillonnés finement : sert à repérer où elle franchit un seuil.
function echantillons(p: [number, number][], pas = 8): [number, number][] {
  const n = p.length;
  const sortie: [number, number][] = [p[0]];
  const { dx, t } = n < 3 ? { dx: [], t: [] } : pentes(p);
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = p[i];
    const [x3, y3] = p[i + 1];
    const h = n < 3 ? 0 : dx[i] / 3;
    const [x1, y1] = [x0 + h, n < 3 ? y0 : y0 + t[i] * h];
    const [x2, y2] = [x3 - h, n < 3 ? y3 : y3 - t[i + 1] * h];
    for (let k = 1; k <= pas; k++) {
      const u = k / pas;
      const v = 1 - u;
      if (n < 3) sortie.push([x0 + (x3 - x0) * u, y0 + (y3 - y0) * u]);
      else sortie.push([v ** 3 * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3, v ** 3 * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3]);
    }
  }
  return sortie;
}

// Dégradé horizontal à bords nets : sous chaque portion de la courbe, la couleur de cette portion.
// Le changement se fait à l'abscisse exacte où la courbe franchit le seuil (interpolation entre deux échantillons).
function arretsSousCourbe(
  ech: [number, number][],
  valeur: (py: number) => number,
  bandes: [number, string][],
  x0: number,
  largeur: number,
): [number, string][] {
  const arrets: [number, string][] = [];
  const offset = (px: number) => Math.min(1, Math.max(0, (px - x0) / largeur));
  let debut = ech[0][0];
  let couleur = couleurBande(bandes, valeur(ech[0][1]));
  for (let i = 1; i < ech.length; i++) {
    const [xa, ya] = ech[i - 1];
    const [xb, yb] = ech[i];
    const [va, vb] = [valeur(ya), valeur(yb)];
    const suivante = couleurBande(bandes, vb);
    if (suivante === couleur) continue;
    const seuil = bandes.map(([min]) => min).find((s) => Number.isFinite(s) && s > Math.min(va, vb) && s <= Math.max(va, vb)) ?? vb;
    const xc = va === vb ? xb : xa + ((seuil - va) / (vb - va)) * (xb - xa);
    arrets.push([offset(debut), couleur], [offset(xc), couleur]);
    debut = xc;
    couleur = suivante;
  }
  arrets.push([offset(debut), couleur], [offset(ech[ech.length - 1][0]), couleur]);
  return arrets;
}

// Courbe lisse passant par tous les points (interpolation monotone) : elle ne dépasse jamais les mesures.
function courbe(p: [number, number][]): string {
  const n = p.length;
  const pt = ([px, py]: [number, number]) => `${px.toFixed(1)},${py.toFixed(1)}`;
  if (n < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${pt(q)}`).join(' ');
  const { dx, t } = pentes(p);
  let d = `M${pt(p[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pt([p[i][0] + h, p[i][1] + t[i] * h])} ${pt([p[i + 1][0] - h, p[i + 1][1] - t[i + 1] * h])} ${pt(p[i + 1])}`;
  }
  return d;
}

// Périodes continues où un équipement est actif, en ms : [début, fin]. Un point actif vaut jusqu'au suivant.
function plages(points: Point[], cle: CleEquipement): [number, number][] {
  const liste: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    if (!points[i][cle]) continue;
    const dernier = liste[liste.length - 1];
    if (dernier && dernier[1] === points[i].t) dernier[1] = points[i + 1].t;
    else liste.push([points[i].t, points[i + 1].t]);
  }
  return liste;
}

// Graduations « rondes » couvrant le domaine.
function graduations(min: number, max: number, nbMax = 5): number[] {
  const pas = [0.5, 1, 2, 5, 10, 20, 25, 50].find((p) => (max - min) / p <= nbMax) ?? 50;
  const liste: number[] = [];
  for (let v = Math.ceil(min / pas) * pas; v <= max + 1e-9; v += pas) liste.push(Math.round(v * 10) / 10);
  return liste;
}

// Pente par moindres carrés, en °C par minute.
function tendance(points: Point[]): number {
  const n = points.length;
  if (n < 3) return 0;
  const t0 = points[0].t;
  const xs = points.map((p) => (p.t - t0) / 60_000);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = points.reduce((a, p) => a + p.temperature, 0) / n;
  let num = 0;
  let den = 0;
  points.forEach((p, i) => {
    num += (xs[i] - mx) * (p.temperature - my);
    den += (xs[i] - mx) ** 2;
  });
  return den ? num / den : 0;
}

type Evenement = { t: number; i: number; cle: CleEquipement; actif: boolean };

function evenements(points: Point[]): Evenement[] {
  const liste: Evenement[] = [];
  for (let i = 1; i < points.length; i++) {
    for (const { cle } of EQUIPEMENTS) {
      if (points[i][cle] !== points[i - 1][cle]) liste.push({ t: points[i].t, i, cle, actif: points[i][cle] });
    }
  }
  return liste;
}

// ---------- Indicateur ----------
function Indicateur({ libelle, valeur, detail, couleur }: { libelle: string; valeur: string; detail?: string; couleur: string }) {
  return (
    <View style={styles.indicateur}>
      <View style={styles.indicateurTete}>
        <View style={[styles.pastille, { backgroundColor: couleur }]} />
        <Text style={styles.indicateurLibelle}>{libelle}</Text>
      </View>
      <Text style={styles.indicateurValeur}>{valeur}</Text>
      {detail ? <Text style={styles.indicateurDetail}>{detail}</Text> : null}
    </View>
  );
}

// ---------- Graphique ----------
export function GraphiqueTemperature({ points: tous }: { points: Point[] }) {
  const [largeur, setLargeur] = useState(0);
  const [survol, setSurvol] = useState<number | null>(null);
  const [periode, setPeriode] = useState<number>(PERIODES[1].ms);

  if (tous.length < 2) {
    return <Text style={styles.vide}>Le graphique apparaît après deux mesures.</Text>;
  }

  const fin = tous[tous.length - 1].t;
  const points = tous.filter((p) => p.t >= fin - periode);
  const n = points.length;
  const temps = points.map((p) => p.temperature);
  const hums = points.map((p) => p.humidite);
  const tMin = Math.min(...temps);
  const tMax = Math.max(...temps);
  const moyenne = temps.reduce((a, b) => a + b, 0) / n;
  const pente = tendance(points.slice(-15));
  const confort = Math.round((points.filter((p) => p.temperature >= SEUIL_FROID && p.temperature < SEUIL_TEMPERATURE).length / n) * 100);
  const part = (cle: CleEquipement) => Math.round((points.filter((q) => q[cle]).length / n) * 100);
  const journal = evenements(points);
  const dernier = points[n - 1];

  const [yMin, yMax, hMin, hMax] = [T_MIN, T_MAX, H_MIN, H_MAX];

  const l = Math.max(1, largeur - MARGE.gauche - MARGE.droite);
  const debut = points[0].t;
  const duree = Math.max(1, fin - debut);
  const x = (t: number) => MARGE.gauche + ((t - debut) / duree) * l;
  // Une mesure hors de l'axe (ex. 80 °C) est ramenée au bord du graphique.
  const yT = (v: number) => Y_T + ((yMax - borner(v, yMin, yMax)) / (yMax - yMin)) * H_T;
  const yH = (v: number) => Y_H + ((hMax - borner(v, hMin, hMax)) / (hMax - hMin)) * H_H;
  const valeurT = (py: number) => yMax - ((py - Y_T) / H_T) * (yMax - yMin);
  const valeurH = (py: number) => hMax - ((py - Y_H) / H_H) * (hMax - hMin);

  const ptsT = points.map((p): [number, number] => [x(p.t), yT(p.temperature)]);
  const ptsH = points.map((p): [number, number] => [x(p.t), yH(p.humidite)]);
  const traceT = courbe(ptsT);
  const traceH = courbe(ptsH);
  // Dessous de la courbe : même tracé refermé sur la base, teinté de la couleur de la portion de courbe au-dessus.
  const aireT = `${traceT} L${x(fin)},${Y_T + H_T} L${x(debut)},${Y_T + H_T} Z`;
  const aireH = `${traceH} L${x(fin)},${Y_H + H_H} L${x(debut)},${Y_H + H_H} Z`;
  const arretsAireT = arretsSousCourbe(echantillons(ptsT), valeurT, BANDES_T, MARGE.gauche, l);
  const arretsAireH = arretsSousCourbe(echantillons(ptsH), valeurH, BANDES_H, MARGE.gauche, l);
  const iMin = temps.indexOf(tMin);
  const iMax = temps.indexOf(tMax);

  const toucher = (px: number) => {
    const t = debut + ((px - MARGE.gauche) / l) * duree;
    let meilleur = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.t - t) < Math.abs(points[meilleur].t - t)) meilleur = i;
    });
    setSurvol(meilleur);
  };
  const p = survol !== null && survol < n ? points[survol] : null;
  const ticksX = [0, 1 / 3, 2 / 3, 1].map((f) => debut + f * duree);
  // Couleurs calées sur l'axe : deux arrêts de même couleur par bande, donc un changement net au niveau du seuil.
  const paliers = (bandes: [number, string][], haut: number, bas: number): [number, string][] => {
    const arrets: [number, string][] = [];
    let sommet = Infinity;
    for (const [min, couleur] of bandes) {
      const a = Math.min(sommet, haut);
      const b = Math.max(min, bas);
      if (a > b) arrets.push([(haut - a) / (haut - bas), couleur], [(haut - b) / (haut - bas), couleur]);
      sommet = min;
    }
    return arrets;
  };
  const paliersT = paliers(BANDES_T, yMax, yMin);
  const paliersH = paliers(BANDES_H, hMax, hMin);
  // Seuils tracés : uniquement les seuils hauts (fenêtre, VMC), pas les seuils de coupure.
  const seuilsT = [{ v: SEUIL_TEMPERATURE, nom: `fenêtre ≥ ${SEUIL_TEMPERATURE}°`, c: C.chaud }].filter((s) => s.v > yMin && s.v < yMax);
  const seuilsH = [{ v: SEUIL_HUMIDITE, nom: `VMC ≥ ${SEUIL_HUMIDITE} %` }].filter((s) => s.v > hMin && s.v < hMax);

  const resume =
    `Température de ${tMin.toFixed(1)} à ${tMax.toFixed(1)} °C, moyenne ${moyenne.toFixed(1)} °C, ` +
    `${confort} % du temps au confort. Humidité de ${Math.min(...hums).toFixed(0)} à ${Math.max(...hums).toFixed(0)} %. ` +
    EQUIPEMENTS.map((e) => `${e.nom} ${e.on} ${part(e.cle)} % du temps`).join(', ') +
    '.';

  // Texte d'axe : police, taille et couleur par défaut, surchargeables.
  const texte = ({ key, ...props }: ComponentProps<typeof SvgText> & { key?: number }) => (
    <SvgText key={key} fontFamily={POLICE} fontSize={10} fill={C.discret} {...props} />
  );

  // Étiquette sur fond translucide, dessinée par-dessus la courbe : lisible même quand celle-ci passe dessous.
  const etiquette = (cle: string, px: number, py: number, contenu: string) => (
    <G key={cle}>
      <Rect x={px} y={py - 10} width={contenu.length * 4.7 + 8} height={13} rx={6.5} fill="#FFFFFF" opacity={0.8} />
      {texte({ x: px + 4, y: py, fontSize: 9, children: contenu })}
    </G>
  );
  // Point de la dernière mesure, avec un halo discret.
  const pointFinal = (cx: number, cy: number, r: number, couleur: string) => (
    <G>
      <Circle cx={cx} cy={cy} r={r + 5} fill={couleur} opacity={0.18} />
      <Circle cx={cx} cy={cy} r={r} fill={couleur} stroke="#FFFFFF" strokeWidth={2} />
    </G>
  );

  return (
    <View style={styles.racine}>
      {/* Période affichée */}
      <View style={styles.periodes} accessibilityRole="radiogroup">
        {PERIODES.map((pe) => {
          const actif = periode === pe.ms;
          return (
            <Pressable
              key={pe.nom}
              accessibilityRole="radio"
              accessibilityState={{ selected: actif }}
              onPress={() => setPeriode(pe.ms)}
              style={[styles.puce, actif && styles.puceActive]}
            >
              <Text style={[styles.puceTexte, actif && styles.puceTexteActive]}>{pe.nom}</Text>
            </Pressable>
          );
        })}
        <Text style={styles.nbMesures}>{n} mesures</Text>
      </View>

      {/* Indicateurs */}
      <View style={styles.indicateurs}>
        <Indicateur libelle="Actuelle" valeur={`${dernier.temperature.toFixed(1)} °C`} couleur={couleurTemperature(dernier.temperature)} />
        <Indicateur libelle="Minimum" valeur={`${tMin.toFixed(1)} °C`} detail={heureCourte(points[iMin].t)} couleur={couleurTemperature(tMin)} />
        <Indicateur libelle="Maximum" valeur={`${tMax.toFixed(1)} °C`} detail={heureCourte(points[iMax].t)} couleur={couleurTemperature(tMax)} />
        <Indicateur libelle="Moyenne" valeur={`${moyenne.toFixed(1)} °C`} couleur={couleurTemperature(moyenne)} />
        <Indicateur
          libelle="Tendance"
          valeur={`${pente > 0.05 ? '↗' : pente < -0.05 ? '↘' : '→'} ${pente >= 0 ? '+' : ''}${pente.toFixed(2)}`}
          detail="°C par minute"
          couleur={pente > 0.05 ? C.chaud : pente < -0.05 ? C.froid : C.discret}
        />
        <Indicateur libelle="Au confort" valeur={`${confort} %`} detail={`${SEUIL_FROID}–${SEUIL_TEMPERATURE} °C`} couleur="#1E7D62" />
      </View>

      <View
        style={{ height: H_TOTAL }}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={`Graphiques de la pièce. ${resume}`}
        // Toucher ou glisser : détail du moment choisi. Un défilement vertical reprend la main.
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => toucher(e.nativeEvent.locationX)}
        onResponderMove={(e) => toucher(e.nativeEvent.locationX)}
        onResponderRelease={() => setSurvol(null)}
        onResponderTerminate={() => setSurvol(null)}
        onResponderTerminationRequest={() => true}
      >
        {largeur > 0 && (
          <Svg width={largeur} height={H_TOTAL}>
            <Defs>
              <LinearGradient id="couleurT" gradientUnits="userSpaceOnUse" x1="0" y1={Y_T} x2="0" y2={Y_T + H_T}>
                {paliersT.map(([o, c], i) => (
                  <Stop key={i} offset={o} stopColor={c} />
                ))}
              </LinearGradient>
              <LinearGradient id="couleurH" gradientUnits="userSpaceOnUse" x1="0" y1={Y_H} x2="0" y2={Y_H + H_H}>
                {paliersH.map(([o, c], i) => (
                  <Stop key={i} offset={o} stopColor={c} />
                ))}
              </LinearGradient>
              {/* Dessous des courbes : teinte unie (même opacité partout), couleur selon la portion de courbe */}
              <LinearGradient id="aireT" gradientUnits="userSpaceOnUse" x1={MARGE.gauche} y1="0" x2={MARGE.gauche + l} y2="0">
                {arretsAireT.map(([o, c], i) => (
                  <Stop key={i} offset={o} stopColor={c} stopOpacity={0.22} />
                ))}
              </LinearGradient>
              <LinearGradient id="aireH" gradientUnits="userSpaceOnUse" x1={MARGE.gauche} y1="0" x2={MARGE.gauche + l} y2="0">
                {arretsAireH.map(([o, c], i) => (
                  <Stop key={i} offset={o} stopColor={c} stopOpacity={0.22} />
                ))}
              </LinearGradient>
              {/* Coins arrondis des deux zones de tracé */}
              <ClipPath id="clipT">
                <Rect x={MARGE.gauche} y={Y_T} width={l} height={H_T} rx={8} />
              </ClipPath>
              <ClipPath id="clipH">
                <Rect x={MARGE.gauche} y={Y_H} width={l} height={H_H} rx={8} />
              </ClipPath>
            </Defs>

            {/* ===== Température ===== */}
            {texte({ x: MARGE.gauche, y: Y_T - 4, fontSize: 11, fontFamily: POLICES.texteGras, fill: C.texte, children: 'Température (°C)' })}
            <G clipPath="url(#clipT)">
            <Rect x={MARGE.gauche} y={Y_T} width={l} height={H_T} fill={C.fond} />
            <Path d={aireT} fill="url(#aireT)" />
            {graduations(yMin, yMax, 7).map((v) => (
              <Line key={v} x1={MARGE.gauche} x2={MARGE.gauche + l} y1={yT(v)} y2={yT(v)} stroke={C.grille} strokeWidth={1} />
            ))}
            {/* Seuils du mode auto (leurs étiquettes sont dessinées plus bas, par-dessus la courbe) */}
            {seuilsT.map((s) => (
              <Line key={s.v} x1={MARGE.gauche} x2={MARGE.gauche + l} y1={yT(s.v)} y2={yT(s.v)} stroke={s.c} strokeWidth={1} strokeDasharray="4,3" opacity={0.8} />
            ))}
            {/* Périodes de chauffe en filigrane derrière la courbe */}
            {plages(points, 'chauffage').map(([a, b]) => (
              <Rect key={a} x={x(a)} y={Y_T + H_T - 4} width={x(b) - x(a)} height={4} fill={C.chauffage} opacity={0.7} />
            ))}
            </G>
            {/* Graduations de l'axe : hors de la zone rognée, sinon elles seraient coupées */}
            {graduations(yMin, yMax, 7).map((v) =>
              texte({ key: v, x: MARGE.gauche - 6, y: yT(v) + 3.5, textAnchor: 'end', children: `${v}°` }),
            )}
            <Path d={traceT} stroke="url(#couleurT)" strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {seuilsT.map((s) => etiquette(`t${s.v}`, MARGE.gauche + 4, yT(s.v) - 3, s.nom))}
            {/* Changements d'état des équipements : repères verticaux */}
            {journal.map((ev, k) => {
              const eq = EQUIPEMENTS.find((e) => e.cle === ev.cle)!;
              const xe = borner(x(ev.t), MARGE.gauche + 5, MARGE.gauche + l - 5); // le repère ne déborde pas de la zone
              return (
                <G key={k}>
                  <Line x1={xe} x2={xe} y1={Y_T} y2={Y_T + H_T} stroke={eq.couleur} strokeWidth={1} strokeDasharray="2,3" opacity={0.7} />
                  <Circle cx={xe} cy={Y_T + 5} r={4} fill={ev.actif ? eq.couleur : '#FFFFFF'} stroke={eq.couleur} strokeWidth={1.5} />
                </G>
              );
            })}
            {/* Minimum et maximum */}
            {[
              { i: iMax, v: tMax, dy: -8 },
              { i: iMin, v: tMin, dy: 15 },
            ].map(({ i, v, dy }, k) => {
              // Le libellé reste dans la zone : s'il sortirait en haut ou en bas, il passe de l'autre côté du point.
              const dessus = yT(v) - 8;
              const dessous = yT(v) + 15;
              const yEtiquette = dy < 0 ? (dessus < Y_T + 9 ? dessous : dessus) : dessous > Y_T + H_T - 8 ? dessus : dessous;
              return (
              <G key={k}>
                <Circle cx={x(points[i].t)} cy={yT(v)} r={3.5} fill="#FFFFFF" stroke={couleurTemperature(v)} strokeWidth={2} />
                {texte({
                  x: borner(x(points[i].t), MARGE.gauche + 14, MARGE.gauche + l - 14),
                  y: yEtiquette,
                  textAnchor: 'middle',
                  fontSize: 9,
                  fontWeight: '700',
                  fill: C.texte,
                  children: `${k ? 'min' : 'max'} ${v.toFixed(1)}°`,
                })}
              </G>
              );
            })}
            {survol === null && pointFinal(x(fin), yT(dernier.temperature), 4.5, couleurTemperature(dernier.temperature))}
            {/* Axe du temps */}
            {ticksX.map((t, k) =>
              texte({ key: k, x: x(t), y: Y_T + H_T + 13, textAnchor: k === 0 ? 'start' : k === 3 ? 'end' : 'middle', children: heureCourte(t) }),
            )}

            {/* ===== Humidité ===== */}
            {texte({ x: MARGE.gauche, y: Y_H - 6, fontSize: 11, fontFamily: POLICES.texteGras, fill: C.texte, children: 'Humidité (%)' })}
            <G clipPath="url(#clipH)">
            <Rect x={MARGE.gauche} y={Y_H} width={l} height={H_H} fill={C.fond} />
            <Path d={aireH} fill="url(#aireH)" />
            {graduations(hMin, hMax, 4).map((v) => (
              <Line key={v} x1={MARGE.gauche} x2={MARGE.gauche + l} y1={yH(v)} y2={yH(v)} stroke={C.grille} strokeWidth={1} />
            ))}
            {seuilsH.map((s) => (
              <Line key={s.v} x1={MARGE.gauche} x2={MARGE.gauche + l} y1={yH(s.v)} y2={yH(s.v)} stroke={C.chaud} strokeWidth={1} strokeDasharray="4,3" opacity={0.8} />
            ))}
            </G>
            {graduations(hMin, hMax, 4).map((v) =>
              texte({ key: v, x: MARGE.gauche - 6, y: yH(v) + 3.5, textAnchor: 'end', children: `${v}%` }),
            )}
            <Path d={traceH} stroke="url(#couleurH)" strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {seuilsH.map((s) => etiquette(`h${s.v}`, MARGE.gauche + 4, yH(s.v) - 3, s.nom))}
            {survol === null && pointFinal(x(fin), yH(dernier.humidite), 4, couleurHumidite(dernier.humidite))}

            {/* ===== Équipements ===== */}
            {texte({ x: MARGE.gauche, y: Y_E - 8, fontSize: 11, fontFamily: POLICES.texteGras, fill: C.texte, children: 'Équipements' })}
            {EQUIPEMENTS.map(({ cle, court, couleur }, b) => {
              const yb = Y_E + b * (H_BANDE + ECART_BANDE);
              return (
                <G key={cle}>
                  {texte({ x: MARGE.gauche - 6, y: yb + 10, textAnchor: 'end', fontSize: 9, children: court })}
                  <Rect x={MARGE.gauche} y={yb} width={l} height={H_BANDE} rx={4} fill={C.grille} />
                  {plages(points, cle).map(([a, b]) => (
                    <Rect key={a} x={x(a)} y={yb} width={x(b) - x(a)} height={H_BANDE} rx={4} fill={couleur} />
                  ))}
                </G>
              );
            })}

            {/* Repère du moment touché, sur les trois graphiques */}
            {p && (
              <G>
                <Line x1={x(p.t)} x2={x(p.t)} y1={Y_T} y2={H_TOTAL - 4} stroke={C.texte} strokeWidth={1} strokeDasharray="3,3" />
                <Circle cx={x(p.t)} cy={yT(p.temperature)} r={5} fill={couleurTemperature(p.temperature)} stroke="#FFFFFF" strokeWidth={2} />
                <Circle cx={x(p.t)} cy={yH(p.humidite)} r={4.5} fill={couleurHumidite(p.humidite)} stroke="#FFFFFF" strokeWidth={2} />
              </G>
            )}
          </Svg>
        )}

        {p && (
          <View pointerEvents="none" style={[styles.bulle, x(p.t) > largeur / 2 ? { right: largeur - x(p.t) + 10 } : { left: x(p.t) + 10 }]}>
            <Text style={styles.bulleTitre}>{heure(p.t)}</Text>
            <View style={styles.bulleLigne}>
              <View style={[styles.pastille, { backgroundColor: couleurTemperature(p.temperature) }]} />
              <Text style={styles.bulleValeur}>{p.temperature.toFixed(1)} °C</Text>
            </View>
            <View style={styles.bulleLigne}>
              <View style={[styles.pastille, { backgroundColor: couleurHumidite(p.humidite) }]} />
              <Text style={styles.bulleValeur}>{p.humidite.toFixed(1)} %</Text>
            </View>
            {EQUIPEMENTS.map((e) => (
              <View key={e.cle} style={styles.bulleLigne}>
                <View style={[styles.pastille, p[e.cle] ? { backgroundColor: e.couleur } : styles.pastilleVide]} />
                <Text style={styles.bulleDetail}>
                  {e.nom} {p[e.cle] ? e.on : e.off}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Légende avec temps de marche */}
      <View style={styles.legende}>
        {EQUIPEMENTS.map((e) => (
          <View key={e.cle} style={styles.legendeItem}>
            <View style={[styles.pastille, { backgroundColor: e.couleur }]} />
            <Text style={styles.legendeTexte}>
              {e.nom} {e.on} · <Text style={styles.gras}>{part(e.cle)} %</Text> du temps
            </Text>
          </View>
        ))}
        <View style={styles.legendeItem}>
          <View style={[styles.pastille, styles.pastilleVide]} />
          <Text style={styles.legendeTexte}>Repère : ● mise en marche, ○ arrêt</Text>
        </View>
      </View>

      {/* Journal des derniers changements */}
      <Text style={styles.journalTitre}>Journal</Text>
      {journal.length === 0 ? (
        <Text style={styles.legendeTexte}>Aucun changement d'état sur la période.</Text>
      ) : (
        journal
          .slice(-6)
          .reverse()
          .map((ev, k) => {
            const eq = EQUIPEMENTS.find((e) => e.cle === ev.cle)!;
            const q = points[ev.i];
            return (
              <View key={k} style={styles.journalLigne}>
                <Text style={styles.journalHeure}>{heureCourte(ev.t)}</Text>
                <View style={[styles.pastille, ev.actif ? { backgroundColor: eq.couleur } : [styles.pastilleVide, { borderColor: eq.couleur }]]} />
                <Text style={styles.journalTexte}>
                  {eq.nom} {ev.actif ? eq.on : eq.off}
                </Text>
                <Text style={styles.journalContexte}>
                  {q.temperature.toFixed(1)} °C · {q.humidite.toFixed(0)} %
                </Text>
              </View>
            );
          })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  racine: { gap: 12 },
  vide: { fontSize: 13, fontFamily: POLICES.texte, color: C.discret, paddingVertical: 24, textAlign: 'center' },
  periodes: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  puce: { paddingHorizontal: 12, minHeight: 32, justifyContent: 'center', borderRadius: RAYON.m, borderWidth: 1, borderColor: C.trait },
  puceActive: { backgroundColor: C.texte, borderColor: C.texte },
  puceTexte: { fontSize: 13, fontFamily: POLICES.texteGras, color: C.texte },
  puceTexteActive: { color: '#FFFFFF' },
  nbMesures: { marginLeft: 'auto', fontSize: 12, fontFamily: POLICES.chiffre, color: C.discret },
  indicateurs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  indicateur: { flexGrow: 1, flexBasis: '30%', minWidth: 96, backgroundColor: C.fond, borderRadius: RAYON.m, padding: 10, gap: 2 },
  indicateurTete: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  indicateurLibelle: { fontSize: 11, fontFamily: POLICES.texteGras, color: C.discret },
  indicateurValeur: { fontSize: 18, fontFamily: POLICES.chiffreGras, color: C.texte, fontVariant: ['tabular-nums'] },
  indicateurDetail: { fontSize: 11, fontFamily: POLICES.texte, color: C.discret },
  pastille: { width: 10, height: 10, borderRadius: 3 },
  pastilleVide: { borderWidth: 1.5, borderColor: C.discret, backgroundColor: '#FFFFFF' },
  bulle: {
    position: 'absolute',
    top: Y_T + 24,
    backgroundColor: '#FFFFFF',
    borderRadius: RAYON.m,
    borderWidth: 1,
    borderColor: C.trait,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  bulleTitre: { fontSize: 11, fontFamily: POLICES.chiffre, color: C.discret, marginBottom: 2 },
  bulleLigne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bulleValeur: { fontSize: 14, fontFamily: POLICES.chiffreGras, color: C.texte, fontVariant: ['tabular-nums'] },
  bulleDetail: { fontSize: 12, fontFamily: POLICES.texte, color: C.texte },
  legende: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendeItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendeTexte: { fontSize: 12, fontFamily: POLICES.texte, color: C.texte },
  gras: { fontFamily: POLICES.texteGras },
  journalTitre: { fontSize: 13, fontFamily: POLICES.texteGras, color: C.texte, marginTop: 4 },
  journalLigne: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  journalHeure: { fontSize: 12, fontFamily: POLICES.chiffre, color: C.discret, fontVariant: ['tabular-nums'], width: 64 },
  journalTexte: { fontSize: 13, fontFamily: POLICES.texteGras, color: C.texte, flex: 1 },
  journalContexte: { fontSize: 12, fontFamily: POLICES.chiffre, color: C.discret, fontVariant: ['tabular-nums'] },
});
