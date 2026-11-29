'use client';

import React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap/dist/gsap';

const BONE_COUNT = 15;

/**
 * Deterministic bone layout so server and client markup match.
 * Negative animation delays place bones mid-flight as soon as the loader opens.
 */
const BONES = Array.from({ length: BONE_COUNT }, (_, index) => {
  const progress = (index * 0.618033988749895) % 1;

  return {
    id: index,
    top: `${5 + ((index * 47) % 70)}%`,
    scale: 0.55 + (((index * 37) % 100) / 100) * 1.05,
    rotation: -14 + ((index * 41) % 29),
    opacity: 0.16 + (((index * 29) % 100) / 100) * 0.24,
    duration: 10 + ((index * 17) % 5),
    delay: -(progress * 12),
    zIndex: index,
  };
});

/**
 * Animated loading screen component with floating bones and pulsing text.
 *
 * Displays a forest-green sticker overlay with drifting bone graphics and a pulsing
 * "Cargando..." message. The bones start mid-flight through negative CSS animation
 * delays, so they are visible even when the loader only appears for a moment.
 *
 * @returns {React.ReactElement} The rendered loading screen
 *
 * @example
 * // Basic usage
 * <Loader />
 *
 * @example
 * // Conditional rendering during loading states
 * {isLoading && <Loader />}
 */
export default function Loader(): React.ReactElement {
  const root = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set('.loading-dot', { opacity: 0 });
      gsap
        .timeline({ repeat: -1 })
        .to('.loading-dot', {
          opacity: 1,
          duration: 0.25,
          stagger: 0.25,
          ease: 'power1.inOut',
        })
        .to(
          '.loading-dot',
          {
            opacity: 0,
            duration: 0.25,
            stagger: 0.25,
            ease: 'power1.inOut',
          },
          '+=0.25'
        );
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-green-forest"
    >
      {/* Layer of drifting bones */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {BONES.map((bone) => (
          <div
            key={bone.id}
            aria-hidden="true"
            className="animate-bone-drift absolute left-0 top-0 motion-reduce:hidden"
            style={{
              top: bone.top,
              opacity: bone.opacity,
              zIndex: bone.zIndex,
              animationDuration: `${bone.duration}s`,
              animationDelay: `${bone.delay}s`,
            }}
          >
            <img
              src="/hueso-200.webp"
              alt=""
              aria-hidden="true"
              className="h-auto w-24 sm:w-32 md:w-[200px]"
              style={{ transform: `scale(${bone.scale}) rotate(${bone.rotation}deg)` }}
            />
          </div>
        ))}
      </div>

      {/* Logo + text */}
      <div className="relative z-20 flex flex-col items-center px-6">
        <span className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4 border-paper-light bg-paper-light p-2 shadow-sticker-lg sm:h-44 sm:w-44 md:h-56 md:w-56">
          <img
            src="/logo300.webp"
            alt="Por los Animales Maldonado"
            className="h-full w-full object-contain"
          />
        </span>

        <p
          role="status"
          aria-live="polite"
          className="mt-5 select-none text-center font-display text-3xl font-extrabold leading-none text-paper-light"
        >
          Cargando
          <span className="loading-dot" aria-hidden="true">
            .
          </span>
          <span className="loading-dot" aria-hidden="true">
            .
          </span>
          <span className="loading-dot" aria-hidden="true">
            .
          </span>
        </p>
      </div>
    </div>
  );
}
