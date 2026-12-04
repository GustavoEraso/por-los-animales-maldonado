'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { handleToast } from '@/lib/handleToast';

import type { Animal, WpContactType } from '@/types';
import Loader from '@/components/Loader';
import { logger } from '@/lib/logger';
import LitterModeControls from './components/LitterModeControls';
import AnimalDataControls from './components/AnimalDataControls';
import ColorSchemeControls from './components/ColorSchemeControls';
import FormatControls from './components/FormatControls';
import TitleControls from './components/TitleControls';
import SharePreview, { type PosterImageAdjustment } from './components/SharePreview';
import ImageAdjustmentPanel from './components/ImageAdjustmentPanel';
import AdjustmentModal from './components/AdjustmentModal';
import PillControls from './components/PillControls';
import { getPillOffsetLimits, type PillAlignment } from './components/poster/pillLayout';
import { POSTER_TITLES } from './components/poster/posterTitles';
import { getButtonClass } from '@/lib/uiStyles';
// import { CheckIcon } from '@/components/Icons';

interface ColorScheme {
  name: string;
  primary: `#${string}`;
  secondary: `#${string}`;
  accent: `#${string}`;
  primaryText: `#${string}`; // Texto para usar sobre primary
  secondaryText: `#${string}`; // Texto para usar sobre secondary
}

const colorSchemes: ColorScheme[] = [
  {
    name: 'Clásico PLAM',
    primary: '#ffd21e',
    secondary: '#28551f',
    primaryText: '#241f19',
    secondaryText: '#fffdf7',
    accent: '#241f19',
  },
  {
    name: 'Cielo de Paseo',
    primary: '#7bb1df',
    secondary: '#fbf7ea',
    primaryText: '#fbf7ea',
    secondaryText: '#272727',
    accent: '#272727',
  },
  {
    name: 'Campo Soleado',
    primary: '#fbf7ea',
    secondary: '#7d9b76',
    primaryText: '#272727',
    secondaryText: '#ffffff',
    accent: '#272727',
  },
  {
    name: 'Parque Natural',
    primary: '#7d9b76',
    secondary: '#f6f6e9',
    primaryText: '#ffffff',
    secondaryText: '#7d9b76',
    accent: '#272727',
  },
  {
    name: 'Bosque Otoñal',
    primary: '#f78785',
    secondary: '#503530',
    primaryText: '#ede8ea',
    secondaryText: '#f78785',
    accent: '#503530',
  },
  {
    name: 'Hogar Cálido',
    primary: '#f2e9e1',
    secondary: '#db9a8f',
    primaryText: '#814256',
    secondaryText: '#814256',
    accent: '#814256',
  },
];

type SimpleFormatKey = 'story' | 'square' | 'post';

interface FormatPreset {
  key: SimpleFormatKey;
  label: string;
  width: number; // px
  height: number; // px
}

type ShareMode = 'individual' | 'litter';
type LitterRowsMode = 'auto' | '1' | '2' | '3' | '4' | '5' | '6';

function getAutoLitterRows(animalCount: number): number {
  if (animalCount <= 0) {
    return 1;
  }

  if (animalCount === 2) {
    return 1;
  }

  if (animalCount === 3) {
    return 1;
  }

  if (animalCount === 4) {
    return 2;
  }

  if (animalCount === 5 || animalCount === 6) {
    return 2;
  }

  if (animalCount === 7) {
    return 3;
  }

  if (animalCount === 8) {
    return 2;
  }

  return 3;
}

async function preloadImages(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const image = new Image();
          image.crossOrigin = 'anonymous';
          image.onload = () => resolve();
          image.onerror = () => resolve();
          image.src = url;
        })
    )
  );
}

const formatPresets: FormatPreset[] = [
  // { key: 'square', label: 'Cuadrado (1:1)', width: 324, height: 324, },
  { key: 'post', label: 'Post vertical (3:4)', width: 324, height: 432 },
  { key: 'story', label: 'Historia (9:16)', width: 324, height: 576 },
];

const titles = POSTER_TITLES;
const MIN_LOADING_TIME = 600;

interface CompartirClientProps {
  initialAnimal: Animal | null;
  initialContacts: WpContactType[];
  initialLitterAnimals: Animal[];
}

/**
 * Client-side share-image editor.
 *
 * @param props - Initial data loaded by the server wrapper
 * @returns The interactive share-image editor
 */
export default function CompartirClient({
  initialAnimal,
  initialContacts,
  initialLitterAnimals,
}: CompartirClientProps): React.ReactElement {
  return (
    <CompartirContain
      initialAnimal={initialAnimal}
      initialContacts={initialContacts}
      initialLitterAnimals={initialLitterAnimals}
    />
  );
}

