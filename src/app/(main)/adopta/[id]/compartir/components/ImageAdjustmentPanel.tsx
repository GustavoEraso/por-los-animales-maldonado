interface ImageAdjustmentPanelProps {
  /** Current zoom scale. */
  scale: number;
  /** Current horizontal position. */
  positionX: number;
  /** Current vertical position. */
  positionY: number;
  /** Available movement range per axis. */
  positionRange: { x: number; y: number };
  /** Number of available images. */
  imageCount: number;
  /** Current image index. */
  imageIndex: number;
  /** Zoom change handler. */
  onScaleChange: (scale: number) => void;
  /** Horizontal position change handler. */
  onPositionXChange: (value: number) => void;
  /** Vertical position change handler. */
  onPositionYChange: (value: number) => void;
  /** Image navigation handler. */
  onImageIndexChange: (index: number) => void;
}

const MIN_SCALE = 1;

/**
 * Content of the background image adjustment modal.
 *
 * @param props - Current adjustment state and callbacks
 * @returns The adjustment controls
 *
 * @example
 * <ImageAdjustmentPanel scale={1} positionX={0} positionY={0} ... />
 */
export default function ImageAdjustmentPanel({
  scale,
  positionX,
  positionY,
  positionRange,
  imageCount,
  imageIndex,
  onScaleChange,
  onPositionXChange,
  onPositionYChange,
  onImageIndexChange,
}: ImageAdjustmentPanelProps): React.ReactElement {
  const zoomBy = (delta: number): void => {
    onScaleChange(Math.max(MIN_SCALE, scale + delta));
  };

  const changeImage = (delta: number): void => {
    if (imageCount <= 1) return;

    onImageIndexChange((imageIndex + delta + imageCount) % imageCount);
  };

  const buttonClass =
    'rounded-2xl border-2 border-ink/10 bg-paper px-2 py-1 text-xs font-semibold text-ink transition-colors hover:bg-sun disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold leading-snug text-ink/55">
          Ajustá el zoom y la posición del fondo.
        </p>
        <span className="shrink-0 rounded-full bg-ink/5 px-2 py-0.5 text-[11px] font-semibold text-ink/60">
          zoom {Math.round(scale * 100)}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => zoomBy(-0.05)}
          disabled={scale <= MIN_SCALE}
          className={buttonClass}
        >
          − zoom
        </button>
        <button type="button" onClick={() => zoomBy(0.05)} className={buttonClass}>
          + zoom
        </button>

        {imageCount > 1 && (
          <>
            <button type="button" onClick={() => changeImage(-1)} className={buttonClass}>
              Anterior
            </button>
            <button type="button" onClick={() => changeImage(1)} className={buttonClass}>
              Siguiente
            </button>
          </>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink">
            <span>Posición X</span>
            <span>{Math.round(positionX)}</span>
          </div>
          <input
            type="range"
            min={-positionRange.x}
            max={positionRange.x}
            step={1}
            value={positionX}
            disabled={positionRange.x <= 0}
            onChange={(event) => onPositionXChange(Number(event.target.value))}
            className="w-full accent-green-forest disabled:opacity-50"
          />
        </label>

        <label className="block">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink">
            <span>Posición Y</span>
            <span>{Math.round(positionY)}</span>
          </div>
          <input
            type="range"
            min={-positionRange.y}
            max={positionRange.y}
            step={1}
            value={positionY}
            disabled={positionRange.y <= 0}
            onChange={(event) => onPositionYChange(Number(event.target.value))}
            className="w-full accent-green-forest disabled:opacity-50"
          />
        </label>
      </div>
    </div>
  );
}
