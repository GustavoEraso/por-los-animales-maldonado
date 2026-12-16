import {
  CalendarIcon,
  CheckIcon,
  HeartIcon,
  PetsIcon,
  SterilizationIcon,
  XCircleIcon,
} from '@/components/Icons';
import { yearsOrMonthsElapsed } from '@/lib/dateUtils';
import type { Animal } from '@/types';

import {
  getPosterPillBorder,
  getReadablePosterText,
  type PosterColorScheme,
  type PosterPillSpec,
} from './posterStyles';

const LIFE_STAGE_LABELS: Record<Animal['lifeStage'], string> = {
  cachorro: 'Cachorro',
  joven: 'Joven',
  adulto: 'Adulto',
};

const SIZE_LABELS: Record<Animal['size'], string | null> = {
  pequeño: 'Pequeño',
  mediano: 'Mediano',
  grande: 'Grande',
  no_se_sabe: null,
};

const GENDER_LABELS: Record<Animal['gender'], string> = {
  macho: 'Macho',
  hembra: 'Hembra',
};

/**
 * Joins Spanish labels with commas and a final “y”.
 *
 * @param labels - Labels to join
 * @returns A natural Spanish list
 */
function joinLabels(labels: string[]): string {
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(', ')} y ${labels[labels.length - 1]}`;
}

/**
 * Returns a compact age label for poster pills.
 *
 * @param millis - Approximate birth date
 * @returns A short label such as “9 años” or “3 meses”
 */
export function getShortAgeLabel(millis: number): string | null {
  if (!millis) return null;

  const fullLabel = yearsOrMonthsElapsed(millis);

  return fullLabel.includes(' y ') ? fullLabel.split(' y ')[0] : fullLabel;
}

/**
 * Builds the compatibility sentence from the animal flags.
 *
 * @param animal - Animal data
 * @returns A sentence or null when there is nothing positive to show
 */
function getCompatibilityLabel(animal: Animal): string | null {
  const companions: string[] = [];

  if (animal.compatibility.dogs === 'si') companions.push('perros');
  if (animal.compatibility.cats === 'si') companions.push('gatos');
  if (animal.compatibility.kids === 'si') companions.push('niños');

  if (companions.length === 0) return null;

  return `Se lleva con ${joinLabels(companions)}`;
}

/**
 * Builds the pills shown on the individual adoption poster.
 *
 * Only real animal data is used. “Primera vacuna” and “Seguimiento” are not
 * hardcoded; the free-text field can add an extra note when needed.
 *
 * @param animal - Animal data
 * @param animalDataToShow - Field visibility toggles
 * @param infoText - Optional free-text note
 * @returns Ordered pill specifications
 */
export function buildIndividualPills(
  animal: Animal,
  animalDataToShow: Record<string, boolean>,
  infoText: string,
  colorScheme: PosterColorScheme
): PosterPillSpec[] {
  const pills: PosterPillSpec[] = [];
  const primaryPill = {
    backgroundColor: colorScheme.primary,
    textColor: getReadablePosterText(colorScheme.primary, colorScheme.primaryText),
    borderColor: getPosterPillBorder(colorScheme.primary),
  };
  const secondaryPill = {
    backgroundColor: colorScheme.secondary,
    textColor: getReadablePosterText(colorScheme.secondary, colorScheme.secondaryText),
    borderColor: getPosterPillBorder(colorScheme.secondary),
  };
  const accentPill = {
    backgroundColor: colorScheme.accent,
    textColor: getReadablePosterText(colorScheme.accent),
    borderColor: getPosterPillBorder(colorScheme.accent),
  };

  const ageLabel =
    animalDataToShow.aproxBirthDate && animal.aproxBirthDate > 0
      ? getShortAgeLabel(animal.aproxBirthDate)
      : null;
  const lifeStageLabel = animalDataToShow.lifeStage ? LIFE_STAGE_LABELS[animal.lifeStage] : null;
  const ageAndStage = [lifeStageLabel, ageLabel].filter(Boolean).join(' · ');

  if (ageAndStage) {
    pills.push({
      id: 'age',
      label: ageAndStage,
      tone: 'sun',
      icon: (size: number) => <CalendarIcon size={size} color="currentColor" title="Edad" />,
      ...primaryPill,
    });
  }

  const compatibilityLabel = animalDataToShow.compatibility ? getCompatibilityLabel(animal) : null;

  if (compatibilityLabel) {
    pills.push({
      id: 'compatibility',
      label: compatibilityLabel,
      tone: 'paper',
      icon: (size: number) => <HeartIcon size={size} color="currentColor" title="Compatibilidad" />,
      ...secondaryPill,
    });
  }

  if (animalDataToShow.isSterilized) {
    if (animal.isSterilized === 'no') {
      pills.push({
        id: 'sterilization',
        label: 'Castración obligatoria',
        tone: 'signal',
        icon: (size: number) => <XCircleIcon size={size} color="currentColor" title="Castración" />,
        ...accentPill,
      });
    } else if (animal.isSterilized === 'si') {
      pills.push({
        id: 'sterilization',
        label: 'Esterilizado',
        tone: 'green',
        icon: (size: number) => <CheckIcon size={size} color="currentColor" title="Esterilizado" />,
        ...secondaryPill,
      });
    } else {
      pills.push({
        id: 'sterilization',
        label: 'Castración a confirmar',
        tone: 'sun',
        icon: (size: number) => (
          <SterilizationIcon size={size} color="currentColor" title="Castración" />
        ),
        ...primaryPill,
      });
    }
  }

  if (animalDataToShow.isAvailable) {
    const isAvailable = animal.isAvailable !== false;

    pills.push({
      id: 'availability',
      label: isAvailable ? 'Buscando hogar' : 'En recuperación',
      tone: isAvailable ? 'green' : 'paper',
      icon: (size: number) => <CheckIcon size={size} color="currentColor" title="Disponibilidad" />,
      ...(isAvailable ? secondaryPill : {}),
    });
  }

  const genderSizeLabel = [
    animalDataToShow.gender ? GENDER_LABELS[animal.gender] : null,
    animalDataToShow.size ? SIZE_LABELS[animal.size] : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (genderSizeLabel) {
    pills.push({
      id: 'gender-size',
      label: genderSizeLabel,
      tone: 'paper',
      icon: (size: number) => <PetsIcon size={size} color="currentColor" title="Datos" />,
    });
  }

  const trimmedInfo = infoText.trim();

  if (trimmedInfo) {
    pills.push({
      id: 'info',
      label: trimmedInfo,
      tone: 'paper',
      icon: (size: number) => <HeartIcon size={size} color="currentColor" title="Información" />,
    });
  }

  return pills;
}

/**
 * Returns the maximum number of pills that fit in a format.
 *
 * @param formatKey - Poster format key
 * @returns Pill limit
 */
export function getPosterPillLimit(formatKey: 'story' | 'square' | 'post'): number {
  return formatKey === 'story' ? 6 : 5;
}
