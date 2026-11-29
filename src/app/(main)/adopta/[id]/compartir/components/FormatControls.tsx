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
    <section className="flex flex-col gap-6 p-6 rounded-sticker border-2 border-sun py-6 shadow-sticker-sm bg-sun/15">
      <div className="space-y-3">
        <h3 className="leading-none font-semibold text-2xl">Formato</h3>
        {formatPresets.map((format) => (
          <div
            key={format.key}
            className={`p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker ${
              selectedFormatKey === format.key
                ? 'border-signal bg-signal/10'
                : 'border-ink/10 hover:border-signal/30'
            }`}
            onClick={() => onSelectFormat(format.key)}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink">{format.label}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
