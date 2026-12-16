import type { PillAlignment, PillOffsetLimits } from './poster/pillLayout';

interface PillControlsProps {
  /** Pill text size in pixels. */
  itemsSize: number;
  /** Horizontal offset of the pill block. */
  offsetX: number;
  /** Vertical offset of the pill block. */
  offsetY: number;
  /** Maximum offsets for the current poster. */
  offsetLimits: PillOffsetLimits;
  /** Horizontal alignment of the pill block. */
  alignment: PillAlignment;
  /** Size change handler. */
  onItemsSizeChange: (value: number) => void;
  /** Horizontal offset handler. */
  onOffsetXChange: (value: number) => void;
  /** Vertical offset handler. */
  onOffsetYChange: (value: number) => void;
  /** Alignment change handler. */
  onAlignmentChange: (alignment: PillAlignment) => void;
  /** Restore size, position and alignment. */
  onReset: () => void;
}

/**
 * Controls the size and position of the individual poster pill block.
 *
 * Pill text comes from animal data, so this panel intentionally does not edit it.
 *
 * @param props - Size, offsets and callbacks
 * @returns The pill adjustment controls
 *
 * @example
 * <PillControls itemsSize={16} offsetX={0} offsetY={0} ... />
 */
export default function PillControls({
  itemsSize,
  offsetX,
  offsetY,
  offsetLimits,
  alignment,
  onItemsSizeChange,
  onOffsetXChange,
  onOffsetYChange,
  onAlignmentChange,
  onReset,
}: PillControlsProps): React.ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold leading-snug text-ink/55">
          Ajustá el tamaño y la posición del bloque. El texto de cada píldora se arma con los datos
          del animal.
        </p>
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 rounded-full border-2 border-ink/10 bg-paper px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink transition-colors hover:bg-sun"
        >
          Reset
        </button>
      </div>

      <div className="rounded-2xl border-2 border-ink/10 p-3">
        <label htmlFor="pill-size" className="font-bold text-ink">
          Tamaño
        </label>
        <div className="mt-1 flex items-center gap-3">
          <input
            type="range"
            id="pill-size"
            min="5"
            max="26"
            value={itemsSize}
            onChange={(event) => onItemsSizeChange(Number(event.target.value))}
            className="w-full accent-green-forest"
          />
          <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
            {itemsSize}px
          </span>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-ink/10 p-3">
        <p className="font-bold text-ink">Alineación</p>
        <div className="mt-1 grid grid-cols-3 gap-1">
          {(['left', 'center', 'right'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={alignment === option}
              onClick={() => onAlignmentChange(option)}
              className={`rounded-2xl border-2 px-1 py-1 text-[11px] font-extrabold uppercase tracking-wide transition-colors ${
                alignment === option
                  ? 'border-green-forest bg-green-forest/10 text-ink'
                  : 'border-ink/10 bg-paper text-ink/60 hover:bg-sun'
              }`}
            >
              {option === 'left' ? 'Izq.' : option === 'center' ? 'Centro' : 'Der.'}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-ink/10 p-3">
        <label htmlFor="pill-offset-x" className="font-bold text-ink">
          Posición X
        </label>
        <div className="mt-1 flex items-center gap-3">
          <input
            type="range"
            id="pill-offset-x"
            min={-offsetLimits.x}
            max={offsetLimits.x}
            value={offsetX}
            onChange={(event) => onOffsetXChange(Number(event.target.value))}
            className="w-full accent-green-forest"
          />
          <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
            {Math.round(offsetX)}px
          </span>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-ink/10 p-3">
        <label htmlFor="pill-offset-y" className="font-bold text-ink">
          Posición Y
        </label>
        <div className="mt-1 flex items-center gap-3">
          <input
            type="range"
            id="pill-offset-y"
            min={-offsetLimits.y}
            max={offsetLimits.y}
            value={offsetY}
            onChange={(event) => onOffsetYChange(Number(event.target.value))}
            className="w-full accent-green-forest"
          />
          <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
            {Math.round(offsetY)}px
          </span>
        </div>
      </div>
    </div>
  );
}
