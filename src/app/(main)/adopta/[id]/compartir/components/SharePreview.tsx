import type { RefObject } from 'react';
import NextImage from 'next/image';
import QRCode from 'react-qr-code';

import AdjustableImage from '@/elements/AdjustableImage';
import { formatPhone } from '@/lib/formatPhone';
import type { Animal, WpContactType } from '@/types';

import LitterGridSection from './LitterGridSection';
import PosterBoneBanner from './poster/PosterBoneBanner';
import PosterFooter from './poster/PosterFooter';
import PosterPill from './poster/PosterPill';
import { buildIndividualPills, getPosterPillLimit } from './poster/posterData';
import { getFittedNameSize, getPosterNameShadow } from './poster/posterStyles';
import { PetsIcon } from '@/components/Icons';

interface ColorSchemeProps {
  primary: `#${string}`;
  secondary: `#${string}`;
  accent: `#${string}`;
  primaryText: `#${string}`;
  secondaryText: `#${string}`;
}

interface FormatPresetProps {
  key: 'story' | 'square' | 'post';
  width: number;
  height: number;
}

interface SharePreviewProps {
  areaRef: RefObject<HTMLDivElement | null>;
  selectedFormat: FormatPresetProps;
  selectedColorScheme: ColorSchemeProps;
  selectedTitle: string;
  titleSize: number;
  isLitterShareActive: boolean;
  visibleLitterAnimals: Animal[];
  litterAnimalsCount: number;
  litterGridRows: number;
  litterNameTextClass: string;
  animal: Animal;
  animalDataToShow: Record<string, boolean>;
  nameSize: number;
  itemsSize: number;
  infoText: string;
  someCompatibility: boolean;
  currentImages: string[];
  selectedContacts: number[];
  contacts: WpContactType[];
}

interface IndividualPosterProps {
  selectedFormat: FormatPresetProps;
  selectedColorScheme: ColorSchemeProps;
  selectedTitle: string;
  titleSize: number;
  animal: Animal;
  animalDataToShow: Record<string, boolean>;
  nameSize: number;
  itemsSize: number;
  infoText: string;
  currentImages: string[];
  selectedContacts: number[];
  contacts: WpContactType[];
}

interface LitterPosterProps {
  selectedFormat: FormatPresetProps;
  selectedColorScheme: ColorSchemeProps;
  selectedTitle: string;
  titleSize: number;
  visibleLitterAnimals: Animal[];
  litterGridRows: number;
  litterNameTextClass: string;
  animal: Animal;
  selectedContacts: number[];
  contacts: WpContactType[];
}

/**
 * Returns the animal name with a safe fallback for the poster hero.
 *
 * @param animal - Animal data
 * @returns The display name
 */
function getPosterName(animal: Animal): string {
  return animal.name?.trim() || 'Sin nombre';
}

/**
 * Individual adoption poster with a full-bleed photo, sticker name, bone banner
 * and data pills.
 */
function IndividualPoster({
  selectedFormat,
  selectedColorScheme,
  selectedTitle,
  titleSize,
  animal,
  animalDataToShow,
  nameSize,
  itemsSize,
  infoText,
  currentImages,
  selectedContacts,
  contacts,
}: IndividualPosterProps): React.ReactElement {
  const displayName = getPosterName(animal);
  const fittedNameSize = getFittedNameSize(displayName, nameSize);
  const nameShadow = getPosterNameShadow('#241f19', '#fffdf7');
  const pills = buildIndividualPills(animal, animalDataToShow, infoText).slice(
    0,
    getPosterPillLimit(selectedFormat.key)
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink">
      <div className="poster-image-area absolute inset-0 z-0">
        <AdjustableImage
          imageUrls={currentImages}
          width="100%"
          height="100%"
          className="h-full w-full"
        />
      </div>

      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-ink/75 via-ink/10 to-ink/80" />
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-ink/70 via-ink/15 to-transparent" />

      <div className="pointer-events-none relative z-20 flex h-full flex-col p-4">
        <header className="relative flex flex-col items-center gap-1.5 pt-1">
          <span
            className="absolute -left-1 top-0 flex -rotate-12 flex-col gap-1"
            aria-hidden="true"
          >
            <span className="h-1 w-7 rounded-full bg-sun" />
            <span className="ml-2 h-1 w-5 rounded-full bg-sun" />
            <span className="h-1 w-4 rounded-full bg-sun" />
          </span>

          <span className="absolute -right-1 -top-2 z-30 -rotate-12" aria-hidden="true">
            <PetsIcon size={44} color="#fffdf7" className="absolute inset-0" />
            <PetsIcon size={36} color="#241f19" className="relative" />
          </span>

          {animalDataToShow.name && (
            <h2
              style={{
                color: selectedColorScheme.primary,
                fontSize: fittedNameSize,
                textShadow: nameShadow,
              }}
              className="w-full -rotate-2 break-words text-center font-display font-extrabold uppercase leading-[0.8] tracking-tight"
            >
              {displayName}
            </h2>
          )}

          <PosterBoneBanner
            text={selectedTitle}
            fontSize={titleSize}
            fill={selectedColorScheme.secondary}
            textColor={selectedColorScheme.secondaryText}
          />
        </header>

        <div className="flex flex-1 flex-col justify-center py-2">
          {pills.length > 0 && (
            <div className="flex max-w-[82%] flex-col items-start gap-1.5">
              {pills.map((pill) => (
                <PosterPill key={pill.id} tone={pill.tone} icon={pill.icon} fontSize={itemsSize}>
                  {pill.label}
                </PosterPill>
              ))}
            </div>
          )}
        </div>

        <PosterFooter
          animalId={animal.id}
          contacts={contacts}
          selectedContacts={selectedContacts}
        />
      </div>
    </div>
  );
}

