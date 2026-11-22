import type { MonthlyAdoption, MonthlyAggregate } from '@/types';

/** Adoption record enriched with the month it belongs to. */
export interface AdoptionEntry extends MonthlyAdoption {
  monthKey: string;
}

/** Number of adoption cards shown per page on the public grid. */
export const ADOPTIONS_PAGE_SIZE = 24;

const MONTH_KEY_PATTERN = /^(\d{4})-(\d{2})$/;

const SPECIES_LABELS: Record<string, string> = {
  perro: 'Perro',
  gato: 'Gato',
  otros: 'Otros',
};

const GENDER_LABELS: Record<string, string> = {
  macho: 'Macho',
  hembra: 'Hembra',
};

const LIFE_STAGE_LABELS: Record<string, string> = {
  cachorro: 'Cachorro',
  joven: 'Joven',
  adulto: 'Adulto',
};

const SIZE_LABELS: Record<string, string> = {
  pequeño: 'Pequeño',
  mediano: 'Mediano',
  grande: 'Grande',
  no_se_sabe: 'No se sabe',
};

/**
 * Converts a YYYY-MM key into a stable UTC timestamp for sorting.
 *
 * @param monthKey - Month key in YYYY-MM format
 * @returns Timestamp at the start of the month, or 0 if the key is invalid
 */
export function monthKeyToTimestamp(monthKey: string): number {
  const match = MONTH_KEY_PATTERN.exec(monthKey);

  if (!match) return 0;

  return Date.UTC(Number(match[1]), Number(match[2]) - 1, 1);
}

/**
 * Formats a month key for display in Spanish.
 *
 * @param monthKey - Month key in YYYY-MM format
 * @returns A label such as "noviembre de 2026"
 */
export function formatAdoptionMonth(monthKey: string): string {
  const timestamp = monthKeyToTimestamp(monthKey);

  if (!timestamp) return monthKey;

  const label = new Intl.DateTimeFormat('es-UY', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(timestamp));

  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Formats the adoption date, falling back to the month for legacy entries.
 *
 * @param adoption - Adoption entry
 * @returns A label ready to render on a card
 */
export function getAdoptionDateLabel(adoption: AdoptionEntry): string {
  if (adoption.date > 0) {
    const label = new Intl.DateTimeFormat('es-UY', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Montevideo',
    }).format(new Date(adoption.date));

    return `Adoptado el ${label}`;
  }

  return `Adoptado en ${formatAdoptionMonth(adoption.monthKey)}`;
}

/**
 * Builds the animal attribute line shown on an adoption card.
 *
 * @param adoption - Adoption entry
 * @returns A string such as "Perro · Hembra · Adulto"
 */
export function getAdoptionAttributes(adoption: AdoptionEntry): string {
  const attributes = [
    adoption.species ? SPECIES_LABELS[adoption.species] : null,
    adoption.gender ? GENDER_LABELS[adoption.gender] : null,
    adoption.lifeStage ? LIFE_STAGE_LABELS[adoption.lifeStage] : null,
    adoption.size ? SIZE_LABELS[adoption.size] : null,
  ].filter((attribute): attribute is string => Boolean(attribute));

  return attributes.join(' · ');
}

/**
 * Flattens all monthly adoption entries and sorts them by date desc.
 *
 * Legacy entries without an exact date use the start of their month so they
 * still appear in the right order.
 *
 * @param monthly - Monthly aggregates from dashboardAnalytics/summary
 * @returns Adoption entries with their month key
 */
export function flattenMonthlyAdoptions(
  monthly: Record<string, MonthlyAggregate>
): AdoptionEntry[] {
  const entries: AdoptionEntry[] = [];

  for (const [monthKey, aggregate] of Object.entries(monthly)) {
    for (const adoption of aggregate.adoptions ?? []) {
      entries.push({ ...adoption, monthKey });
    }
  }

  return entries.sort((first, second) => {
    const firstDate = first.date > 0 ? first.date : monthKeyToTimestamp(first.monthKey);
    const secondDate = second.date > 0 ? second.date : monthKeyToTimestamp(second.monthKey);

    if (secondDate !== firstDate) return secondDate - firstDate;
    return first.name.localeCompare(second.name);
  });
}

/**
 * Returns the most recent adoption entries.
 *
 * @param monthly - Monthly aggregates from dashboardAnalytics/summary
 * @param limit - Maximum number of entries
 * @returns The latest adoptions
 */
export function getRecentAdoptions(
  monthly: Record<string, MonthlyAggregate>,
  limit = 24
): AdoptionEntry[] {
  return flattenMonthlyAdoptions(monthly).slice(0, limit);
}

/**
 * Returns the adoption entries for a single month.
 *
 * @param monthly - Monthly aggregates from dashboardAnalytics/summary
 * @param monthKey - Month key in YYYY-MM format
 * @returns Adoptions ordered by date desc
 */
export function getAdoptionsForMonth(
  monthly: Record<string, MonthlyAggregate>,
  monthKey: string
): AdoptionEntry[] {
  const adoptions = monthly[monthKey]?.adoptions ?? [];

  return adoptions
    .map((adoption) => ({ ...adoption, monthKey }))
    .sort((first, second) => {
      if (second.date !== first.date) return second.date - first.date;
      return first.name.localeCompare(second.name);
    });
}

export interface AdoptionMonthOption {
  value: string;
  label: string;
  count: number;
}

/**
 * Builds the month selector options with their adoption counts.
 *
 * @param monthly - Monthly aggregates from dashboardAnalytics/summary
 * @returns Months with at least one enriched adoption, newest first
 */
export function getAdoptionMonthOptions(
  monthly: Record<string, MonthlyAggregate>
): AdoptionMonthOption[] {
  return Object.entries(monthly)
    .map(([monthKey, aggregate]) => ({
      value: monthKey,
      label: formatAdoptionMonth(monthKey),
      count: aggregate.adoptions?.length ?? 0,
    }))
    .filter((option) => option.count > 0)
    .sort((first, second) => second.value.localeCompare(first.value));
}

/**
 * Counts unique adopted animals across every month.
 *
 * @param monthly - Monthly aggregates from dashboardAnalytics/summary
 * @returns Number of unique animal IDs
 */
export function countUniqueAdoptedAnimals(monthly: Record<string, MonthlyAggregate>): number {
  const animalIds = new Set<string>();

  for (const aggregate of Object.values(monthly)) {
    const ids = aggregate.adoptedAnimalIds?.length
      ? aggregate.adoptedAnimalIds
      : (aggregate.adoptions ?? []).map((adoption) => adoption.animalId);

    for (const animalId of ids) animalIds.add(animalId);
  }

  return animalIds.size;
}

export interface PaginatedAdoptions {
  items: AdoptionEntry[];
  page: number;
  totalPages: number;
  total: number;
}

/**
 * Paginates adoption entries.
 *
 * @param entries - Adoption entries to paginate
 * @param page - Requested page (1-indexed)
 * @param pageSize - Number of entries per page
 * @returns The page items and pagination metadata
 */
export function paginateAdoptions(
  entries: AdoptionEntry[],
  page: number,
  pageSize = ADOPTIONS_PAGE_SIZE
): PaginatedAdoptions {
  const total = entries.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Number.isFinite(page) ? Math.min(Math.max(1, Math.trunc(page)), totalPages) : 1;
  const startIndex = (safePage - 1) * pageSize;

  return {
    items: entries.slice(startIndex, startIndex + pageSize),
    page: safePage,
    totalPages,
    total,
  };
}
