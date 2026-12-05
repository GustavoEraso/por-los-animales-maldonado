'use client';

import { useState } from 'react';
import { CheckIcon, CopyIcon, MailIcon, PhoneIcon } from '@/components/Icons';
import { handleToast } from '@/lib/handleToast';
import type { AdoptedAnimalFollowup } from '@/lib/data/seguimientos';
import { getContactDisplay } from './followupPresentation';

const COPIED_RESET_MS = 2000;

interface FollowupContactsProps {
  contacts: AdoptedAnimalFollowup['contacts'];
  /** Compact layout for the desktop table or roomier layout for mobile cards. */
  variant?: 'table' | 'card';
}

/**
 * Renders every stored contact with WhatsApp/mail links and a copy button.
 * Used by both the desktop follow-up table and the mobile cards.
 *
 * @example
 * <FollowupContacts contacts={followup.contacts} variant="card" />
 */
export default function FollowupContacts({
  contacts,
  variant = 'table',
}: FollowupContactsProps): React.ReactElement {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const isCard = variant === 'card';

  const handleCopyContact = async (
    copyValue: string,
    isPhone: boolean,
    contactIndex: number
  ): Promise<void> => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopiedIndex(contactIndex);
      window.setTimeout(() => {
        setCopiedIndex((current) => (current === contactIndex ? null : current));
      }, COPIED_RESET_MS);

      handleToast({
        type: 'success',
        title: isPhone ? 'Número copiado al portapapeles' : 'Copiado al portapapeles',
        text: '',
        simple: true,
        autoClose: 1500,
        hideProgressBar: true,
        position: 'bottom-center',
      });
    } catch {
      handleToast({
        type: 'error',
        title: 'No se pudo copiar el contacto',
        text: '',
        simple: true,
        autoClose: 3000,
        hideProgressBar: true,
        position: 'bottom-center',
      });
    }
  };

  if (contacts.length === 0) {
    return <span className="text-xs text-ink/50">—</span>;
  }

  return (
    <div className={`flex flex-col ${isCard ? 'gap-0.5' : 'gap-1'}`}>
      {contacts.map((contact, contactIndex) => {
        const display = getContactDisplay(contact);
        const isCopied = copiedIndex === contactIndex;

        return (
          <div
            key={`${contact.type}-${display.value}-${contactIndex}`}
            className="flex items-center gap-1"
          >
            <span
              className={`text-ink/50 shrink-0 ${isCard ? 'text-[10px] font-semibold w-10' : 'text-[10px] w-8'}`}
            >
              {display.label}
            </span>

            {display.href ? (
              <a
                href={display.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-green-forest hover:underline flex items-center gap-1"
                onClick={(event) => event.stopPropagation()}
              >
                {display.isPhone && <PhoneIcon size={isCard ? 11 : 10} />}
                {display.isEmail && <MailIcon size={isCard ? 11 : 10} />}
                <span className={`truncate ${isCard ? 'max-w-[190px]' : 'max-w-[120px]'}`}>
                  {display.value}
                </span>
              </a>
            ) : (
              <span
                className={`text-ink/70 truncate ${isCard ? 'text-xs max-w-[190px]' : 'text-xs max-w-[120px]'}`}
              >
                {display.value}
              </span>
            )}

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void handleCopyContact(display.copyValue, display.isPhone, contactIndex);
              }}
              className={`shrink-0 transition-colors ${
                isCard
                  ? 'flex min-h-8 min-w-8 items-center justify-center rounded-full hover:bg-paper'
                  : ''
              } ${isCopied ? 'text-green-forest' : 'text-ink/50 hover:text-ink'}`}
              title={display.isPhone ? 'Copiar número' : 'Copiar contacto'}
              aria-label={
                isCopied
                  ? 'Contacto copiado'
                  : display.isPhone
                    ? `Copiar teléfono ${display.value}`
                    : `Copiar ${display.value}`
              }
            >
              {isCopied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
            </button>
          </div>
        );
      })}
    </div>
  );
}
