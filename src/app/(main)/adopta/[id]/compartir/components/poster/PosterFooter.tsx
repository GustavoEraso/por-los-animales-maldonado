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

  return (
    <footer className="relative z-30 mt-auto w-full rounded-sticker border-2 border-paper-light bg-paper-light/95 p-2 shadow-[0_4px_0_rgb(36_31_25_/_0.16)]">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink/10 bg-paper p-0.5">
          <NextImage
            src="/logo300.webp"
            alt="Por los Animales Maldonado"
            width={36}
            height={36}
            className="h-full w-full object-contain"
          />
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {visibleContacts.length > 0 ? (
            visibleContacts.map((contact) => (
              <span
                key={contact.phone}
                className="w-fit max-w-full truncate rounded-full bg-signal/10 px-2 py-0.5 text-[10px] font-extrabold leading-tight text-signal"
              >
                {formatPhone({
                  countryCode: contact.countryCode,
                  phone: contact.phone,
                })}
              </span>
            ))
          ) : (
            <span className="text-[10px] font-extrabold leading-tight text-ink/70">
              Escribinos para adoptar
            </span>
          )}

          <span className="truncate text-[7px] font-semibold leading-none text-ink/50">
            {`www.porlosanimalesmaldonado.org/adopta/${animalId}`}
          </span>
        </div>

        <div className="shrink-0 rounded-2xl bg-paper-light p-1">
          <QRCode
            value={`www.porlosanimalesmaldonado.org/adopta/${animalId}`}
            size={42}
            level="H"
          />
        </div>
      </div>
    </footer>
  );
}
