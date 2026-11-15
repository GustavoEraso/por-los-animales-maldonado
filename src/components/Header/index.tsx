'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import SmartLink from '@/lib/SmartLink';
import { navLinks } from '@/lib/navLinks';
import { auth } from '@/firebase';
import { logger } from '@/lib/logger';
import { ChevronDownIcon, MenuIcon, XIcon } from '../Icons';

/**
 * Main navigation header for the public site.
 *
 * Renders a sticky black bar with the PLAM logo, desktop navigation with
 * dropdowns, authentication actions and a full-screen mobile menu.
 *
 * @returns The rendered header
 *
 * @example
 * <Header />
 */
export default function Header(): React.ReactElement {
  const router = useRouter();

  const [isUserLoggedIn, setIsUserLoggedIn] = useState<boolean>(false);
  const [visible, setVisible] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsUserLoggedIn(Boolean(user));
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.body.style.overflow = visible ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [visible]);

  const handleLogout = (): void => {
    signOut(auth)
      .then(() => {
        router.replace('/');
      })
      .catch((error) => {
        logger({
          level: 'error',
          code: 'LOGOUT_ERROR',
          message: 'Error al cerrar sesión:',
          data: error,
        });
      });
  };

  return (
    <header className="sticky top-0 z-[60] w-full border-b-4 border-ink bg-ink text-paper">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        <SmartLink
          href="/"
          className="flex shrink-0 items-center gap-3"
          aria-label="Ir al inicio - Por los animales Maldonado"
        >
          <span className="flex h-11 w-11 items-center justify-center border-2 border-ink bg-paper p-1 shadow-brutal-sm sm:h-12 sm:w-12">
            <img
              className="block h-full w-full object-contain"
              src="/logo300.webp"
              alt="Logo de Por los Animales Maldonado"
            />
          </span>
          <span className="hidden font-display text-xl uppercase leading-none tracking-tight text-paper sm:block">
            PLAM
            <span className="mt-1 block font-sans text-[9px] font-semibold tracking-[0.18em] text-paper/70">
              Por los Animales Maldonado
            </span>
          </span>
        </SmartLink>

        <nav className="hidden lg:block" aria-label="Navegación principal">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li className="group relative" key={`${link.id}-desktop`}>
                <SmartLink
                  href={link.url}
                  aria-label={`Enlace a ${link.name}`}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold uppercase tracking-wide text-paper transition-colors hover:bg-paper hover:text-ink"
                >
                  {link.name}
                  {link.childs && (
                    <ChevronDownIcon size={12} color="currentColor" title="Expandir menú" />
                  )}
                </SmartLink>

                {link.childs && (
                  <ul className="absolute left-0 top-full z-10 hidden min-w-56 flex-col border-2 border-ink bg-paper-light p-2 text-ink shadow-brutal group-hover:flex">
                    {link.childs.map((child) => (
                      <li key={`${child.id}-desktop`}>
                        <SmartLink
                          href={child.url}
                          className="block px-3 py-2 text-xs font-bold uppercase tracking-wide hover:bg-sun"
                          aria-label={`Enlace a ${child.name}`}
                        >
                          {child.name}
                        </SmartLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isUserLoggedIn ? (
            <>
              <SmartLink
                href="/plam-admin/animales/crear"
                variant="secondary"
                className="px-3 py-2 text-xs"
              >
                + Nuevo caso
              </SmartLink>
              <SmartLink href="/plam-admin" variant="accent" className="px-3 py-2 text-xs">
                Panel
              </SmartLink>
              <button
                type="button"
                onClick={handleLogout}
                className="border-2 border-paper px-3 py-2 text-xs font-bold uppercase tracking-wide text-paper transition-colors hover:bg-paper hover:text-ink"
              >
                Salir
              </button>
            </>
          ) : (
            <SmartLink href="/donaciones" variant="donate" className="px-4 py-2 text-xs">
              Doná ahora
              <span aria-hidden="true">→</span>
            </SmartLink>
          )}
        </div>

        <button
          type="button"
          aria-label={visible ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={visible}
          onClick={() => setVisible((previous) => !previous)}
          className="inline-flex h-10 w-10 items-center justify-center border-2 border-paper text-paper lg:hidden"
        >
          {visible ? (
            <XIcon size={22} color="currentColor" title="Cerrar menú" />
          ) : (
            <MenuIcon size={22} color="currentColor" title="Abrir menú" />
          )}
        </button>
      </div>

      {visible && (
        <nav
          className="fixed inset-0 top-16 z-40 flex flex-col overflow-y-auto bg-paper px-4 py-6 text-ink sm:top-20 lg:hidden"
          aria-label="Navegación móvil"
        >
          <ul className="flex flex-col divide-y-2 divide-ink border-y-2 border-ink">
            {navLinks.map((link) => (
              <li key={`${link.id}-mobile`} className="py-1">
                <SmartLink
                  href={link.url}
                  onClick={() => setVisible(false)}
                  aria-label={`Enlace a ${link.name}`}
                  className="flex items-center justify-between px-2 py-3 font-display text-2xl uppercase leading-none tracking-tight hover:bg-sun"
                >
                  {link.name}
                  <span aria-hidden="true">→</span>
                </SmartLink>

                {link.childs && (
                  <ul className="flex flex-col gap-1 pb-3 pl-4">
                    {link.childs.map((child) => (
                      <li key={`${child.id}-mobile`}>
                        <SmartLink
                          href={child.url}
                          onClick={() => setVisible(false)}
                          className="block border-l-2 border-ink px-3 py-1.5 text-sm font-bold uppercase tracking-wide hover:bg-sun"
                          aria-label={`Enlace a ${child.name}`}
                        >
                          {child.name}
                        </SmartLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-3">
            {isUserLoggedIn ? (
              <>
                <SmartLink
                  href="/plam-admin/animales/crear"
                  variant="secondary"
                  onClick={() => setVisible(false)}
                  className="w-full"
                >
                  + Nuevo caso
                </SmartLink>
                <SmartLink
                  href="/plam-admin"
                  variant="primary"
                  onClick={() => setVisible(false)}
                  className="w-full"
                >
                  Panel
                </SmartLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full border-2 border-ink px-6 py-3 font-display text-sm uppercase tracking-wide hover:bg-sun"
                >
                  Salir
                </button>
              </>
            ) : (
              <SmartLink
                href="/donaciones"
                variant="donate"
                onClick={() => setVisible(false)}
                className="w-full"
              >
                Doná ahora
                <span aria-hidden="true">→</span>
              </SmartLink>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
