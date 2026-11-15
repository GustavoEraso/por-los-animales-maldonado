import Image from 'next/image';
import Link from 'next/link';
import SmartLink from '@/lib/SmartLink';
import Hero from '@/components/Hero';

import type { Metadata } from 'next';
import ShareButton from '@/elements/ShareButton';
import PayPalDonationButton from '@/elements/PayPalDonationButton';

import PayPalProvider from '@/components/PaypalProvider';
import { ShieldIcon, WhatsAppIcon } from '@/components/Icons';
import ImpactoBanner from '@/components/ImpactoBanner';
import LogoCarousel from '@/components/LogoCarousel';
import SponsorCard from '@/components/SponsorCard';
import { hasSponsorCardContent, isSponsorShownInDonations } from '@/lib/sponsorCard';
import { getSponsorsData, getCarouselsForPlace } from '@/lib/data/sponsors';
import { SponsorType } from '@/types';
import { SITE_URL } from '@/lib/site';

export const generateMetadata = (): Metadata => {
  return {
    title: 'Donaciones',
    description:
      'Colaborá con Por Los Animales Maldonado con aportes económicos, donación de insumos y alimentos. Ayudanos a cubrir la atención veterinaria de los animales rescatados.',
    alternates: {
      canonical: `${SITE_URL}/donaciones`,
    },
    openGraph: {
      title: 'Ellos te necesitan 🐾',
      description: 'Necesitamos de tu ayuda para saldar nuestras deudas!.',
      url: `${SITE_URL}/donaciones`,
      images: [
        {
          url: `${SITE_URL}/og/cachorritos.jpg`,
          width: 1200,
          height: 630,
          alt: 'imagen de cachorritos',
        },
      ],
      type: 'website',
    },
  };
};

