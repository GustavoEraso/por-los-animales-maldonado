'use client';

import React from 'react';
import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { getButtonClass } from '@/lib/uiStyles';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import type { SplitText as SplitTextInstance } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * Props for the RevealSection component.
 */
export interface RevealSectionProps {
  /** Source URL of the image to display */
  imgSrc: string;
  /** Alt text for the image */
  imgAlt: string;
  /** Title text to display */
  title: string;
  /** Main content text */
  text: string;
  /** Optional link URL */
  linkHref?: string;
  /** Optional link text */
  linkText?: string;
}

/**
 * Animated reveal section component with GSAP scroll-triggered animations.
 *
 * Creates an engaging section with image and text content that animates into view
 * as the user scrolls. Features responsive design with different animation triggers
 * for mobile and desktop. Uses optimized GSAP imports with SplitText for
 * line-by-line text animations, and includes optional call-to-action link.
 *
 * @param {RevealSectionProps} props - Component props
 * @param {string} props.imgSrc - Source URL of the image to display
 * @param {string} props.imgAlt - Alt text for the image
 * @param {string} props.title - Title text to display
 * @param {string} props.text - Main content text
 * @param {string} [props.linkHref] - Optional link URL
 * @param {string} [props.linkText] - Optional link text
 * @returns {React.ReactElement} The rendered reveal section component
 *
 * @example
 * // Basic usage without link
 * <RevealSection
 *   imgSrc="/animal-care.jpg"
 *   imgAlt="Cuidado de animales"
 *   title="Nuestro Compromiso"
 *   text="Trabajamos todos los días para mejorar la vida de los animales en Maldonado."
 * />
 *
 * @example
 * // With call-to-action link
 * <RevealSection
 *   imgSrc="/volunteer.jpg"
 *   imgAlt="Voluntarios trabajando"
 *   title="Únete a Nosotros"
 *   text="Forma parte de nuestro equipo de voluntarios y ayuda a cambiar vidas."
 *   linkHref="/voluntarios"
 *   linkText="Ser Voluntario"
 * />
 */
export default function RevealSection({
  imgSrc,
  imgAlt,
  title,
  text,
  linkHref,
  linkText,
}: RevealSectionProps): React.ReactElement {
  const root = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!root.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Normalize mobile scroll behavior once
    ScrollTrigger.normalizeScroll(true);

    let split: SplitTextInstance | null = null;

    // Media queries container
    const mm = gsap.matchMedia();

    // GSAP context for easy cleanup
    const ctx = gsap.context((self) => {
      const q = self.selector;
      if (!q) return;

      // Register media queries for responsive animations
      mm.add(
        {
          isMobile: '(max-width: 767px)',
          isDesktop: '(min-width: 768px)',
        },
        ({ conditions }) => {
          const start = conditions?.isMobile ? 'center 90%' : 'top 70%';

          // Image animation from right
          gsap.from(q('.img'), {
            xPercent: 100,
            opacity: 0,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: root.current,
              start,
              once: true,
            },
          });

          // Text animation with SplitText line by line
          split = SplitText.create(q('.text'), { type: 'lines', aria: 'auto' });

          gsap.from(split.lines, {
            y: 24,
            opacity: 0,
            stagger: 0.08,
            duration: 0.6,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: root.current,
              start,
              once: true,
            },
          });

          // Title animation
          gsap.from(q('.title'), {
            y: 40,
            opacity: 0,
            duration: 0.6,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: root.current,
              start,
              once: true,
            },
          });
        }
      );
    }, root);

    // Cleanup function
    return () => {
      ctx.revert(); // tweens and styles
      mm.revert(); // media queries and triggers
      split?.revert();
    };
  }, []);

  // Component JSX
  return (
    <section
      ref={root}
      className="grain w-full border-b-2 border-ink/10 bg-green-forest px-4 py-16 text-paper-light sm:px-6 lg:px-8"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        {/* Image container */}
        <div className="relative order-2 lg:order-1">
          <div className="rotate-1 rounded-sticker-lg border-4 border-paper-light bg-paper-light p-2 shadow-sticker">
            <div className="aspect-square overflow-hidden rounded-sticker bg-cream-light">
              <img src={imgSrc} alt={imgAlt} className="img h-full w-full object-cover" />
            </div>
          </div>
        </div>

        {/* Text content and optional button */}
        <div className="order-1 flex flex-col gap-5 lg:order-2">
          <span className="w-fit rounded-full border-2 border-paper-light bg-sun px-4 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink shadow-sticker-sm">
            Involucrate
          </span>
          <h3 className="title font-display text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-5xl">
            {title}
          </h3>

          <p className="text max-w-prose text-base font-semibold leading-relaxed text-paper-light/80">
            {text}
          </p>

          {linkHref && linkText && (
            <Link href={linkHref} className={`btn w-fit ${getButtonClass('accent')}`}>
              {linkText}
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
