import AiMagicIcon from '@hugeicons/core-free-icons/AiMagicIcon';
import ChartLineData01Icon from '@hugeicons/core-free-icons/ChartLineData01Icon';
import CurtainsIcon from '@hugeicons/core-free-icons/CurtainsIcon';
import DropletIcon from '@hugeicons/core-free-icons/DropletIcon';
import Fan01Icon from '@hugeicons/core-free-icons/Fan01Icon';
import HeaterIcon from '@hugeicons/core-free-icons/HeaterIcon';
import IdeaIcon from '@hugeicons/core-free-icons/IdeaIcon';
import TemperatureIcon from '@hugeicons/core-free-icons/TemperatureIcon';
import Touch01Icon from '@hugeicons/core-free-icons/Touch01Icon';
import { HugeiconsIcon } from '@hugeicons/react-native';

import { COULEURS } from './theme';

// Icônes Hugeicons importées une par une : le paquet en contient des milliers, l'app n'embarque que celles-ci.
export const ICONES = {
  auto: AiMagicIcon,
  chauffage: HeaterIcon,
  conseil: IdeaIcon,
  fenetre: CurtainsIcon,
  historique: ChartLineData01Icon,
  humidite: DropletIcon,
  manuel: Touch01Icon,
  temperature: TemperatureIcon,
  vmc: Fan01Icon,
};

export type NomIcone = keyof typeof ICONES;

export function Icone({ nom, taille = 22, couleur = COULEURS.encre }: { nom: NomIcone; taille?: number; couleur?: string }) {
  return <HugeiconsIcon icon={ICONES[nom]} size={taille} color={couleur} strokeWidth={1.7} />;
}