export default async function Donaciones() {
  const [sponsors, carousels] = await Promise.all([
    getSponsorsData(),
    getCarouselsForPlace('donaciones'),
  ]);
  const sponsorMap = new Map<string, SponsorType>(sponsors.map((s) => [s.id, s]));
  const cardSponsors = sponsors.filter(
    (sponsor) => isSponsorShownInDonations(sponsor) && hasSponsorCardContent(sponsor)
  );

  return (
    <div className="flex flex-col items-center gap-8 w-full min-h-screen bg-paper">
      <Hero imgURL="/perra-con-panuelo-masticando.webp" imgAlt="una perra mordiendo una botella" />
      <section className="flex flex-col items-center justify-center p-8 w-full   text-ink text-lg">
        <p className="max-w-7xl">
          Los aportes económicos de ustedes son nuestro respaldo para continuar haciendo nuestro
          labor. Son destinados para pagar principalmente atención veterinaria (cirugías,
          tratamientos, análisis, medicación, honorarios), y también para comprar insumos y alimento
          para nuestros rescatados.
        </p>
      </section>
      <section className=" w-full flex flex-col items-center justify-center  bg-paper-light py-6">
        <ImpactoBanner />

        {/* MENCIONANOS Y AYUDANOS */}
        {cardSponsors.length > 0 && (
          <section className="w-full max-w-7xl px-3 py-6">
            <h3
              id="mensiones"
              className="font-display text-3xl font-extrabold text-ink text-center"
            >
              MENCIONANOS Y AYUDANOS!!!
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 w-full py-6 gap-4">
              {cardSponsors.map((sponsor) => (
                <SponsorCard key={sponsor.id} sponsor={sponsor} />
              ))}
            </div>
          </section>
        )}

        {/* APORTES ECONOMICOS */}
        <h3
          id="aportes-economicos"
          className="font-display text-3xl font-extrabold text-ink text-center"
        >
          APORTES ECONOMICOS
        </h3>
        <section className="grid grid-cols-1 sm:grid-cols-2 w-full max-w-7xl py-6 px-3 gap-4">
          {/* PayPal donacion */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <Image src="/paypal-3.svg" alt="logo PayPal" width={300} height={80} />
              <h3 className="font-display text-xl font-extrabold text-ink text-center">
                Donaciones por PayPal
              </h3>
            </header>

            {/* Main - Botones de donación */}
            <main className="w-full flex flex-col gap-4">
              <p className="text-center text-base font-semibold text-ink">
                Para donar por única vez
              </p>
              <section className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full place-items-center">
                <PayPalProvider type="capture">
                  <PayPalDonationButton amount={5} />
                  <PayPalDonationButton amount={10} />
                  <PayPalDonationButton amount={15} />
                  <PayPalDonationButton amount={25} />
                  <PayPalDonationButton amount={40} />
                  <PayPalDonationButton amount={50} />
                  <PayPalDonationButton amount={75} />
                  <PayPalDonationButton amount={100} />
                </PayPalProvider>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full max-w-md">
              <p className="text-base font-semibold text-ink mb-3">
                ¿Preferís donar todos los meses?
              </p>
              <p className="text-sm mb-4">
                Suscribite y hacé una donación automática mensual por el monto que elijas.
              </p>
              <Link
                href="/donaciones/paypalsuscripciones"
                className="inline-block rounded-full border-2 border-paper-light bg-[#0070ba] px-5 py-3 text-center font-display text-sm font-extrabold uppercase tracking-wide text-white shadow-sticker-sm transition-colors hover:bg-[#005ea6]"
              >
                Ver planes de suscripción
              </Link>
            </footer>
          </article>

          {/* Mercado Pago */}
          <article className="flex flex-col items-center justify-between rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <Image
                src="/Mercado-Pago-Logo-300x80.webp"
                alt="logo mercado pago"
                width={300}
                height={80}
              />
              <h3 className="font-display text-xl font-extrabold text-ink text-center">
                Donaciones por Mercado Pago
              </h3>
            </header>

            {/* Main - Botones de donación */}
            <main className="w-full flex flex-col gap-4">
              <p className="text-center text-base font-semibold text-ink">Elegí el monto a donar</p>
              <section className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full place-items-center">
                <SmartLink
                  href="https://mpago.la/1wGBy73"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $50
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/2rEweLb"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $100
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/2CwawDF"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $200
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/1NDdWeX"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $500
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/16nU73n"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $1000
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/2L5g2xM"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  $1500
                </SmartLink>
                <SmartLink
                  href="https://mpago.la/31eZYyd"
                  className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none md:col-span-2"
                >
                  $2000
                </SmartLink>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full max-w-md">
              <p className="text-base font-semibold text-ink mb-3">
                ¿Preferís donar todos los meses?
              </p>
              <p className="text-sm mb-4">
                Suscribite y hacé una donación automática mensual. ¡Es súper simple!
              </p>
              <SmartLink
                href="https://www.mercadopago.com.uy/subscriptions/checkout?preapproval_plan_id=2c9380848dc7c6e8018dd0ac13f8052e"
                className="flex w-full items-center justify-center rounded-full border-2 border-ink/10 bg-sun px-6 py-4 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-sunset hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                Suscripción mensual
              </SmartLink>
            </footer>
          </article>

          {/* MiDinero */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Transferencias MiDinero
              </h3>
              <Image
                src="/midinero-mastercard-logo-blue.svg"
                alt="logo Mi Dinero"
                width={300}
                height={80}
              />
            </header>

            {/* Main - Visualización */}
            <main className="w-full flex flex-col items-center gap-6">
              <section className="animate-rise relative min-h-40 w-full flex items-center justify-center">
                <Image
                  className="-rotate-6"
                  src="/md-hero-telefono-espacio.webp"
                  alt="Transferencia MiDinero"
                  width={200}
                  height={80}
                />
                <Image
                  className="animate-bounce absolute translate-x-12 rotate-12"
                  src="/md-hero-tarjeta.webp"
                  alt="Tarjeta MiDinero"
                  width={120}
                  height={80}
                />
              </section>

              <mark className="rounded-full border-2 border-paper-light bg-green-forest px-6 py-3 text-center text-paper-light shadow-sticker-sm">
                <p className="font-bold text-xl">
                  Cuenta: <span className="font-extrabold">679131</span>
                </p>
              </mark>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full">
              <p className="text-base font-semibold text-ink">
                Transferí directamente a nuestra cuenta MiDinero para ayudar a nuestros rescatados
              </p>
            </footer>
          </article>

          {/* Lopez quintana dinero */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Donación Directa en Veterinaria
              </h3>
              <Image
                className="object-contain"
                src="/lopezquintana-logo.webp"
                alt="logo López Quintana"
                width={300}
                height={80}
              />
            </header>

            {/* Main - Información de contacto */}
            <main className="w-full max-w-md flex flex-col gap-4">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3">Ubicación</h4>
                <p className="text-base mb-1">
                  <strong>Dirección:</strong> 25 de mayo 890, Maldonado
                </p>
              </section>

              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3">Teléfonos</h4>
                <div className="flex flex-wrap justify-center gap-2">
                  <a
                    href="tel:+59842223864"
                    className="rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-bold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-colors hover:bg-green-dark"
                  >
                    4222-3864
                  </a>
                  <a
                    href="tel:+59891929271"
                    className="rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-bold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-colors hover:bg-green-dark"
                  >
                    091 929 271
                  </a>
                </div>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full">
              <p className="text-base font-semibold text-ink mb-3">
                Podés colaborar directamente en López Quintana a nuestro nombre
              </p>
              <p className="text-sm text-ink">
                📧 Envianos el comprobante a:{' '}
                <a
                  href="mailto:porlosanimalesmaldo@gmail.com"
                  className="text-signal hover:text-signal font-bold underline"
                >
                  porlosanimalesmaldo@gmail.com
                </a>
              </p>
            </footer>
          </article>

          {/* 3IMPACTO */}
          <article className="sm:col-span-2 flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Comunidad
              </h3>
              <Image
                className="object-contain"
                src="/LogoImpactoBig.svg"
                alt="logo Comunidad 3IMPACTO"
                width={300}
                height={80}
              />
            </header>

            {/* Main  */}
            <main className="w-full max-w-md sm:max-w-full flex flex-col gap-4 ">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3">Ubicación</h4>
                <p className="text-base mb-1">
                  3Impacto es una plataforma que impulsa proyectos con impacto social y ambiental. A
                  través de su sistema de “escudos”, permite que personas y empresas apoyen causas
                  reales y transparentes.
                </p>
                <p className="text-base mb-1">
                  Gracias a esta alianza, PLAM suma una herramienta que facilita recibir apoyo,
                  financiar rescates y seguir mejorando la atención, rehabilitación y adopción de
                  nuestros peludos.
                </p>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full">
              <h4 className="font-display text-lg font-extrabold text-ink mb-3">Quiero unirme!</h4>
              <div className="flex flex-col justify-center items-center gap-2">
                <p className="text-base mb-1">
                  Cada escudo adquirido en 3Impacto ayuda directamente a que podamos continuar
                  nuestro trabajo con los peludos.{' '}
                </p>
                <SmartLink
                  href="https://3impacto.eco/marketplace/proyecto-plam"
                  className="flex items-center justify-center gap-2 rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-bold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-colors hover:bg-green-dark"
                >
                  Adquirir escudo <ShieldIcon size={30} color="white" />
                </SmartLink>
              </div>
            </footer>
          </article>
        </section>

        <h3
          id="donacion-de-insumos"
          className="font-display text-3xl font-extrabold text-ink text-center"
        >
          DONACIÓN DE INSUMOS
        </h3>

        {/* DONACION DE INSUMOS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 w-full max-w-7xl py-6 px-3 gap-4">
          {/* Lopez quintana insumos */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Donación de Insumos
              </h3>
              <Image
                className="object-contain"
                src="/lopezquintana-logo.webp"
                alt="logo López Quintana"
                width={300}
                height={80}
              />
            </header>

            {/* Main - Información de contacto */}
            <main className="w-full max-w-md flex flex-col gap-4">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3">Ubicación</h4>
                <p className="text-base mb-1">
                  <strong>Dirección:</strong> 25 de mayo 890, Maldonado
                </p>
              </section>

              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3">Teléfonos</h4>
                <div className="flex flex-wrap justify-center gap-2">
                  <a
                    href="tel:+59842223864"
                    className="rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-bold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-colors hover:bg-green-dark"
                  >
                    4222-3864
                  </a>
                  <a
                    href="tel:+59891929271"
                    className="rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-bold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-colors hover:bg-green-dark"
                  >
                    091 929 271
                  </a>
                </div>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full">
              <p className="text-base font-semibold text-ink mb-3">
                Podés donar medicamentos e insumos y dejarlos en la veterinaria a nuestro nombre
              </p>
              <p className="text-sm text-ink">
                Siempre necesitamos: <mark className="bg-amber-sunset/30 px-1">pipetas</mark>,{' '}
                <mark className="bg-amber-sunset/30 px-1">collares antipulgas</mark>,{' '}
                <mark className="bg-amber-sunset/30 px-1">pastillas antiparasitarias</mark> y más.
                ¡Todo suma!
              </p>
            </footer>
          </article>

          {/* Raciones la coronilla */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Donación de Ración
              </h3>
              <Image
                className="object-contain"
                src="/raciones-la-coronilla.webp"
                alt="logo Raciones La Coronilla"
                width={300}
                height={80}
              />
            </header>

            {/* Main */}
            <main className="w-full max-w-md flex flex-col gap-4">
              <section className="flex flex-col  items-center justify-center rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <h4 className="font-display text-lg font-extrabold text-ink mb-3"> Contacto</h4>
                <SmartLink
                  href="https://wa.me/59899160536"
                  className="rounded-full flex items-center justify-center gap-2 max-w-fit border-2 border-paper-light bg-green-forest px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wide text-paper-light shadow-sticker-sm mt-2"
                >
                  <WhatsAppIcon size={20} color="white" /> 099 160 536
                </SmartLink>
              </section>
            </main>

            {/* Footer */}
            <footer className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center w-full">
              <p className="text-base font-semibold text-ink mb-2">🙌 Donación a precio de costo</p>
              <p className="text-sm text-ink">
                Podés donar ración a través de Raciones La Coronilla,
                <mark className="bg-amber-sunset/30 px-1 ml-1">nos deja a precio de costo</mark>
              </p>
            </footer>
          </article>
        </section>

        {/* OTRAS FORMAS DE APORTAR */}
        <h3
          id="donacion-de-insumos"
          className="font-display text-3xl font-extrabold text-ink text-center"
        >
          OTRAS FORMAS DE APORTAR
        </h3>

        <section className="grid grid-cols-1 sm:grid-cols-2 w-full max-w-7xl py-6 px-3 gap-4">
          {/* TRANSITORIO */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Ser Hogar Transitorio
              </h3>
              <Image
                className="object-cover"
                src="/perrito-negro-dormido.webp"
                alt="perrito dormido en hogar transitorio"
                width={300}
                height={200}
              />
            </header>

            {/* Main */}
            <main className="w-full flex flex-col items-center gap-4">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <p className="text-base text-ink leading-relaxed">
                  Prestás un espacio seguro mientras nosotros nos encargamos de{' '}
                  <mark className="bg-amber-sunset/30 px-1">alimento</mark>,{' '}
                  <mark className="bg-amber-sunset/30 px-1">atención veterinaria</mark> y{' '}
                  <mark className="bg-amber-sunset/30 px-1">búsqueda de hogar definitivo</mark>
                </p>
              </section>
            </main>

            {/* Footer */}
            <footer className="w-full flex justify-center">
              <SmartLink href="/involucrate#transitorio" variant="primary">
                Más Información →
              </SmartLink>
            </footer>
          </article>

          {/* TRASLADOS SOLIDARIOS */}
          <article className="flex flex-col items-center rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker w-full py-8 px-4 gap-6">
            {/* Header */}
            <header className="flex flex-col items-center gap-4 w-full">
              <h3 className="font-display text-2xl font-extrabold text-ink text-center text-balance">
                Traslados Solidarios
              </h3>
              <Image
                className="object-cover"
                src="/perrito-negro-respaldo.webp"
                alt="perrito en auto esperando traslado"
                width={300}
                height={200}
              />
            </header>

            {/* Main */}
            <main className="w-full flex flex-col items-center gap-4">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center">
                <p className="text-base text-ink leading-relaxed mb-3">
                  ¿Tenés <mark className="bg-amber-sunset/30 px-1">auto</mark> y un{' '}
                  <mark className="bg-amber-sunset/30 px-1">rato libre</mark>?
                </p>
                <p className="text-base text-ink leading-relaxed">
                  Podés ayudarnos llevando animalitos a la veterinaria o a su hogar de tránsito. ¡Es
                  una gran forma de sumar! 🚗
                </p>
              </section>
            </main>

            {/* Footer */}
            <footer className="w-full flex justify-center">
              <SmartLink href="/involucrate#transitorio" variant="primary">
                Más Información →
              </SmartLink>
            </footer>
          </article>
        </section>

        <section className="flex flex-col items-center justify-center w-full max-w-7xl px-3 gap-4">
          <article className="flex w-full flex-col items-center gap-6 rounded-sticker border-4 border-paper-light bg-green-forest/10 px-4 py-8 shadow-sticker sm:col-span-2">
            {/* Header */}
            <header className="w-full text-center">
              <h3 className="font-bold text-ink text-4xl text-balance mb-2">
                Todo ayuda, todo suma
              </h3>
            </header>

            {/* Main */}
            <main className="w-full flex flex-col items-center gap-4">
              <section className="rounded-2xl border-2 border-ink/10 bg-paper p-4 text-center max-w-2xl">
                <p className="text-base text-ink leading-relaxed">
                  Si querés colaborar con otro tipo de donaciones, como{' '}
                  <mark className="bg-amber-sunset/30 px-1">mantas</mark>,{' '}
                  <mark className="bg-amber-sunset/30 px-1">cuchas</mark> u{' '}
                  <mark className="bg-amber-sunset/30 px-1">otros elementos útiles</mark>, no dudes
                  en escribirnos. ¡Gracias por tu ayuda!
                </p>
              </section>
            </main>

            {/* Footer */}
            <footer className="w-full flex flex-col items-center gap-2">
              <p className="text-ink font-semibold">Correo electrónico:</p>
              <a
                href="mailto:porlosanimalesmaldo@gmail.com"
                className="text-signal hover:text-signal font-bold text-lg underline"
              >
                porlosanimalesmaldo@gmail.com
              </a>
            </footer>
          </article>
        </section>

        <section className="flex flex-col items-center justify-center p-8 gap-8 w-full max-w-7xl font-semibold text-ink text-lg  ">
          <h3 className="text-3xl font-bold">Tu ayuda cambia vidas 🐾</h3>
          <p>
            Gracias a tu ayuda, podemos alimentar, cuidar y encontrar un hogar para cientos de
            animales en situación de calle. Cada donación, por pequeña que sea, hace una gran
            diferencia.
          </p>
          <p>
            💗 <strong>¿No podés donar ahora?</strong> También podés ayudar compartiendo esta página
            con tus amigos, en redes sociales o con quien quieras.
          </p>
          <p>¡Entre todos hacemos posible el cambio!</p>
          <ShareButton variant="primary" />
        </section>
      </section>
      {/* Sponsors carousel */}
      {carousels.length > 0 && (
        <section className="flex flex-col items-center justify-center w-full py-12">
          {carousels.map((carousel) => {
            const logos = carousel.sponsorIds
              .map((id) => sponsorMap.get(id))
              .filter((s): s is SponsorType => s !== undefined)
              .map((s) => ({ src: s.image.imgUrl, alt: s.image.imgAlt, href: s.href }));
            return logos.length > 0 ? (
              <LogoCarousel
                key={carousel.id}
                speed={carousel.speed}
                reverse={carousel.direction === 'reverse'}
                logos={logos}
              />
            ) : null;
          })}
        </section>
      )}
    </div>
  );
}
