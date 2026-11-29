import type { ChangeEvent } from 'react';
import StickerSwitch from '@/components/ui/StickerSwitch';

interface AnimalDataControlsProps {
  isLitterShareActive: boolean;
  someCompatibility: boolean;
  animalDataToShow: Record<string, boolean>;
  nameSize: number;
  itemsSize: number;
  infoText: string;
  onAnimalDataToShowChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onNameSizeChange: (value: number) => void;
  onItemsSizeChange: (value: number) => void;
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
 * This panel is disabled when litter mode is active.
 *
 * @example
 * <AnimalDataControls
 *   isLitterShareActive={isLitterShareActive}
 *   someCompatibility={someCompatibility}
 *   animalDataToShow={animalDataToShow}
 *   nameSize={nameSize}
 *   itemsSize={itemsSize}
 *   infoText={infoText}
 *   onAnimalDataToShowChange={handleAnimalDataToShow}
 *   onNameSizeChange={setNameSize}
 *   onItemsSizeChange={setItemsSize}
 *   onInfoTextChange={setInfoText}
 * />
 */
export default function AnimalDataControls({
  isLitterShareActive,
  someCompatibility,
  animalDataToShow,
  nameSize,
  itemsSize,
  infoText,
  onAnimalDataToShowChange,
  onNameSizeChange,
  onItemsSizeChange,
  onInfoTextChange,
}: AnimalDataControlsProps) {
  return (
    <section
      className={`flex flex-col gap-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm ${
        isLitterShareActive ? 'opacity-60' : ''
      }`}
    >
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">
          Datos del animal
        </h3>

        {isLitterShareActive && (
          <p className="text-sm font-semibold leading-relaxed text-ink/70">
            En modo camada, estos datos no se muestran en la placa grupal. Cambiá a modo individual
            para usarlos.
          </p>
        )}

        {ANIMAL_DATA_FIELDS.map((field) => (
          <label key={field.name} className={FIELD_CARD}>
            <span className="font-bold text-ink">{field.label}</span>
            <StickerSwitch
              name={field.name}
              defaultChecked={animalDataToShow[field.name]}
              onChange={onAnimalDataToShowChange}
              disabled={isLitterShareActive}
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
              disabled={isLitterShareActive}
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
              disabled={isLitterShareActive}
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
              disabled={isLitterShareActive}
            />
          </label>
        </div>

        <div className="rounded-2xl border-2 border-ink/10 p-3">
          <label htmlFor="itemsSize" className="font-bold text-ink">
            Tamaño de los datos
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="range"
              id="itemsSize"
              min="12"
              max="22"
              value={itemsSize}
              onChange={(e) => onItemsSizeChange(Number(e.target.value))}
              className="w-full accent-green-forest"
              disabled={isLitterShareActive}
            />
            <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
              {itemsSize}px
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
