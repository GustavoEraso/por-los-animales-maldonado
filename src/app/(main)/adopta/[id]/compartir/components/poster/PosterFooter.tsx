import NextImage from 'next/image';
import QRCode from 'react-qr-code';

import { formatPhone } from '@/lib/formatPhone';
import type { WpContactType } from '@/types';

interface PosterFooterProps {
  /** Animal id used in the QR and public URL. */
  animalId: string;
  /** Available WhatsApp contacts. */
  contacts: WpContactType[];
  /** Indexes of the selected contacts. */
  selectedContacts: number[];
}

/**
 * Compact contact strip for the individual adoption poster.
 *
 * Each element has its own sticker box so the photo stays visible between them.
 * The QR renders directly with its own white background, without a wrapper.
 *
 * @param props - Animal id, contacts and selected indexes
 * @returns The poster footer
 *
 * @example
 * <PosterFooter animalId="118" contacts={contacts} selectedContacts={[0]} />
 */
export default function PosterFooter({
  animalId,
  contacts,
  selectedContacts,
}: PosterFooterProps): React.ReactElement {
  const visibleContacts = selectedContacts
    .map((index) => contacts[index])
    .filter((contact): contact is WpContactType => Boolean(contact))
    .slice(0, 2);
  const publicUrl = `www.porlosanimalesmaldonado.org/adopta/${animalId}`;

  return (
    <footer className="flex w-full items-center gap-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-paper-light bg-paper-light p-0.5 shadow-sticker-sm">
        <NextImage
          src="/logo300.webp"
          alt="Por los Animales Maldonado"
          width={40}
          height={40}
          className="h-full w-full object-contain"
        />
      </span>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {visibleContacts.length > 0 ? (
          visibleContacts.map((contact) => (
            <span
              key={contact.phone}
              className="w-fit max-w-full truncate rounded-full border-2 border-paper-light bg-sun px-2 py-0.5 text-[10px] font-extrabold leading-tight text-ink shadow-sticker-sm"
            >
              {formatPhone({
                countryCode: contact.countryCode,
                phone: contact.phone,
              })}
            </span>
          ))
        ) : (
          <span className="w-fit rounded-full border border-ink/10 bg-paper-light/90 px-2 py-0.5 text-[10px] font-extrabold leading-tight text-ink/70">
            Escribinos para adoptar
          </span>
        )}

        <span className="max-w-full truncate rounded-full border border-ink/10 bg-paper-light/90 px-2 py-0.5 text-[7px] font-semibold leading-none text-ink/60">
          {publicUrl}
        </span>
      </div>

      <span className="shrink-0 rotate-2 rounded-md border-2 border-paper-light bg-paper-light p-0.5 shadow-sticker-sm">
        <QRCode
          value={publicUrl}
          size={42}
          level="H"
          bgColor="#fffdf7"
          fgColor="#241f19"
          className="block"
        />
      </span>
    </footer>
  );
}
