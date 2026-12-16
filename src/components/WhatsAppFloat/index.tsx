'use client';

import React, { useState } from 'react';
import { XIcon, PhoneIcon, WhatsAppIcon } from '../Icons';

/**
 * Contact information for WhatsApp integration.
 */
interface Contact {
  /** Contact's display name */
  name: string;
  /** Phone number without country code */
  phone: string;
  /** Country code with + prefix (e.g., "+598") */
  countryCode: string;
}

/**
 * Props for the WhatsAppFloat component.
 */
interface WhatsAppFloatProps {
  /** Array of contacts to display in the WhatsApp list */
  contacts?: Contact[];
  /** Additional CSS classes for the floating button */
  className?: string;
}

/**
 * Current view state of the WhatsApp widget.
 */
type View = 'closed' | 'chatList';

// SVG Icons imported from centralized library

/**
 * Floating WhatsApp widget component with contact list and chat functionality.
 *
 * Provides a floating WhatsApp button that expands to show a list of contacts.
 * Users can click on contacts to open WhatsApp chat with them. Features a
 * pulsing animation, contact count badge, and responsive modal design.
 *
 * @param {WhatsAppFloatProps} props - Component props
 * @param {Contact[]} [props.contacts=[]] - Array of contacts to display
 * @param {string} [props.className=''] - Additional CSS classes for the floating button
 * @returns {React.ReactElement} The rendered WhatsApp float component
 *
 * @example
 * // Basic usage with contacts
 * const contacts = [
 *   { name: "Dr. María", phone: "99123456", countryCode: "+598" },
 *   { name: "Veterinaria Central", phone: "99654321", countryCode: "+598" }
 * ];
 * <WhatsAppFloat contacts={contacts} />
 *
 * @example
 * // With custom styling
 * <WhatsAppFloat
 *   contacts={contacts}
 *   className="custom-button-style"
 * />
 */
function WhatsAppFloat({ contacts = [], className = '' }: WhatsAppFloatProps): React.ReactElement {
  const [currentView, setCurrentView] = useState<View>('closed');

  // Opens WhatsApp chat with the specified contact
  const openWhatsApp = (contact: Contact, text: string = '') => {
    const phoneNumber = `${contact.countryCode}${contact.phone}`.replace(/\+/g, '');
    const encodedMessage = encodeURIComponent(text);
    const whatsappUrl = `https://wa.me/${phoneNumber}${text ? `?text=${encodedMessage}` : ''}`;
    window.open(whatsappUrl, '_blank');
  };

  // Gets the first letter of a name for avatar display
  const getInitials = (name: string) => {
    return name.charAt(0).toUpperCase();
  };

  // Formats phone number with country code for display
  const formatPhone = (phone: string, countryCode: string) => {
    return `${countryCode} ${phone}`;
  };

  const renderSimpleButton = () => (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        onClick={() => {
          openWhatsApp(contacts[0]);
        }}
        className={`relative rounded-full border-2 border-paper-light bg-green-forest p-4 text-paper-light shadow-sticker transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-sticker-lg ${className}`}
        aria-label="Abrir WhatsApp"
      >
        <WhatsAppIcon size={24} color="currentColor" title="WhatsApp" />
        {contacts?.length > 0 && (
          <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-paper-light bg-signal text-xs font-bold text-paper-light">
            {contacts.length}
          </span>
        )}
      </button>
    </div>
  );

  // Renders the floating WhatsApp button
  const renderFloatingButton = () => (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        onClick={() => setCurrentView('chatList')}
        className={`relative rounded-full border-2 border-paper-light bg-green-forest p-4 text-paper-light shadow-sticker transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-sticker-lg ${className}`}
        aria-label="Abrir WhatsApp"
      >
        <WhatsAppIcon size={24} color="currentColor" title="WhatsApp" />
        {contacts?.length > 0 && (
          <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-paper-light bg-signal text-xs font-bold text-paper-light">
            {contacts.length}
          </span>
        )}
      </button>
    </div>
  );

  // Renders the contact list modal
  const renderChatList = () => (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
      onClick={() => setCurrentView('closed')}
    >
      <div className="flex h-96 w-full max-w-md flex-col overflow-hidden rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-paper-light/20 bg-ink p-4 text-paper">
          <h2 className="font-display text-lg uppercase tracking-wide">WhatsApp</h2>
          <button
            onClick={() => setCurrentView('closed')}
            className="border-2 border-paper p-1 transition-colors hover:bg-paper hover:text-ink"
            aria-label="Cerrar"
          >
            <XIcon size={20} color="currentColor" title="Cerrar" />
          </button>
        </div>

        {/* Contact List */}
        <div className="flex-1 overflow-y-auto">
          {contacts?.length === 0 || !contacts ? (
            <div className="flex h-full flex-col items-center justify-center text-ink/50">
              <WhatsAppIcon
                size={48}
                color="currentColor"
                title="Sin contactos"
                className="mb-4 opacity-50"
              />
              <p className="text-sm font-bold uppercase tracking-wide">
                No hay contactos disponibles
              </p>
            </div>
          ) : (
            contacts.map((contact, index) => (
              <div
                key={index}
                onClick={() => {
                  openWhatsApp(contact);
                }}
                className="flex cursor-pointer items-center border-b-2 border-ink/15 p-4 transition-colors hover:bg-sun"
              >
                {/* Avatar */}
                <div className="mr-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-paper-light bg-green-forest font-display text-lg text-paper">
                  {getInitials(contact.name)}
                </div>

                {/* Contact Info */}
                <div className="flex-1">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-ink">
                    {contact.name}
                  </h3>
                  <p className="text-sm text-ink/60">
                    {formatPhone(contact.phone, contact.countryCode)}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink/40">
                    Click para abrir chat
                  </p>
                </div>

                {/* WhatsApp Icon */}
                <div className="rounded-full border-2 border-ink/10 bg-paper-light p-2 text-green-forest">
                  <PhoneIcon size={16} color="currentColor" title="Teléfono" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  // If no contacts, only render the simple button
  if (contacts.length === 1) return renderSimpleButton();

  return (
    <>
      {currentView === 'closed' && renderFloatingButton()}
      {currentView === 'chatList' && renderChatList()}
    </>
  );
}

export default WhatsAppFloat;
