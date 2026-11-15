import React from 'react';

/**
 * Props for the IconCard component.
 */
interface IconCardProps {
  /** URL or path to the icon image */
  icon: string;
  /** Title text for the card */
  title: string;
  /** Description text for the card */
  description: string;
}

/**
 * Icon card component for displaying information with an icon, title, and description.
 *
 * Renders a centered card with an icon image, title, and description text.
 * Features a clean white background with rounded corners and responsive design.
 *
 * @param {IconCardProps} props - Component props
 * @param {string} props.icon - URL or path to the icon image
 * @param {string} props.title - Title text for the card (displayed in uppercase)
 * @param {string} props.description - Description text for the card
 * @returns {React.ReactElement} The rendered icon card component
 *
 * @example
 * // Basic usage
 * <IconCard
 *   icon="/path/to/icon.svg"
 *   title="Card Title"
 *   description="This is a description of the card content."
 * />
 *
 * @example
 * // With service information
 * <IconCard
 *   icon="/services/veterinary.svg"
 *   title="Veterinary Care"
 *   description="Professional medical care for all our rescued animals."
 * />
 */
export default function IconCard({ icon, title, description }: IconCardProps): React.ReactElement {
  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-ink/10 bg-paper-light p-6 text-center shadow-sticker">
      <img src={icon} alt={title} className="mb-2 h-28 w-28 object-contain" />
      <h3 className="font-display text-xl uppercase leading-tight text-ink">{title}</h3>
      <p className="mt-1 text-sm font-medium leading-relaxed text-ink/70">{description}</p>
    </div>
  );
}
