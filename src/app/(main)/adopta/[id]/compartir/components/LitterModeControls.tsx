import StickerSwitch from '@/components/ui/StickerSwitch';
import { CONTROL_PANEL_CLASS, OPTION_BASE, OPTION_IDLE, OPTION_SELECTED } from './optionStyles';

interface LitterModeControlsProps {
  shareMode: 'individual' | 'litter';
  canUseLitterMode: boolean;
  includeUnavailableInLitter: boolean;
  litterRowsMode: 'auto' | '1' | '2' | '3' | '4' | '5' | '6';
  litterSubtitle: string;
  nameSize: number;
  isNameSizeAuto: boolean;
  visibleLitterCount: number;
  totalLitterCount: number;
  selectableLitterAnimals: Array<{
    id: string;
    name: string;
    isAvailable?: boolean;
  }>;
  selectedLitterAnimalIds: string[];
  onShareModeChange: (mode: 'individual' | 'litter') => void;
  onIncludeUnavailableChange: (value: boolean) => void;
  onLitterRowsModeChange: (mode: 'auto' | '1' | '2' | '3' | '4' | '5' | '6') => void;
  onLitterSubtitleChange: (value: string) => void;
  onNameSizeChange: (value: number) => void;
  onNameSizeReset: () => void;
  onToggleLitterAnimal: (animalId: string) => void;
}

function parseLitterGridMode(value: string): 'auto' | '1' | '2' | '3' | '4' | '5' | '6' {
  if (value === '1') return '1';
  if (value === '2') return '2';
  if (value === '3') return '3';
  if (value === '4') return '4';
  if (value === '5') return '5';
  if (value === '6') return '6';
  return 'auto';
}

/**
 * Controls for switching between individual and litter share posters.
 * Includes litter-specific filters and limits when litter mode is active.
 *
 * @example
 * <LitterModeControls
 *   shareMode={shareMode}
 *   canUseLitterMode={canUseLitterMode}
 *   includeUnavailableInLitter={includeUnavailableInLitter}
 *   litterRowsMode={litterRowsMode}
 *   visibleLitterCount={visibleLitterAnimals.length}
 *   totalLitterCount={litterAnimals.length}
 *   onShareModeChange={setShareMode}
 *   onIncludeUnavailableChange={setIncludeUnavailableInLitter}
 *   onLitterRowsModeChange={setLitterRowsMode}
 * />
 */
export default function LitterModeControls({
  shareMode,
  canUseLitterMode,
  includeUnavailableInLitter,
  litterRowsMode,
  litterSubtitle,
  nameSize,
  isNameSizeAuto,
  visibleLitterCount,
  totalLitterCount,
  selectableLitterAnimals,
  selectedLitterAnimalIds,
  onShareModeChange,
  onIncludeUnavailableChange,
  onLitterRowsModeChange,
  onLitterSubtitleChange,
  onNameSizeChange,
  onNameSizeReset,
  onToggleLitterAnimal,
}: LitterModeControlsProps) {
  return (
    <section className={CONTROL_PANEL_CLASS}>
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">
          Modo de placa
        </h3>

        <button
          type="button"
          aria-pressed={shareMode === 'individual'}
          onClick={() => onShareModeChange('individual')}
          className={`${OPTION_BASE} ${shareMode === 'individual' ? OPTION_SELECTED : OPTION_IDLE}`}
        >
          Individual
        </button>

        {canUseLitterMode && (
          <button
            type="button"
            aria-pressed={shareMode === 'litter'}
            onClick={() => onShareModeChange('litter')}
            className={`${OPTION_BASE} ${shareMode === 'litter' ? OPTION_SELECTED : OPTION_IDLE}`}
          >
            Camada (cuadrícula)
          </button>
        )}

        {!canUseLitterMode && (
          <p className="text-sm font-semibold leading-relaxed text-ink/70">
            Este animal no tiene suficientes hermanos de camada para generar una placa grupal.
          </p>
        )}

        {shareMode === 'litter' && canUseLitterMode && (
          <div className="flex flex-col gap-4 rounded-2xl border-2 border-ink/10 p-3">
            <label className="flex items-center justify-between gap-3 font-bold text-balance">
              <span>Incluir no disponibles</span>
              <StickerSwitch
                checked={includeUnavailableInLitter}
                onChange={(event) => onIncludeUnavailableChange(event.target.checked)}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wide text-ink/60">
                Filas
              </span>
              <select
                value={litterRowsMode}
                onChange={(e) => onLitterRowsModeChange(parseLitterGridMode(e.target.value))}
                className="sticker-input"
              >
                <option value="auto">Automático</option>
                <option value="1">1 fila</option>
                <option value="2">2 filas</option>
                <option value="3">3 filas</option>
                <option value="4">4 filas</option>
                <option value="5">5 filas</option>
                <option value="6">6 filas</option>
              </select>
            </label>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="litter-name-size"
                  className="text-xs font-extrabold uppercase tracking-wide text-ink/60"
                >
                  Tamaño de los nombres
                </label>
                <button
                  type="button"
                  onClick={onNameSizeReset}
                  disabled={isNameSizeAuto}
                  className="text-[10px] font-extrabold uppercase tracking-wide text-ink/60 underline decoration-2 underline-offset-2 disabled:cursor-default disabled:opacity-40"
                >
                  Auto
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="litter-name-size"
                  type="range"
                  min="8"
                  max="20"
                  step="1"
                  value={nameSize}
                  onChange={(event) => onNameSizeChange(Number(event.target.value))}
                  className="w-full accent-green-forest"
                />
                <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
                  {nameSize}px
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wide text-ink/60">
                Subtítulo de la placa
              </span>
              <input
                type="text"
                value={litterSubtitle}
                onChange={(event) => onLitterSubtitleChange(event.target.value)}
                placeholder="Rescatados del vertedero · 1 mes y medio"
                className="sticker-input"
              />
            </label>

            <p className="text-xs font-semibold text-ink/60">
              Mostrando {visibleLitterCount} de {totalLitterCount} integrantes.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <p className="font-semibold text-ink">Integrantes a mostrar</p>
              <div className="max-h-52 space-y-2 overflow-auto rounded-2xl border-2 border-ink/10 bg-paper p-2">
                {selectableLitterAnimals.map((animal) => {
                  const isSelected = selectedLitterAnimalIds.includes(animal.id);

                  return (
                    <label
                      key={animal.id}
                      className="flex cursor-pointer items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate font-medium text-ink">
                        {animal.name || 'Sin nombre'}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleLitterAnimal(animal.id)}
                        className="h-4 w-4 shrink-0 accent-green-forest"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
