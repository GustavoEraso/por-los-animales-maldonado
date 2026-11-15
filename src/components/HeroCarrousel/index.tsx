'use client';

import React from 'react';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ChevronLeftIcon, ChevronRightIcon } from '../Icons';
import { BannerType } from '@/types';
import SmartLink from '@/lib/SmartLink';
import { logger } from '@/lib/logger';

const INITIAL_ITEMS: BannerType[] = [
  {
    id: '1',
    image: {
      imgId: 'default-1',
      imgUrl: '/manada-peluda.webp',
      imgAlt: 'manada de perritos peludos',
    },
    showTitle: true,
    title: 'ADOPTÁ',
    showDescription: true,
    description:
      'Al pensar en adoptar, es crucial tener en cuenta diversos factores para garantizar una convivencia armoniosa.',
    showButton: true,
    buttonText: 'más información',
    buttonUrl: '/adopta',
  },

  {
    id: '2',
    image: {
      imgId: 'default-2',
      imgUrl: '/perrito-negro-respaldo.webp',
      imgAlt: 'perrito apollado en respaldo de auto',
    },
    showTitle: true,
    title: 'traslados',
    showDescription: true,
    description: '¿Te gustaría ayudarnos con algún traslado?',
    showButton: true,
    buttonText: 'más información',
    buttonUrl: '/involucrate#traslados',
  },
  {
    id: '3',
    image: {
      imgId: 'default-3',
      imgUrl: '/perrito-negro-dormido.webp',
      imgAlt: 'imagen de un perrito negro durmiendo',
    },
    showTitle: true,
    title: 'TRANSITORIOS',
    showDescription: true,
    description:
      '¿No podés adoptar? ¡Quizás podés hacerle un lugarcito hasta que encuentre una familia!',
    showButton: true,
    buttonText: 'si puedo!',
    buttonUrl: '/involucrate#transitorio',
  },
  {
    id: '4',
    image: {
      imgId: 'default-4',
      imgUrl: '/perra-con-panuelo-masticando.webp',
      imgAlt: 'imagen de una perra masticando una botella',
    },
    showTitle: true,
    title: 'DONACIONES',
    showDescription: true,
    description:
      'Los aportes económicos de ustedes son nuestro respaldo para continuar haciendo nuestro labor. Son destinados para pagar principalmente atención veterinaria (cirugías, tratamientos, análisis, medicación, honorarios), y también para comprar insumos y alimento para nuestros rescatados. ',
    showButton: true,
    buttonText: 'ver opciones',
    buttonUrl: '/donaciones',
  },
];

/**
 * Props for the HeroCarrousel component.
 */
interface HeroCarrouselProps {
  /** Array of custom carousel items */
  items?: BannerType[];
  /** Whether to replace default items (true) or merge with them (false) */
  replaceDefault?: boolean;
}

/**
 * Hero carousel component with auto-sliding and touch/swipe support.
 *
 * Displays a full-width hero carousel with configurable content items.
 * By default includes adoption, transport, foster care, and donation information.
 * Supports custom items that can either replace or merge with default content.
 * Features automatic slideshow, manual navigation controls, touch/swipe gestures, and pause on hover.
 *
 * @param {HeroCarrouselProps} props - Component props
 * @param {BannerType[]} [props.items] - Array of custom carousel items
 * @param {boolean} [props.replaceDefault=false] - Whether to replace default items (true) or merge with them (false)
 * @returns {React.ReactElement} The rendered hero carousel component
 *
 * @example
 * // Basic usage with default items fetched from API
 * <HeroCarrousel />
 *
 * @example
 * // Add custom items to default ones
 * const customItems = [
 *   {
 *     id: 'custom-1',
 *     image: {
 *       imgId: 'custom-banner-1',
 *       imgUrl: '/custom-image.webp',
 *       imgAlt: 'Custom image description',
 *     },
 *     showTitle: true,
 *     title: 'CUSTOM TITLE',
 *     showDescription: true,
 *     description: 'Custom description text for this carousel item.',
 *     showButton: true,
 *     buttonText: 'custom button',
 *     buttonUrl: '/custom-url',
 *   }
 * ];
 * <HeroCarrousel items={customItems} replaceDefault={false} />
 *
 * @example
 * // Replace default items completely
 * const replacementItems = [
 *   {
 *     id: 'hero-1',
 *     image: {
 *       imgId: 'hero-banner-1',
 *       imgUrl: '/hero-image.webp',
 *       imgAlt: 'Hero image',
 *     },
 *     showTitle: true,
 *     title: 'NEW HERO',
 *     showDescription: true,
 *     description: 'This replaces all default content.',
 *     showButton: true,
 *     buttonText: 'get started',
 *     buttonUrl: '/get-started',
 *   }
 * ];
 * <HeroCarrousel items={replacementItems} replaceDefault={true} />
 */
