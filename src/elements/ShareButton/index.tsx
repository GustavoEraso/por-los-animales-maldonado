'use client';
import React from 'react';
import { handleToast } from '@/lib/handleToast';
import { logger } from '@/lib/logger';
import { getButtonClass, type ButtonVariant } from '@/lib/uiStyles';

type ShareButtonStyleProps = {
  /** Predefined cartoon sticker button variant. */
  variant?: ButtonVariant;
  /** Extra classes appended after the variant styles. */
  className?: string;
};

type ShareButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className'> &
  ShareButtonStyleProps & {
    /**
     * Whether to apply bounce animation to the button
     * @default false
     */
    animate?: boolean;
    /**
     * Custom URL to share. If not provided, shares the current page URL
     * @default window.location.href
     */
    urlToShare?: string;
    /**
     * Custom title for the shared content
     * @default 'Por Los Animales Maldonado'
     */
    shareTitle?: string;
    /**
     * Custom text/description for the shared content
     * @default 'ayudanos a ayudar 🐾'
     */
    shareText?: string;
  };

/**
 * Share button component that uses the Web Share API to share the current page.
 * Falls back to a toast notification if the browser doesn't support the Web Share API.
 *
 * @param {ShareButtonProps} props - Component props (extends all standard button HTML attributes)
 * @param {boolean} [props.animate=false] - Whether to apply bounce animation to the button
 * @param {keyof typeof BUTTON_VARIANTS} [props.variant='primary'] - Cartoon sticker button variant
 * @param {string} [props.className] - Extra classes appended after the variant styles
 * @param {string} [props.urlToShare] - Custom URL to share (defaults to current page URL)
 * @param {string} [props.shareTitle] - Custom title for the shared content (defaults to 'Por Los Animales Maldonado')
 * @param {string} [props.shareText] - Custom text/description for the shared content (defaults to 'ayudanos a ayudar 🐾')
 * @returns {React.ReactElement} Share button with Web Share API functionality
 *
 * @example
 * ```tsx
 * // Basic share button (shares the current page)
 * <ShareButton />
 *
 * // Share a specific URL with custom title and text
 * <ShareButton
 *   urlToShare="https://example.com/page"
 *   shareTitle="Adopta a Luna"
 *   shareText="Una hermosa perrita busca hogar 🐶"
 * />
 *
 * // Accent variant with a bounce animation
 * <ShareButton variant="accent" animate />
 *
 * // Extra classes for layout only
 * <ShareButton
 *   className="px-4 py-2 text-xs"
 *   urlToShare="https://example.com/adoption/dog-123"
 *   shareTitle="Conoce a Max"
 *   shareText="Un cachorro adorable esperando por ti"
 * />
 *
 * // With additional button props
 * <ShareButton disabled={isLoading} aria-label="Compartir página" />
 *
 * // In a card or section
 * <div className="flex justify-center mt-4">
 *   <ShareButton />
 * </div>
 *
 * // Multiple buttons layout
 * <div className="flex gap-4 justify-center">
 *   <ShareButton animate={false} />
 *   <button className="other-action-btn">Otra Acción</button>
 * </div>
 * ```
 *
 * @note Uses the native Web Share API when available, otherwise shows a toast notification.
 * The shared content includes the page title, description, and current URL.
 */
export default function ShareButton({
  animate = false,
  className,
  variant,
  onClick,
  children,
  urlToShare,
  shareTitle,
  shareText,
  ...props
}: ShareButtonProps): React.ReactElement {
  const variantClassName = variant
    ? getButtonClass(variant)
    : className
      ? ''
      : getButtonClass('primary');
  const resolvedClassName = [animate ? 'animate-bounce' : '', variantClassName, className]
    .filter(Boolean)
    .join(' ');

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (navigator.share) {
      navigator
        .share({
          title: shareTitle || 'Por Los Animales Maldonado',
          text: shareText || 'ayudanos a ayudar 🐾',
          url: urlToShare || window.location.href,
        })
        .catch((error) => {
          logger({
            level: 'error',
            code: 'WEB_SHARE_ERROR',
            message: 'Error sharing:',
            data: error,
          });
          handleToast({
            type: 'error',
            title: 'Error al compartir',
            text: 'No se pudo compartir. Intenta de nuevo.',
          });
        });
    } else {
      handleToast({
        type: 'warning',
        title: 'Función no disponible',
        text: 'Tu navegador no admite la función de compartir',
      });
    }

    // Call custom onClick if provided
    if (onClick) {
      onClick(event);
    }
  };

  return (
    <button className={resolvedClassName} onClick={handleClick} {...props}>
      {children || 'Compartir Con Enlace'}
    </button>
  );
}
