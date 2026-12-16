import type { ChangeEvent } from 'react';
import StickerSwitch from '@/components/ui/StickerSwitch';

interface AnimalDataControlsProps {
  someCompatibility: boolean;
  animalDataToShow: Record<string, boolean>;
  nameSize: number;
  infoText: string;
  onAnimalDataToShowChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onNameSizeChange: (value: number) => void;
  onInfoTextChange: (value: string) => void;
}

const ANIMAL_DATA_FIELDS = [
  { name: 'name', label: 'Nombre' },
  { name: 'gender', label: 'Género' },
  { name: 'aproxBirthDate', label: 'Edad aprox.' },
  { name: 'lifeStage', label: 'Etapa de vida' },
  { name: 'size', label: 'Tamaño' },
  { name: 'isSterilized', label: 'Esterilizado' },
  { name: 'isAvailable', label: 'Disponibilidad para adoptar' },
] as const;

const FIELD_CARD =
  'flex items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 p-3 transition-colors hover:border-green-forest/40';

/**
 * Controls which animal fields are visible in the individual poster mode.
 * The parent only renders this panel while individual mode is active.
 *
 * @example
 * <AnimalDataControls
 *   someCompatibility={someCompatibility}
 *   animalDataToShow={animalDataToShow}
 *   nameSize={nameSize}
 *   infoText={infoText}
 *   onAnimalDataToShowChange={handleAnimalDataToShow}
 *   onNameSizeChange={setNameSize}
 *   onInfoTextChange={setInfoText}
 * />
 */
export default function AnimalDataControls({
  someCompatibility,
  animalDataToShow,
  nameSize,
  infoText,
  onAnimalDataToShowChange,
  onNameSizeChange,
  onInfoTextChange,
}: AnimalDataControlsProps) {
  return (
    <section className="flex flex-col gap-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm">
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">
          Datos del animal
        </h3>

        {ANIMAL_DATA_FIELDS.map((field) => (
          <label key={field.name} className={FIELD_CARD}>
            <span className="font-bold text-ink">{field.label}</span>
            <StickerSwitch
              name={field.name}
              defaultChecked={animalDataToShow[field.name]}
              onChange={onAnimalDataToShowChange}
            />
          </label>
        ))}

        {someCompatibility && (
          <label className={FIELD_CARD}>
            <span className="font-bold text-ink">Compatibilidad</span>
            <StickerSwitch
              name="compatibility"
              defaultChecked={animalDataToShow.compatibility}
              onChange={onAnimalDataToShowChange}
            />
          </label>
        )}

        <div className="rounded-2xl border-2 border-ink/10 p-3">
          <label htmlFor="nameSize" className="font-bold text-ink">
            Tamaño del nombre
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="range"
              id="nameSize"
              min="36"
              max="90"
              value={nameSize}
              onChange={(e) => onNameSizeChange(Number(e.target.value))}
              className="w-full accent-green-forest"
            />
            <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
              {nameSize}px
            </span>
          </div>
        </div>

        <div className="rounded-2xl border-2 border-ink/10 p-3 transition-colors focus-within:border-green-forest">
          <label className="flex flex-col gap-1">
            <span className="font-bold text-ink">Descripción corta</span>
            <textarea
              placeholder="Descripción corta"
              onChange={(e) => onInfoTextChange(e.target.value)}
              className="w-full resize-none bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink/40 field-sizing-content"
              value={infoText}
            />
          </label>
        </div>
      </div>
    </section>
  );
}
