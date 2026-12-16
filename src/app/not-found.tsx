import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getButtonClass } from '@/lib/uiStyles';

export const metadata: Metadata = {
  title: 'Ups! Página no encontrada - Por los Animales Maldonado',
  description: 'La página que buscás no existe en Por los Animales Maldonado.',
};

export default function NotFound(): React.ReactElement {
  return (
    <div className="flex min-h-dvh animate-rise flex-col items-center justify-center gap-5 bg-paper p-5 text-center">
      <Image
        className="animate-bounce"
        src="/hueso-200.webp"
        alt="Página no encontrada"
        width={200}
        height={200}
      />
      <h1 className="font-display text-6xl font-extrabold leading-none text-ink">404</h1>
      <p className="text-balance text-base font-medium text-ink/60">
        La página que buscás no existe
      </p>

      <Link href="/" className={getButtonClass('primary')}>
        Volver al inicio
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