/**
 * Temporary litter poster layout kept unchanged until phase 2.
 */
function LitterPoster({
  selectedFormat,
  selectedColorScheme,
  selectedTitle,
  titleSize,
  visibleLitterAnimals,
  litterGridRows,
  litterNameTextClass,
  animal,
  selectedContacts,
  contacts,
}: LitterPosterProps): React.ReactElement {
  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden select-none">
      <section
        style={{
          backgroundColor: selectedColorScheme.primary,
          color: selectedColorScheme.primaryText,
        }}
        className="flex w-full items-center justify-center"
      >
        <h3
          style={{ fontSize: `${titleSize}px` }}
          className={`w-full text-center text-balance font-extrabold uppercase leading-none ${
            selectedFormat.key === 'story' ? 'py-4' : 'py-1'
          }`}
        >
          {selectedTitle}
        </h3>
      </section>

      <LitterGridSection
        animals={visibleLitterAnimals}
        rows={litterGridRows}
        nameTextClass={litterNameTextClass}
        secondaryBgColor={selectedColorScheme.secondary}
        secondaryTextColor={selectedColorScheme.secondaryText}
      />

      <footer
        style={{ backgroundColor: selectedColorScheme.accent }}
        className="relative flex w-full flex-col pb-1"
      >
        <div
          style={{
            backgroundColor: selectedColorScheme.primary,
            color: selectedColorScheme.primaryText,
          }}
          className="relative flex w-full items-center justify-around p-1"
        >
          <NextImage
            src="/logo300.webp"
            alt="Logo de Adopta"
            width={80}
            height={80}
            priority
            className="shrink-0 object-contain"
          />
          {selectedContacts.length > 0 && (
            <div className="flex flex-col items-center justify-around gap-0.5">
              <p className="text-center text-sm font-bold">
                Contacto{`${selectedContacts.length > 1 ? 's:' : ':'}`}
              </p>

              {selectedContacts.map((contactIndex) => {
                const contact = contacts[contactIndex];
                if (!contact) return null;

                return (
                  <div key={contact.phone} className="flex flex-col items-center gap-0.5">
                    <p className="rounded-2xl bg-paper px-1 text-center text-sm font-bold text-green-dark">
                      {formatPhone({
                        countryCode: contact.countryCode,
                        phone: contact.phone,
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
          <QRCode
            value={`www.porlosanimalesmaldonado.org/adopta/${animal.id}`}
            size={60}
            level="H"
          />
        </div>
        <p className="text-center text-xs text-paper">
          {`www.porlosanimalesmaldonado.org/adopta/${animal.id}`}
        </p>
      </footer>
    </div>
  );
}

/**
 * Renders the full poster preview that is captured and downloaded.
 * Supports both individual and litter layouts while preserving footer contacts and QR.
 *
 * @example
 * <SharePreview
 *   areaRef={areaRef}
 *   selectedFormat={selectedFormat}
 *   selectedColorScheme={selectedColorScheme}
 *   selectedTitle={selectedTitle}
 *   titleSize={titleSize}
 *   isLitterShareActive={isLitterShareActive}
 *   visibleLitterAnimals={visibleLitterAnimals}
 *   litterAnimalsCount={litterAnimals.length}
 *   litterGridRows={litterGridRows}
 *   litterNameTextClass={litterNameTextClass}
 *   animal={animal}
 *   animalDataToShow={animalDataToShow}
 *   nameSize={nameSize}
 *   itemsSize={itemsSize}
 *   infoText={infoText}
 *   someCompatibility={someCompatibility}
 *   currentImages={currentImages}
 *   selectedContacts={selectedContacts}
 *   contacts={contacts}
 * />
 */
export default function SharePreview({
  areaRef,
  selectedFormat,
  selectedColorScheme,
  selectedTitle,
  titleSize,
  isLitterShareActive,
  visibleLitterAnimals,
  litterGridRows,
  litterNameTextClass,
  animal,
  animalDataToShow,
  nameSize,
  itemsSize,
  infoText,
  currentImages,
  selectedContacts,
  contacts,
}: SharePreviewProps) {
  return (
    <div
      ref={areaRef}
      data-share-poster
      style={{ height: selectedFormat.height, width: selectedFormat.width }}
      className="relative flex flex-col items-center overflow-hidden select-none shadow-[0px_0px_15px_#000000]"
    >
      {isLitterShareActive ? (
        <LitterPoster
          selectedFormat={selectedFormat}
          selectedColorScheme={selectedColorScheme}
          selectedTitle={selectedTitle}
          titleSize={titleSize}
          visibleLitterAnimals={visibleLitterAnimals}
          litterGridRows={litterGridRows}
          litterNameTextClass={litterNameTextClass}
          animal={animal}
          selectedContacts={selectedContacts}
          contacts={contacts}
        />
      ) : (
        <IndividualPoster
          selectedFormat={selectedFormat}
          selectedColorScheme={selectedColorScheme}
          selectedTitle={selectedTitle}
          titleSize={titleSize}
          animal={animal}
          animalDataToShow={animalDataToShow}
          nameSize={nameSize}
          itemsSize={itemsSize}
          infoText={infoText}
          currentImages={currentImages}
          selectedContacts={selectedContacts}
          contacts={contacts}
        />
      )}
    </div>
  );
}
