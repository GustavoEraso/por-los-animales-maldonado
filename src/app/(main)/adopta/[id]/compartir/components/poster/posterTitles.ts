/** Preset titles offered by the share editor. */
export const POSTER_TITLES: string[] = ['EN ADOPCIÓN', 'NECESITA TRANSITORIO', 'NECESITA TU AYUDA'];

/**
 * Builds the litter poster headline from the selected title.
 *
 * Preset titles add the animal count and species; a custom title is returned
 * verbatim so the poster shows only the text typed by the user.
 *
 * @param subject - Count plus species, such as “4 cachorritos”
 * @param isSingular - Whether the litter has a single animal
 * @param selectedTitle - Selected preset or custom title
 * @returns The headline text
 */
export function getLitterHeadline(
  subject: string,
  isSingular: boolean,
  selectedTitle: string
): string {
  switch (selectedTitle) {
    case 'EN ADOPCIÓN':
      return `${subject} en adopción`;
    case 'NECESITA TRANSITORIO':
      return `${subject} ${isSingular ? 'necesita' : 'necesitan'} transitorio`;
    case 'NECESITA TU AYUDA':
      return `${subject} ${isSingular ? 'necesita' : 'necesitan'} tu ayuda`;
    default:
      return selectedTitle.trim();
  }
}
