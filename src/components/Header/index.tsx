'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import SmartLink from '@/lib/SmartLink';
import { navLinks } from '@/lib/navLinks';
import { auth } from '@/firebase';
import { logger } from '@/lib/logger';
import {
  ChevronDownIcon,
  HeartIcon,
  HomeIcon,
  MenuIcon,
  PetsIcon,
  StarIcon,
  UserIcon,
  XIcon,
} from '../Icons';

/**
 * Main navigation header for the public site.
 *
 * Renders a sticky cream bar with the PLAM logo, rounded navigation pills,
 * authentication actions and a full-screen mobile menu.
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

  const getNavIcon = (url: string): React.ReactNode => {
    switch (url) {
      case '/':
        return <HomeIcon size={18} color="currentColor" title="Inicio" />;
      case '/adopta':
        return <PetsIcon size={18} color="currentColor" title="Adoptá" />;
      case '/donaciones':
        return <HeartIcon size={18} color="currentColor" title="Doná" />;
      case '/involucrate':
        return <StarIcon size={18} color="currentColor" title="Involucrate" />;
      case '/nosotros':
        return <UserIcon size={18} color="currentColor" title="Nosotros" />;
      default:
        return null;
    }
  };

  return (
    <header className="sticky top-0 z-[60] w-full border-b-2 border-ink/10 bg-paper">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <SmartLink
          href="/"
          className="flex shrink-0 items-center gap-2"
          aria-label="Ir al inicio - Por los animales Maldonado"
        >
          <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-ink/10 bg-paper-light p-1 shadow-sticker-sm">
            <img
              className="block h-full w-full object-contain"
              src="/logo300.webp"
              alt="Logo de Por los Animales Maldonado"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              PLAM
            </span>
            <span className="mt-0.5 hidden text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink/55 sm:block">
              Por los Animales Maldonado
            </span>
          </span>
        </SmartLink>

        <nav className="hidden xl:block" aria-label="Navegación principal">
          <ul className="flex items-center gap-1.5">
            {navLinks.map((link) => (
              <li className="group relative" key={`${link.id}-desktop`}>
                <SmartLink
                  href={link.url}
                  aria-label={`Enlace a ${link.name}`}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink/10 bg-paper-light px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-ink shadow-sticker-sm transition-colors hover:bg-sun"
                >
                  {getNavIcon(link.url)}
                  {link.name}
                  {link.childs && (
                    <ChevronDownIcon size={12} color="currentColor" title="Expandir menú" />
                  )}
                </SmartLink>

                {link.childs && (
                  <ul className="absolute left-0 top-full z-10 hidden min-w-56 flex-col gap-1 rounded-sticker-lg border-2 border-ink/10 bg-paper-light p-2 text-ink shadow-sticker group-hover:flex">
                    {link.childs.map((child) => (
                      <li key={`${child.id}-desktop`}>
                        <SmartLink
                          href={child.url}
                          className="block rounded-full px-3 py-2 text-xs font-extrabold uppercase tracking-wide hover:bg-sun"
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

        <div className="hidden items-center gap-2 xl:flex">
          {isUserLoggedIn ? (
            <>
              <SmartLink
                href="/plam-admin/animales/crear"
                variant="secondary"
                className="px-3.5 py-2 text-xs"
              >
                + Nuevo caso
              </SmartLink>
              <SmartLink href="/plam-admin" variant="accent" className="px-3.5 py-2 text-xs">
                Panel
              </SmartLink>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border-2 border-ink/20 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-ink transition-colors hover:bg-sun"
              >
                Salir
              </button>
            </>
          ) : (
            <SmartLink href="/donaciones" variant="donate" className="px-5 py-2.5 text-sm">
              <HeartIcon size={18} color="currentColor" title="Doná ahora" />
              Doná ahora
            </SmartLink>
          )}
        </div>

        <button
          type="button"
          aria-label={visible ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={visible}
          onClick={() => setVisible((previous) => !previous)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink/15 bg-paper-light text-ink shadow-sticker-sm xl:hidden"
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
          className="fixed inset-0 top-20 z-40 flex flex-col overflow-y-auto bg-paper px-4 py-6 text-ink xl:hidden"
          aria-label="Navegación móvil"
        >
          <ul className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <li key={`${link.id}-mobile`}>
                <SmartLink
                  href={link.url}
                  onClick={() => setVisible(false)}
                  aria-label={`Enlace a ${link.name}`}
                  className="flex items-center justify-between rounded-full border-2 border-ink/10 bg-paper-light px-5 py-4 font-display text-xl font-extrabold shadow-sticker-sm hover:bg-sun"
                >
                  <span className="flex items-center gap-2">
                    {getNavIcon(link.url)}
                    {link.name}
                  </span>
                  <span aria-hidden="true">→</span>
                </SmartLink>

                {link.childs && (
                  <ul className="mt-2 flex flex-col gap-1.5 rounded-sticker-lg border-2 border-ink/10 bg-paper-light p-3">
                    {link.childs.map((child) => (
                      <li key={`${child.id}-mobile`}>
                        <SmartLink
                          href={child.url}
                          onClick={() => setVisible(false)}
                          className="block rounded-full px-4 py-2 text-sm font-extrabold uppercase tracking-wide hover:bg-sun"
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
                  className="w-full rounded-full border-2 border-ink/20 px-6 py-3 font-display text-base font-extrabold text-ink hover:bg-sun"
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
                <HeartIcon size={20} color="currentColor" title="Doná ahora" />
                Doná ahora
              </SmartLink>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
