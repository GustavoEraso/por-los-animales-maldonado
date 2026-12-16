import Image from 'next/image';
import PayPalProvider from '@/components/PaypalProvider';
import PayPalSuscriptionButton from '@/elements/PayPalSuscriptionButton';
import Hero from '@/components/Hero';
import { SITE_URL } from '@/lib/site';
import type { Metadata } from 'next';

export const generateMetadata = (): Metadata => {
  return {
    title: 'Donaciones por suscripción',
    description:
      'Hacé un aporte mensual por PayPal para sostener la atención veterinaria, el alimento y los insumos de los animales rescatados por Por Los Animales Maldonado.',
    alternates: {
      canonical: `${SITE_URL}/donaciones/paypalsuscripciones`,
    },
    openGraph: {
      url: `${SITE_URL}/donaciones/paypalsuscripciones`,
    },
  };
};

export default function PaypalSuscripciones() {
  const subscriptionPlans: [string, string][] = [
    ['5', 'P-3EE21900BN8910020NCEVJ2Q'],
    ['10', 'P-99636697VT8227923NCEVLHY'],
    ['15', 'P-60W02761U5641694CNCEVLYI'],
    ['25', 'P-2GX87339XA132745GNCEVMNY'],
    ['40', 'P-6AP12095F0757022BNCEVMYQ'],
    ['50', 'P-8SW81233BH004120DNCEVM7Y'],
    ['75', 'P-4W410887VS320334NNCEVNHI'],
    ['100', 'P-9UA87528FR860041CNCEVPQA'],
  ];
  return (
    <div className="min-h-screen bg-paper">
      <Hero title="Paypal suscripciones" />
      <section className="flex flex-col items-center justify-center p-8 w-full   text-ink text-lg">
        <p className="max-w-7xl">
          Las suscripciones económicas de ustedes son nuestro respaldo fundamental para continuar
          con nuestra labor. Los aportes recurrentes se destinan principalmente a cubrir atención
          veterinaria (cirugías, tratamientos, análisis, medicación, honorarios) y también a la
          compra de insumos y alimento para nuestros rescatados.
        </p>
      </section>

      <PayPalProvider type="subscription">
        {/* PayPal suscribirse */}
        <article className="mx-auto my-8 flex w-[calc(100%-2rem)] max-w-5xl flex-col items-center justify-between gap-10 rounded-sticker-lg border-4 border-paper-light bg-paper-light p-6 shadow-sticker sm:p-8">
          <Image src="/paypal-3.svg" alt="logo paypal" width={300} height={80} />

          <p className="font-display text-xl font-extrabold text-ink">
            Planes de suscripción mensual
          </p>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 w-full h-full place-items-center max-w-xl">
            {subscriptionPlans.map(([amount, planId], index) => (
              <PayPalSuscriptionButton
                key={planId + amount + index}
                label={amount}
                planId={planId}
              />
            ))}

            {/* <PayPalSuscriptionButton  /> */}
          </section>
        </article>
      </PayPalProvider>
    </div>
  );
}