export default function HeroCarrousel({
  items: customItems,
  replaceDefault = false,
}: HeroCarrouselProps = {}): React.ReactElement {
  const [banners, setBanners] = useState<BannerType[]>(INITIAL_ITEMS);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  useEffect(() => {
    async function fetchBanners() {
      try {
        const response = await fetch('/api/banners');
        if (response.ok) {
          const data: BannerType[] = await response.json();
          if (data && data.length > 0) {
            setBanners(data);
          }
        } else {
          logger({
            level: 'error',
            code: 'FETCH_BANNERS_FAILED',
            message: 'Failed to fetch banners:',
            data: response.statusText,
          });
        }
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_BANNERS_ERROR',
          message: 'Error fetching banners:',
          data: error,
        });
      }
    }

    if (!customItems || !replaceDefault) fetchBanners();
  }, [customItems, replaceDefault]);

  // Determine final items array based on props
  const items = React.useMemo(() => {
    if (!customItems || customItems.length === 0) {
      return banners;
    }
    return replaceDefault ? customItems : [...banners, ...customItems];
  }, [customItems, replaceDefault, banners]);

  const carrouselRef = useRef<HTMLDivElement>(null);
  const intervalIdRef = useRef<number | null>(null);
  const initialXRef = useRef<number | null>(null);

  const handleImg = useCallback(
    (direction: 'next' | 'prev') => {
      setCurrentIndex((prevIndex) => {
        const lastIndex = items.length - 1;
        if (direction === 'next') {
          return prevIndex >= lastIndex ? 0 : prevIndex + 1;
        } else {
          return prevIndex <= 0 ? lastIndex : prevIndex - 1;
        }
      });
    },
    [items]
  );

  // Interval helpers
  const clearIntervalIfNeeded = useCallback(() => {
    if (intervalIdRef.current !== null) {
      clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  }, []);

  const startInterval = useCallback(() => {
    clearIntervalIfNeeded();
    intervalIdRef.current = window.setInterval(() => {
      handleImg('next');
    }, 10000);
  }, [clearIntervalIfNeeded, handleImg]);

  // Auto slide + mouse hover pause/resume
  useEffect(() => {
    startInterval();

    const carrouselElement = carrouselRef.current;
    const handleMouseEnter = () => clearIntervalIfNeeded();
    const handleMouseLeave = () => startInterval();

    if (carrouselElement) {
      carrouselElement.addEventListener('mouseenter', handleMouseEnter);
      carrouselElement.addEventListener('mouseleave', handleMouseLeave);
    }

    return () => {
      clearIntervalIfNeeded();
      if (carrouselElement) {
        carrouselElement.removeEventListener('mouseenter', handleMouseEnter);
        carrouselElement.removeEventListener('mouseleave', handleMouseLeave);
      }
    };
  }, [handleImg, startInterval, clearIntervalIfNeeded]);

  // Swipe gestures
  useEffect(() => {
    const carrouselElement = carrouselRef.current;

    const handleTouchStart = (event: TouchEvent) => {
      initialXRef.current = event.touches[0].clientX;
      clearIntervalIfNeeded();
    };

    const handleTouchMove = (event: TouchEvent) => {
      const initialX = initialXRef.current;
      if (initialX === null) return;

      const currentX = event.touches[0].clientX;
      const diffX = initialX - currentX;

      if (diffX > 3) handleImg('next');
      else if (diffX < -3) handleImg('prev');

      initialXRef.current = null;
    };

    if (carrouselElement) {
      carrouselElement.addEventListener('touchstart', handleTouchStart);
      carrouselElement.addEventListener('touchmove', handleTouchMove);
    }

    return () => {
      if (carrouselElement) {
        carrouselElement.removeEventListener('touchstart', handleTouchStart);
        carrouselElement.removeEventListener('touchmove', handleTouchMove);
      }
    };
  }, [handleImg, clearIntervalIfNeeded]);

  return (
    <div
      ref={carrouselRef}
      className="relative w-full overflow-hidden border-b-2 border-ink bg-ink"
    >
      <div className="relative aspect-[4/5] w-full sm:aspect-[16/9] lg:aspect-[21/9]">
        {items.map((item, index) => (
          <div
            key={`${item.image.imgId}-image-${index}`}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              currentIndex === index ? 'visible opacity-100' : 'invisible opacity-0'
            }`}
            aria-hidden={currentIndex !== index}
          >
            <Image
              fill
              sizes="100vw"
              priority={index === 0}
              src={item.image.imgUrl}
              alt={item.image.imgAlt}
              className="object-cover"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent sm:bg-gradient-to-r sm:from-ink/60 sm:via-ink/10 sm:to-transparent" />

            {(item.showTitle || item.showDescription || item.showButton) && (
              <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-start gap-4 p-4 sm:inset-y-0 sm:left-0 sm:right-auto sm:w-[58%] sm:justify-center sm:p-8 lg:w-[48%] lg:p-12">
                <div
                  className={`flex w-full flex-col items-start gap-4 border-2 border-ink bg-paper-light p-5 shadow-brutal sm:p-6 lg:p-8 ${
                    currentIndex === index ? 'animate-rise' : ''
                  }`}
                >
                  <span className="border-2 border-ink bg-sun px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-ink">
                    {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
                  </span>

                  {item.showTitle &&
                    item.title &&
                    (currentIndex === index ? (
                      <h1 className="break-words font-display text-4xl uppercase leading-[0.85] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                        {item.title}
                      </h1>
                    ) : (
                      <h2 className="break-words font-display text-4xl uppercase leading-[0.85] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                        {item.title}
                      </h2>
                    ))}

                  {item.showDescription && item.description && (
                    <p className="max-w-prose text-sm font-medium leading-relaxed text-ink/75 sm:text-base">
                      {item.description}
                    </p>
                  )}

                  {item.showButton && (
                    <SmartLink
                      href={item?.buttonUrl || '#'}
                      variant="primary"
                      className="px-4 py-2 text-xs sm:px-6 sm:py-3 sm:text-sm"
                    >
                      {item.buttonText || 'más información'}
                      <span aria-hidden="true">→</span>
                    </SmartLink>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Slider indicators */}
      <div className="absolute bottom-4 right-4 z-20 flex gap-2">
        {items.map((item, index) => (
          <button
            key={`indicator-${item.image.imgId}-${index}`}
            type="button"
            onClick={() => setCurrentIndex(index)}
            className={`h-3 w-8 border-2 border-ink transition-colors ${
              currentIndex === index ? 'bg-sun' : 'bg-paper hover:bg-paper/70'
            }`}
            aria-current={currentIndex === index}
            aria-label={`Ir al slide ${index + 1}`}
          />
        ))}
      </div>

      {/* Slider controls */}
      <button
        onClick={() => handleImg('prev')}
        type="button"
        className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center border-2 border-ink bg-paper text-ink shadow-brutal transition-transform hover:-translate-x-0.5 hover:-translate-y-[calc(50%+2px)] hover:bg-sun sm:left-4 sm:h-12 sm:w-12"
        aria-label="Slide anterior"
      >
        <ChevronLeftIcon size={18} className="h-4 w-4 sm:h-5 sm:w-5" title="Anterior" />
      </button>
      <button
        onClick={() => handleImg('next')}
        type="button"
        className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center border-2 border-ink bg-paper text-ink shadow-brutal transition-transform hover:-translate-y-[calc(50%+2px)] hover:translate-x-0.5 hover:bg-sun sm:right-4 sm:h-12 sm:w-12"
        aria-label="Slide siguiente"
      >
        <ChevronRightIcon size={18} className="h-4 w-4 sm:h-5 sm:w-5" title="Siguiente" />
      </button>
    </div>
  );
}