function CompartirContain({
  initialAnimal,
  initialContacts,
  initialLitterAnimals,
}: CompartirClientProps): React.ReactElement {
  const [loading, setLoading] = useState(true);
  const contacts = initialContacts;
  const selectedContacts =
    initialContacts.length >= 2 ? [0, 1] : initialContacts.length === 1 ? [0] : [];
  const litterAnimals = initialLitterAnimals;
  const [shareMode, setShareMode] = useState<ShareMode>('individual');
  const [includeUnavailableInLitter, setIncludeUnavailableInLitter] = useState(false);
  const [litterRowsMode, setLitterRowsMode] = useState<LitterRowsMode>('auto');
  const [litterSubtitle, setLitterSubtitle] = useState('');
  const [litterNameSizeOverride, setLitterNameSizeOverride] = useState<number | null>(null);
  const [selectedLitterAnimalIds, setSelectedLitterAnimalIds] = useState<string[]>([]);
  const [isCapturing, setIsCapturing] = useState(false);

  const animal = initialAnimal;

  const [nameSize, setNameSize] = useState(60);
  const [titleSize, setTitleSize] = useState(20);
  const [itemsSize, setItemsSize] = useState(16);
  const [pillOffsetX, setPillOffsetX] = useState(0);
  const [pillOffsetY, setPillOffsetY] = useState(0);
  const [pillAlignment, setPillAlignment] = useState<PillAlignment>('left');

  const [isImageAdjustOpen, setIsImageAdjustOpen] = useState(false);
  const [isPillAdjustOpen, setIsPillAdjustOpen] = useState(false);
  const [backgroundImageIndex, setBackgroundImageIndex] = useState(0);
  const [backgroundScale, setBackgroundScale] = useState(1);
  const [backgroundPositionX, setBackgroundPositionX] = useState(0);
  const [backgroundPositionY, setBackgroundPositionY] = useState(0);
  const [backgroundPositionRange, setBackgroundPositionRange] = useState({ x: 0, y: 0 });

  const backgroundImageAdjustment: PosterImageAdjustment = {
    imageIndex: backgroundImageIndex,
    scale: backgroundScale,
    positionX: backgroundPositionX,
    positionY: backgroundPositionY,
    onImageIndexChange: setBackgroundImageIndex,
    onScaleChange: setBackgroundScale,
    onPositionXChange: setBackgroundPositionX,
    onPositionYChange: setBackgroundPositionY,
    onPositionRangeChange: setBackgroundPositionRange,
  };

  const [selectedColorScheme, setSelectedColorScheme] = useState<ColorScheme>(colorSchemes[0]);
  const [selectedFormat, setSelectedFormat] = useState<FormatPreset>(formatPresets[0]);

  const pillOffsetLimits = getPillOffsetLimits(selectedFormat.width, selectedFormat.height);
  const [selectedTitle, setSelectedTitle] = useState(titles[0]);
  const [infoText, setInfoText] = useState('');

  const initialAnimalDataToShow = {
    name: true,
    gender: true,
    aproxBirthDate: true,
    lifeStage: true,
    size: false,
    compatibility: true,
    isSterilized: true,
    isAvailable: true,
  };

  const [animalDataToShow, setAnimalDataToShow] =
    useState<Record<string, boolean>>(initialAnimalDataToShow);

  const handleAnimalDataToShow = (e: React.ChangeEvent<HTMLInputElement>) => {
    const key = e.currentTarget.name;
    const checked = e.currentTarget.checked;

    setAnimalDataToShow((prev) => ({ ...prev, [key]: checked }));
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), MIN_LOADING_TIME);

    return () => window.clearTimeout(timer);
  }, []);

  const canUseLitterMode = useMemo(() => {
    return litterAnimals.length > 1;
  }, [litterAnimals]);

  useEffect(() => {
    if (!canUseLitterMode && shareMode === 'litter') {
      setShareMode('individual');
    }
  }, [canUseLitterMode, shareMode]);

  const visibleLitterAnimals = useMemo(() => {
    const filteredAnimals = includeUnavailableInLitter
      ? litterAnimals
      : litterAnimals.filter((litterAnimal) => litterAnimal.isAvailable !== false);

    const selectedIdsSet = new Set(selectedLitterAnimalIds);

    const manuallySelectedAnimals = filteredAnimals.filter((animalItem) =>
      selectedIdsSet.has(animalItem.id)
    );

    const sortedAnimals = [...manuallySelectedAnimals].sort((a, b) => {
      const availabilityA = a.isAvailable === false ? 1 : 0;
      const availabilityB = b.isAvailable === false ? 1 : 0;

      if (availabilityA !== availabilityB) return availabilityA - availabilityB;

      return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    });

    return sortedAnimals;
  }, [includeUnavailableInLitter, litterAnimals, selectedLitterAnimalIds]);

  const selectableLitterAnimals = useMemo(() => {
    return includeUnavailableInLitter
      ? litterAnimals
      : litterAnimals.filter((litterAnimal) => litterAnimal.isAvailable !== false);
  }, [includeUnavailableInLitter, litterAnimals]);

  useEffect(() => {
    const selectableIds = selectableLitterAnimals.map((animalItem) => animalItem.id);

    setSelectedLitterAnimalIds((prev) => {
      if (selectableIds.length === 0) return [];

      if (prev.length === 0) {
        return selectableIds;
      }

      const prevSet = new Set(prev);
      const preserved = prev.filter((id) => selectableIds.includes(id));
      const newOnes = selectableIds.filter((id) => !prevSet.has(id));

      return [...preserved, ...newOnes];
    });
  }, [selectableLitterAnimals]);

  const handleToggleLitterAnimal = (animalId: string) => {
    setSelectedLitterAnimalIds((prev) => {
      if (prev.includes(animalId)) {
        return prev.filter((id) => id !== animalId);
      }

      return [...prev, animalId];
    });
  };

  const litterRowCount = useMemo(() => {
    if (litterRowsMode === 'auto') {
      return getAutoLitterRows(visibleLitterAnimals.length);
    }

    return Number.parseInt(litterRowsMode, 10);
  }, [litterRowsMode, visibleLitterAnimals.length]);

  const visibleLitterAnimalsInGrid = visibleLitterAnimals;

  const autoLitterNameFontSize = useMemo(() => {
    if (visibleLitterAnimalsInGrid.length >= 7) return 10;
    if (visibleLitterAnimalsInGrid.length >= 5) return 12;
    return 14;
  }, [visibleLitterAnimalsInGrid.length]);

  const litterNameFontSize = litterNameSizeOverride ?? autoLitterNameFontSize;

  const isLitterShareActive = shareMode === 'litter' && canUseLitterMode;

  // const handleContactToggle = (contactIndex: number) => {
  //   setSelectedContacts((prev) => {
  //     if (prev.includes(contactIndex)) {
  //       // Si ya está seleccionado, lo removemos
  //       return prev.filter((index) => index !== contactIndex);
  //     } else {
  //       // Si no está seleccionado, lo agregamos
  //       return [...prev, contactIndex].sort(); // Sort para mantener orden
  //     }
  //   });
  // };

  // ---- Imágenes del animal ----------------------------

  const currentImages = useMemo<string[]>(() => {
    return animal?.images?.map((img) => img.imgUrl) || [];
  }, [animal]);

  const areaRef = useRef<HTMLDivElement>(null);

  // ---- Captura con html2canvas ----------------------------
  const capturar = async () => {
    if (!areaRef.current || !animal?.id || isCapturing) return;

    if (isLitterShareActive && visibleLitterAnimalsInGrid.length === 0) {
      handleToast({
        type: 'warning',
        title: 'No hay integrantes para exportar',
        text: 'Ajusta los filtros de camada antes de descargar la placa.',
      });
      return;
    }

    setIsCapturing(true);

    try {
      if (isLitterShareActive) {
        const litterImageUrls = visibleLitterAnimalsInGrid.map(
          (litterAnimal) => litterAnimal.images?.[0]?.imgUrl || '/logo300.webp'
        );

        await preloadImages(litterImageUrls);
      }

      const html2canvas = (await import('html2canvas-pro')).default;

      const canvas = await html2canvas(areaRef.current, {
        backgroundColor: null,
        scale: 3,
        useCORS: true,
      });

      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/jpeg');
      link.download = isLitterShareActive
        ? `${animal.litterName || animal.id}-camada.jpeg`
        : `${animal.id}.jpeg`;
      link.click();
    } catch (error) {
      logger({
        level: 'error',
        code: 'CAPTURE_IMAGE_ERROR',
        message: error instanceof Error ? error.message : 'Error capturing image',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo descargar la placa',
        text: 'Ocurrió un error al generar la imagen. Intenta nuevamente.',
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const someCompatibility = useMemo(() => {
    if (!animal?.id) return false;

    return Object.values(animal.compatibility).includes('si');
  }, [animal]);

  if (loading) {
    return (
      <div className="min-h-screen bg-paper">
        <Loader />

        <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-3 lg:gap-8 lg:p-8">
          <aside className="flex flex-col gap-6 lg:col-span-1 w-full">
            <section className="flex h-96 flex-col gap-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm">
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
            </section>
            <section className="flex h-96 flex-col gap-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm">
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-2xl bg-ink/10" />
            </section>
          </aside>

          <main className="flex w-full flex-col items-center gap-8 rounded-sticker border-2 border-ink/10 bg-paper-light p-4 shadow-sticker-sm sm:p-8 lg:col-span-2 lg:p-16">
            <section className="sticky top-24 flex flex-col items-center gap-3">
              <div className="h-96 w-80 animate-pulse overflow-hidden rounded-2xl bg-ink/10" />
              <div className="skeleton text-transparent px-4 py-2 rounded-2xl">cargando...</div>
            </section>
          </main>
        </div>
      </div>
    );
  }
  if (!animal?.id) {
    return (
      <div className="flex flex-col items-center gap-8 w-full min-h-screen bg-paper-light">
        <h1 className="text-2xl font-bold">ups parece que no encontramos el animal...</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-3 lg:gap-8 lg:p-8">
        <aside className="flex flex-col gap-6 lg:col-span-1 w-full">
          <LitterModeControls
            shareMode={shareMode}
            canUseLitterMode={canUseLitterMode}
            includeUnavailableInLitter={includeUnavailableInLitter}
            litterRowsMode={litterRowsMode}
            litterSubtitle={litterSubtitle}
            nameSize={litterNameFontSize}
            isNameSizeAuto={litterNameSizeOverride === null}
            visibleLitterCount={visibleLitterAnimalsInGrid.length}
            totalLitterCount={litterAnimals.length}
            selectableLitterAnimals={selectableLitterAnimals}
            selectedLitterAnimalIds={selectedLitterAnimalIds}
            onShareModeChange={setShareMode}
            onIncludeUnavailableChange={setIncludeUnavailableInLitter}
            onLitterRowsModeChange={setLitterRowsMode}
            onLitterSubtitleChange={setLitterSubtitle}
            onNameSizeChange={setLitterNameSizeOverride}
            onNameSizeReset={() => setLitterNameSizeOverride(null)}
            onToggleLitterAnimal={handleToggleLitterAnimal}
          />

          <ColorSchemeControls
            colorSchemes={colorSchemes}
            selectedColorSchemeName={selectedColorScheme.name}
            onSelectColorScheme={(schemeName) => {
              const scheme = colorSchemes.find((item) => item.name === schemeName);
              if (scheme) {
                setSelectedColorScheme(scheme);
              }
            }}
          />

          <FormatControls
            formatPresets={formatPresets}
            selectedFormatKey={selectedFormat.key}
            onSelectFormat={(formatKey) => {
              const format = formatPresets.find((item) => item.key === formatKey);
              if (format) {
                setSelectedFormat(format);
              }
            }}
          />

          <TitleControls
            titles={titles}
            selectedTitle={selectedTitle}
            titleSize={titleSize}
            onSelectTitle={setSelectedTitle}
            onTitleSizeChange={setTitleSize}
          />

          {!isLitterShareActive && (
            <AnimalDataControls
              someCompatibility={someCompatibility}
              animalDataToShow={animalDataToShow}
              nameSize={nameSize}
              infoText={infoText}
              onAnimalDataToShowChange={handleAnimalDataToShow}
              onNameSizeChange={setNameSize}
              onInfoTextChange={setInfoText}
            />
          )}

          {/* <section className="flex flex-col gap-6 p-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm">
            <div className="space-y-3">
              <h3 className="leading-none font-semibold text-2xl">Contactos a mostrar</h3>
              <p className="text-sm text-ink/70">
                Selecciona uno o más contactos para mostrar en la imagen
              </p>
              {contacts.map((contact, index) => (
                <div
                  key={index}
                  className={`p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker ${
                    selectedContacts.includes(index)
                      ? 'border-green-forest bg-green-forest/10'
                      : 'border-ink/10 hover:border-green-forest/40'
                  }`}
                  onClick={() => handleContactToggle(index)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-ink">{contact.name}</span>
                      <span className="text-sm text-ink/70">
                        {formatPhone({ countryCode: contact.countryCode, phone: contact.phone })}
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-2xl border-2 flex items-center justify-center ${
                        selectedContacts.includes(index)
                          ? 'bg-green-forest border-green-forest'
                          : 'border-ink/15'
                      }`}
                    >
                      {selectedContacts.includes(index) && <CheckIcon size={12} color="white" />}
                    </div>
                  </div>
                </div>
              ))}

           
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setSelectedContacts(contacts.map((_, index) => index))}
                  className="px-3 py-1 text-xs bg-ink text-paper-light rounded-2xl hover:bg-ink/90 transition-colors"
                >
                  Seleccionar todos
                </button>
                <button
                  onClick={() => setSelectedContacts([])}
                  className="px-3 py-1 text-xs bg-ink/40 text-paper-light rounded-2xl hover:bg-ink/60 transition-colors"
                >
                  Deseleccionar todos
                </button>
              </div>
            </div>
          </section> */}
        </aside>

        <main className="flex w-full flex-col items-center gap-8 rounded-sticker border-2 border-ink/10 bg-paper-light p-4 shadow-sticker-sm sm:p-8 lg:col-span-2 lg:p-16">
          <section className="sticky top-24 flex flex-col items-center gap-3">
            {/* Área que se captura */}
            <SharePreview
              areaRef={areaRef}
              selectedFormat={selectedFormat}
              selectedColorScheme={selectedColorScheme}
              selectedTitle={selectedTitle}
              titleSize={titleSize}
              isLitterShareActive={isLitterShareActive}
              visibleLitterAnimals={visibleLitterAnimalsInGrid}
              litterAnimalsCount={litterAnimals.length}
              litterGridRows={litterRowCount}
              litterNameFontSize={litterNameFontSize}
              litterSubtitle={litterSubtitle}
              animal={animal}
              animalDataToShow={animalDataToShow}
              imageAdjustment={backgroundImageAdjustment}
              pillOffsetX={pillOffsetX}
              pillOffsetY={pillOffsetY}
              onPillOffsetXChange={setPillOffsetX}
              onPillOffsetYChange={setPillOffsetY}
              pillOffsetLimits={pillOffsetLimits}
              pillAlignment={pillAlignment}
              nameSize={nameSize}
              itemsSize={itemsSize}
              infoText={infoText}
              someCompatibility={someCompatibility}
              currentImages={currentImages}
              selectedContacts={selectedContacts}
              contacts={contacts}
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={capturar}
                disabled={isCapturing}
                className={getButtonClass(
                  'primary',
                  'min-h-11 px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60'
                )}
              >
                {isCapturing ? 'Generando...' : 'Descargar'}
              </button>

              {!isLitterShareActive && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsImageAdjustOpen((isOpen) => !isOpen);
                      setIsPillAdjustOpen(false);
                    }}
                    className={getButtonClass('secondary', 'min-h-11 px-5 py-2.5 text-sm')}
                    aria-expanded={isImageAdjustOpen}
                  >
                    Ajustar imagen
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPillAdjustOpen((isOpen) => !isOpen);
                      setIsImageAdjustOpen(false);
                    }}
                    className={getButtonClass('secondary', 'min-h-11 px-5 py-2.5 text-sm')}
                    aria-expanded={isPillAdjustOpen}
                  >
                    Píldoras
                  </button>
                </>
              )}
            </div>

            {!isLitterShareActive && (
              <>
                <AdjustmentModal
                  isOpen={isImageAdjustOpen}
                  title="Ajustar imagen"
                  onClose={() => setIsImageAdjustOpen(false)}
                >
                  <ImageAdjustmentPanel
                    scale={backgroundScale}
                    positionX={backgroundPositionX}
                    positionY={backgroundPositionY}
                    positionRange={backgroundPositionRange}
                    imageCount={currentImages.length}
                    imageIndex={backgroundImageIndex}
                    onScaleChange={setBackgroundScale}
                    onPositionXChange={setBackgroundPositionX}
                    onPositionYChange={setBackgroundPositionY}
                    onImageIndexChange={setBackgroundImageIndex}
                  />
                </AdjustmentModal>

                <AdjustmentModal
                  isOpen={isPillAdjustOpen}
                  title="Píldoras"
                  onClose={() => setIsPillAdjustOpen(false)}
                >
                  <PillControls
                    itemsSize={itemsSize}
                    offsetX={pillOffsetX}
                    offsetY={pillOffsetY}
                    offsetLimits={pillOffsetLimits}
                    alignment={pillAlignment}
                    onItemsSizeChange={setItemsSize}
                    onOffsetXChange={setPillOffsetX}
                    onOffsetYChange={setPillOffsetY}
                    onAlignmentChange={setPillAlignment}
                    onReset={() => {
                      setItemsSize(16);
                      setPillOffsetX(0);
                      setPillOffsetY(0);
                      setPillAlignment('left');
                    }}
                  />
                </AdjustmentModal>
              </>
            )}

            {!isLitterShareActive && (
              <p className="max-w-[280px] text-center text-[11px] font-semibold leading-snug text-ink/50">
                Ajustá el fondo y las píldoras desde los botones de arriba.
              </p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
