import { useEffect, useState, type RefObject } from 'react';
import NextImage from 'next/image';

import AdjustableImage from '@/elements/AdjustableImage';
import { formatPhone } from '@/lib/formatPhone';
import type { Animal, WpContactType } from '@/types';
import { HeartIcon, PetsIcon } from '@/components/Icons';

import LitterGridSection from './LitterGridSection';
import PosterTitle from './poster/PosterTitle';
import PosterFooter from './poster/PosterFooter';
import PosterPill from './poster/PosterPill';
import PosterStickerText from './poster/PosterStickerText';
import { clampPillOffset, type PillAlignment, type PillOffsetLimits } from './poster/pillLayout';
import { buildIndividualPills, getPosterPillLimit, getShortAgeLabel } from './poster/posterData';
import { getLitterHeadline } from './poster/posterTitles';
import { getFittedNameSize, getPosterHeadlineShadow } from './poster/posterStyles';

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

export interface PosterImageAdjustment {
  imageIndex: number;
  scale: number;
  positionX: number;
  positionY: number;
  onImageIndexChange: (index: number) => void;
  onScaleChange: (scale: number) => void;
  onPositionXChange: (value: number) => void;
  onPositionYChange: (value: number) => void;
  onPositionRangeChange: (range: { x: number; y: number }) => void;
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
  litterNameFontSize: number;
  litterSubtitle: string;
  animal: Animal;
  animalDataToShow: Record<string, boolean>;
  imageAdjustment: PosterImageAdjustment;
  pillOffsetX: number;
  pillOffsetY: number;
  onPillOffsetXChange: (value: number) => void;
  onPillOffsetYChange: (value: number) => void;
  pillOffsetLimits: PillOffsetLimits;
  pillAlignment: PillAlignment;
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
  imageAdjustment: PosterImageAdjustment;
  pillOffsetX: number;
  pillOffsetY: number;
  onPillOffsetXChange: (value: number) => void;
  onPillOffsetYChange: (value: number) => void;
  pillOffsetLimits: PillOffsetLimits;
  pillAlignment: PillAlignment;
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
  visibleLitterAnimals: Animal[];
  litterGridRows: number;
  litterNameFontSize: number;
  litterSubtitle: string;
  animal: Animal;
  selectedTitle: string;
  titleSize: number;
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

interface PillDragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

/**
 * Individual adoption poster with a full-bleed photo, sticker name, title and
 * data pills.
 */
function IndividualPoster({
  selectedFormat,
  selectedColorScheme,
  selectedTitle,
  titleSize,
  animal,
  animalDataToShow,
  imageAdjustment,
  pillOffsetX,
  pillOffsetY,
  onPillOffsetXChange,
  onPillOffsetYChange,
  pillOffsetLimits,
  pillAlignment,
  nameSize,
  itemsSize,
  infoText,
  currentImages,
  selectedContacts,
  contacts,
}: IndividualPosterProps): React.ReactElement {
  const displayName = getPosterName(animal);
  const fittedNameSize = getFittedNameSize(displayName, nameSize);
  const [pillDrag, setPillDrag] = useState<PillDragState | null>(null);

  useEffect(() => {
    if (!pillDrag) return;

    const handlePointerMove = (event: PointerEvent): void => {
      if (event.pointerId !== pillDrag.pointerId) return;

      onPillOffsetXChange(
        clampPillOffset(pillDrag.originX + event.clientX - pillDrag.startX, pillOffsetLimits.x)
      );
      onPillOffsetYChange(
        clampPillOffset(pillDrag.originY + event.clientY - pillDrag.startY, pillOffsetLimits.y)
      );
    };

    const handlePointerUp = (event: PointerEvent): void => {
      if (event.pointerId === pillDrag.pointerId) setPillDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [onPillOffsetXChange, onPillOffsetYChange, pillDrag, pillOffsetLimits.x, pillOffsetLimits.y]);

  const pillAlignmentClass =
    pillAlignment === 'right'
      ? 'ml-auto items-end'
      : pillAlignment === 'center'
        ? 'mx-auto items-center'
        : 'mr-auto items-start';

  const handlePillPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setPillDrag({
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pillOffsetX,
      originY: pillOffsetY,
    });
  };
  const pills = buildIndividualPills(animal, animalDataToShow, infoText, selectedColorScheme).slice(
    0,
    getPosterPillLimit(selectedFormat.key)
  );

  return (
    <div
      style={{ width: selectedFormat.width, height: selectedFormat.height }}
      className="relative overflow-hidden bg-ink"
    >
      <div className="poster-image-area absolute inset-0 z-0">
        <AdjustableImage
          imageUrls={currentImages}
          width="100%"
          height="100%"
          currentImageIndex={imageAdjustment.imageIndex}
          onCurrentImageIndexChange={imageAdjustment.onImageIndexChange}
          scale={imageAdjustment.scale}
          onScaleChange={imageAdjustment.onScaleChange}
          positionX={imageAdjustment.positionX}
          onPositionXChange={imageAdjustment.onPositionXChange}
          positionY={imageAdjustment.positionY}
          onPositionYChange={imageAdjustment.onPositionYChange}
          onPositionRangeChange={imageAdjustment.onPositionRangeChange}
          showControls={false}
          className="h-full w-full"
        />
      </div>

      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-ink/75 via-ink/10 to-ink/80" />
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-ink/70 via-ink/15 to-transparent" />

      <div className="pointer-events-none relative z-20 flex h-full flex-col p-4 pb-16">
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
            <PosterStickerText
              text={displayName}
              fillColor={selectedColorScheme.primary}
              outlineColor="#241f19"
              outerColor="#fffdf7"
              outlineWidth={6}
              outerWidth={12}
              fontSize={fittedNameSize}
              letterSpacing={0.1}
              className="-rotate-2"
            />
          )}

          <PosterTitle
            text={selectedTitle}
            fontSize={titleSize}
            textColor={selectedColorScheme.primary}
            outlineColor={selectedColorScheme.accent}
          />
        </header>

        <div className="flex flex-1 flex-col justify-center py-2">
          {pills.length > 0 && (
            <div
              onPointerDown={handlePillPointerDown}
              style={{
                left: pillOffsetX,
                top: pillOffsetY,
                gap: Math.max(2, Math.round(itemsSize * 0.35)),
              }}
              className={`pointer-events-auto relative flex max-w-[82%] touch-none select-none flex-col ${pillAlignmentClass} ${
                pillDrag ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              title="Arrastrá para mover las píldoras"
            >
              {pills.map((pill) => (
                <PosterPill
                  key={pill.id}
                  tone={pill.tone}
                  icon={pill.icon}
                  fontSize={itemsSize}
                  backgroundColor={pill.backgroundColor}
                  textColor={pill.textColor}
                  borderColor={pill.borderColor}
                >
                  {pill.label}
                </PosterPill>
              ))}
            </div>
          )}
        </div>

        <div className="absolute inset-x-4 bottom-4 z-30">
          <PosterFooter
            animalId={animal.id}
            contacts={contacts}
            selectedContacts={selectedContacts}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Litter poster with the yellow polka-dot layout, sticker cards and contact CTA.
 */
function LitterPoster({
  selectedFormat,
  selectedColorScheme,
  visibleLitterAnimals,
  litterGridRows,
  litterNameFontSize,
  litterSubtitle,
  animal,
  selectedTitle,
  titleSize,
  selectedContacts,
  contacts,
}: LitterPosterProps): React.ReactElement {
  const count = visibleLitterAnimals.length;
  const isSingular = count === 1;
  const allCats =
    count > 0 && visibleLitterAnimals.every((litterAnimal) => litterAnimal.species === 'gato');
  const allDogs =
    count > 0 && visibleLitterAnimals.every((litterAnimal) => litterAnimal.species === 'perro');
  const allBabies =
    count > 0 &&
    visibleLitterAnimals.every((litterAnimal) => litterAnimal.lifeStage === 'cachorro');

  const speciesLabel = allCats
    ? allBabies
      ? isSingular
        ? 'gatito'
        : 'gatitos'
      : isSingular
        ? 'gato'
        : 'gatos'
    : allDogs
      ? allBabies
        ? isSingular
          ? 'cachorrito'
          : 'cachorritos'
        : isSingular
          ? 'perro'
          : 'perros'
      : isSingular
        ? 'animalito'
        : 'animalitos';
  const headline = getLitterHeadline(`${count} ${speciesLabel}`, isSingular, selectedTitle);
  const litterName = animal.litterName?.trim() || `Camada de ${animal.name}`;
  const firstBirthDate = visibleLitterAnimals.find(
    (litterAnimal) => litterAnimal.aproxBirthDate > 0
  )?.aproxBirthDate;
  const ageLabel = firstBirthDate ? getShortAgeLabel(firstBirthDate) : null;
  const subtitle =
    litterSubtitle.trim() ||
    (ageLabel
      ? `${ageLabel} · Rescatados y listos para adopción`
      : 'Rescatados y listos para adopción');
  const firstContact = contacts[selectedContacts[0]] ?? contacts[0];
  const phoneLabel = firstContact
    ? formatPhone({
        countryCode: firstContact.countryCode,
        phone: firstContact.phone,
      })
    : null;
  const headlineShadow = getPosterHeadlineShadow(selectedColorScheme.accent);
  const isStory = selectedFormat.key === 'story';
  const headerHeight = isStory ? 122 : 112;
  const footerHeight = 70;

  return (
    <>
      <header
        style={{ height: headerHeight }}
        className="absolute inset-x-0 top-0 z-20 flex flex-col items-center justify-center gap-1 overflow-hidden px-2"
      >
        <div className="relative flex w-full items-center justify-center">
          <span className="absolute left-0 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-paper-light p-0.5 shadow-sticker-sm">
            <NextImage
              src="/logo300.webp"
              alt="Por los Animales Maldonado"
              width={40}
              height={40}
              priority
              className="h-full w-full object-contain"
            />
          </span>

          <HeartIcon
            size={14}
            color={selectedColorScheme.accent}
            title="Corazón"
            className="absolute left-12 -rotate-12"
          />

          <span className="max-w-[60%] truncate rounded-full border-2 border-paper-light bg-signal px-3 py-0.5 font-display text-base font-extrabold uppercase leading-none text-paper-light shadow-[0_2px_0_rgb(36_31_25_/_0.2)]">
            {litterName}
          </span>

          <HeartIcon
            size={14}
            color={selectedColorScheme.accent}
            title="Corazón"
            className="absolute right-2 rotate-12"
          />
        </div>

        <h2
          style={{ textShadow: headlineShadow, fontSize: titleSize }}
          className="w-full text-center font-display font-extrabold uppercase leading-[0.85] text-paper-light"
        >
          {headline}
        </h2>

        <span className="max-w-[92%] truncate rounded-full border-2 border-paper-light bg-signal px-3 py-0.5 text-[9px] font-extrabold uppercase leading-tight text-paper-light">
          {subtitle}
        </span>
      </header>

      <div
        style={{ top: headerHeight, bottom: footerHeight }}
        className="absolute inset-x-0 z-10 flex flex-col overflow-hidden px-0.5 py-1"
      >
        <LitterGridSection
          animals={visibleLitterAnimals}
          rows={litterGridRows}
          nameFontSize={litterNameFontSize}
          nameFillColor={selectedColorScheme.primary}
        />
      </div>

      <footer
        style={{ height: footerHeight }}
        className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center justify-center gap-1 px-2"
      >
        <div className="rounded-full border-2 border-ink/20 bg-paper-light px-1.5 py-0.5 text-center text-[6px] font-extrabold uppercase leading-tight tracking-normal text-ink">
          Adopción responsable · Seguimiento · Castración obligatoria
        </div>
        <div className="rounded-full border-2 border-signal bg-paper-light px-3 py-1 text-center font-display text-[11px] font-extrabold leading-none text-ink shadow-sticker-sm">
          Escribinos para adoptar{phoneLabel ? `: ${phoneLabel}` : ''}
        </div>
      </footer>
    </>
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
 *   litterNameFontSize={litterNameFontSize}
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
  litterNameFontSize,
  litterSubtitle,
  animal,
  animalDataToShow,
  imageAdjustment,
  pillOffsetX,
  pillOffsetY,
  onPillOffsetXChange,
  onPillOffsetYChange,
  pillOffsetLimits,
  pillAlignment,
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
      style={{
        height: selectedFormat.height,
        width: selectedFormat.width,
        backgroundColor: isLitterShareActive ? selectedColorScheme.primary : undefined,
        backgroundImage: isLitterShareActive
          ? 'radial-gradient(rgb(255 253 247 / 0.45) 1.5px, transparent 1.5px), radial-gradient(rgb(36 31 25 / 0.05) 1.5px, transparent 1.5px)'
          : undefined,
        backgroundSize: isLitterShareActive ? '18px 18px, 18px 18px' : undefined,
        backgroundPosition: isLitterShareActive ? '0 0, 9px 9px' : undefined,
      }}
      className="relative flex flex-col items-center overflow-hidden select-none shadow-[0px_0px_15px_#000000]"
    >
      {isLitterShareActive ? (
        <LitterPoster
          selectedFormat={selectedFormat}
          selectedColorScheme={selectedColorScheme}
          visibleLitterAnimals={visibleLitterAnimals}
          litterGridRows={litterGridRows}
          litterNameFontSize={litterNameFontSize}
          litterSubtitle={litterSubtitle}
          animal={animal}
          selectedTitle={selectedTitle}
          titleSize={titleSize}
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
          imageAdjustment={imageAdjustment}
          pillOffsetX={pillOffsetX}
          pillOffsetY={pillOffsetY}
          onPillOffsetXChange={onPillOffsetXChange}
          onPillOffsetYChange={onPillOffsetYChange}
          pillOffsetLimits={pillOffsetLimits}
          pillAlignment={pillAlignment}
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
