import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

import { navLinks } from '@/lib/navLinks';
import { FacebookIcon, InstagramIcon, PetsIcon } from '../Icons';
import SmartLink from '@/lib/SmartLink';

const FOOTER_ADOPTED_LINK = {
  id: 'LINKSADOPTADOS',
  name: 'ADOPTADOS',
  url: '/adopta/adoptados',
};

/**
 * Website footer with navigation, social links and the donation call to action.
 *
 * @returns The rendered footer
 *
 * @example
 * <Footer />
 */
export default function Footer(): React.ReactElement {
  return (
    <footer className="relative mt-16 rounded-t-[3rem] border-t-4 border-paper-light bg-ink text-paper-light">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 pb-4 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1.3fr_1fr] lg:px-8">
        <div className="flex flex-col gap-5">
          <Link href="/" aria-label="Inicio" className="flex items-center gap-3">
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-paper-light bg-paper-light p-1 shadow-sticker-sm">
              <Image
                src="/logo300.webp"
                alt="Logo de Por los Animales Maldonado"
                width={256}
                height={256}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-display text-2xl font-extrabold leading-none tracking-tight">
              PLAM
              <span className="mt-1 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-paper-light/60">
                Por los Animales Maldonado
              </span>
            </span>
          </Link>

          <p className="max-w-xs text-sm font-semibold leading-relaxed text-paper-light/70">
            Rescatamos, cuidamos y buscamos un hogar para perros y gatos en Maldonado, Uruguay.
          </p>

          <div className="flex gap-2">
            <a
              href="https://www.facebook.com/PorLosAnimalesMaldonado"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Enlace a Facebook"
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-paper-light/30 text-paper-light transition-colors hover:border-sun hover:bg-sun hover:text-ink"
            >
              <FacebookIcon size={20} color="currentColor" title="Facebook" />
            </a>
            <a
              href="https://www.instagram.com/porlosanimales_maldonado/?hl=es"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Enlace a Instagram"
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-paper-light/30 text-paper-light transition-colors hover:border-sun hover:bg-sun hover:text-ink"
            >
              <InstagramIcon size={20} color="currentColor" title="Instagram" />
            </a>
          </div>
        </div>

        <nav aria-label="Enlaces del sitio" className="grid grid-cols-2 gap-x-6 gap-y-5">
          {navLinks.map((link) => {
            const footerChildren =
              link.url === '/adopta' ? [...(link.childs ?? []), FOOTER_ADOPTED_LINK] : link.childs;

            return (
              <div key={`${link.id}-footer`} className="flex flex-col gap-1.5">
                <Link
                  href={link.url}
                  aria-label={`Enlace a ${link.name}`}
                  className="font-display text-base font-extrabold text-paper-light hover:text-sun"
                >
                  {link.name}
                </Link>
                {footerChildren?.map((child) => (
                  <Link
                    key={`${child.id}-footer`}
                    href={child.url}
                    aria-label={`Enlace a ${child.name}`}
                    className="text-[11px] font-bold uppercase leading-snug tracking-wide text-paper-light/50 hover:text-sun"
                  >
                    {child.name}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="flex flex-col gap-4">
          <p className="handwritten text-3xl leading-tight text-paper-light">
            Porque ellos también merecen una{' '}
            <span className="brush-underline text-sun">segunda oportunidad</span>.
          </p>
          <a
            href="mailto:porlosanimalesmaldo@gmail.com"
            className="break-all text-sm font-bold text-paper-light/70 underline decoration-sun decoration-2 underline-offset-4 hover:text-sun"
          >
            porlosanimalesmaldo@gmail.com
          </a>
          <SmartLink href="/donaciones" variant="donate" className="w-fit px-5 py-2.5 text-sm">
            Doná ahora
            <span aria-hidden="true">→</span>
          </SmartLink>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 pb-6 pt-2 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <p className="text-xs font-semibold text-paper-light/50">
          © 2026 Por los Animales Maldonado
          <span className="mx-2">|</span>
          Desarrollado por{' '}
          <a
            href="https://gustavoeraso.com"
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="font-bold text-paper-light/80 hover:text-sun"
          >
            Gustavo Eraso
          </a>
        </p>
        <span className="flex items-center gap-1 rounded-full bg-paper-light/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-paper-light/60">
          <PetsIcon size={14} color="currentColor" title="Huella" />
          Desde 2012
        </span>
      </div>
    </footer>
  );
}
