import { CONTROL_PANEL_CLASS, OPTION_BASE, OPTION_IDLE, OPTION_SELECTED } from './optionStyles';

interface FormatPresetItem {
  key: string;
  label: string;
}

interface FormatControlsProps {
  formatPresets: FormatPresetItem[];
  selectedFormatKey: string;
  onSelectFormat: (key: string) => void;
}

/**
 * Renders the format selector for share poster presets.
 *
 * @example
 * <FormatControls
 *   formatPresets={formatPresets}
 *   selectedFormatKey={selectedFormat.key}
 *   onSelectFormat={handleSelectFormat}
 * />
 */
export default function FormatControls({
  formatPresets,
  selectedFormatKey,
  onSelectFormat,
}: FormatControlsProps) {
  return (
    <section className={CONTROL_PANEL_CLASS}>
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">Formato</h3>

        {formatPresets.map((format) => {
          const isSelected = selectedFormatKey === format.key;

          return (
            <button
              key={format.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectFormat(format.key)}
              className={`${OPTION_BASE} ${isSelected ? OPTION_SELECTED : OPTION_IDLE}`}
            >
              {format.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
