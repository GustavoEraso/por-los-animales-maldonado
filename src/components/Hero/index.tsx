'use client';
import React from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import ShareButton from '@/elements/ShareButton';
import { ShareIcon } from '@/components/Icons';
import { getButtonClass } from '@/lib/uiStyles';
import StickerText from '@/components/ui/StickerText';

/**
 * Props for the Hero component.
 */
interface Props {
  /** URL of the hero image */
  imgURL?: string;
  /** Alt text for the hero image */
  imgAlt?: string;
  /** Title to display on the hero section */
  title?: string;
  /** Optional subtitle shown below the title (e.g. original name when renamed by adopter) */
  subtitle?: string;
  /** Enables share action next to title */
  enableShare?: boolean;
  /** Custom URL to share when share action is enabled */
  shareUrl?: string;
}

/**
 * Hero section component with customizable image and title.
 *
 * Displays a full-width hero section with background image and overlaid title.
 * If no title is provided, uses the current page path as the title.
 * Features responsive design with gradient overlay for better text readability.
 *
 * @param {Props} props - Component props
 * @param {string} [props.imgURL] - URL of the hero image (defaults to "/heroImg.webp")
 * @param {string} [props.imgAlt] - Alt text for the hero image (defaults to "Hero image")
 * @param {string} [props.title] - Title to display (defaults to current pathname)
 * @param {boolean} [props.enableShare=false] - Enables the share button next to the title
 * @param {string} [props.shareUrl] - Custom URL to share (defaults to current page URL when omitted)
 * @returns {React.ReactElement} The rendered hero section component
 *
 * @example
 * // Basic usage with defaults
 * <Hero />
 *
 * @example
 * // With custom image and title
 * <Hero
 *   imgURL="/custom-hero.jpg"
 *   imgAlt="Custom hero image"
 *   title="Welcome"
 * />
 *
 * @example
 * // With share button and a custom URL
 * <Hero
 *   imgURL="/animals/luna.webp"
 *   imgAlt="Luna in foster care"
 *   title="Luna"
 *   enableShare
 *   shareUrl="https://www.porlosanimalesmaldonado.org/adopta/luna"
 * />
 */
export default function Hero({
  imgURL,
  imgAlt,
  title,
  subtitle,
  enableShare = false,
  shareUrl,
}: Props): React.ReactElement {
  const pathName = usePathname().split('/').filter(Boolean).pop();

  const imageSrc = imgURL ?? '/heroImg.webp';
  const imageAlt = imgAlt ?? 'Hero image';
  const displayTitle = title ?? pathName;
  // CSS text-transform does not reach the pseudo-element stroke layers, so the
  // sticker text receives the already-formatted title.
  const formattedTitle = displayTitle
    ? displayTitle.charAt(0).toUpperCase() + displayTitle.slice(1)
    : '';
  const shareTargetName = formattedTitle || 'este perfil';

  return (
    <section className="relative h-[60svh] min-h-[420px] w-full overflow-hidden rounded-b-[2.5rem] border-b-4 border-paper-light bg-ink">
      <Image
        src={imageSrc}
        alt={imageAlt}
        width={1400}
        height={800}
        priority
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/20 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-0">
              <StickerText
                as="h1"
                text={formattedTitle}
                tone="yellow"
                className="-rotate-1 mt-1 mb-2 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-7xl lg:text-8xl"
              />
              {subtitle && (
                <p className="photo-caption mt-1 text-sm font-extrabold uppercase tracking-wide text-paper-light sm:text-base">
                  antes: {subtitle}
                </p>
              )}
            </div>
            {enableShare && (
              <ShareButton
                animate={false}
                className={`${getButtonClass('accent', 'mb-1 px-4 py-2.5')}`}
                shareTitle={`Conoce a ${shareTargetName}`}
                shareText={`Ayudanos a que ${shareTargetName} encuentre una familia.`}
                urlToShare={shareUrl}
                aria-label={`Compartir perfil de ${shareTargetName}`}
              >
                <span aria-hidden="true">
                  <ShareIcon size="sm" title={`Compartir perfil de ${shareTargetName}`} />
                </span>
                <span className="hidden sm:inline">Compartir</span>
              </ShareButton>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
