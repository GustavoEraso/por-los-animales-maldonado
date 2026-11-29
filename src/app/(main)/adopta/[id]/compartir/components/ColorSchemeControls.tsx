interface ColorSchemeItem {
  name: string;
  primary: `#${string}`;
  secondary: `#${string}`;
  accent: `#${string}`;
}

interface ColorSchemeControlsProps {
  colorSchemes: ColorSchemeItem[];
  selectedColorSchemeName: string;
  onSelectColorScheme: (name: string) => void;
}

/**
 * Renders the available color palettes for the share poster.
 *
 * @example
 * <ColorSchemeControls
 *   colorSchemes={colorSchemes}
 *   selectedColorSchemeName={selectedColorScheme.name}
 *   onSelectColorScheme={handleSelectColorScheme}
 * />
 */
export default function ColorSchemeControls({
  colorSchemes,
  selectedColorSchemeName,
  onSelectColorScheme,
}: ColorSchemeControlsProps) {
  return (
    <section className="flex flex-col gap-6 p-6 rounded-sticker border-2 border-sun py-6 shadow-sticker-sm bg-sun/15">
      <div className="space-y-3">
        <h3 className="leading-none font-semibold text-2xl">Selector de colores</h3>
        {colorSchemes.map((scheme) => (
          <div
            key={scheme.name}
            className={`p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker ${
              selectedColorSchemeName === scheme.name
                ? 'border-signal bg-signal/10'
                : 'border-ink/10 hover:border-signal/30'
            }`}
            onClick={() => onSelectColorScheme(scheme.name)}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink">{scheme.name}</span>
              <div className="flex gap-1">
                <div
                  className="w-4 h-4 rounded-full border-2"
                  style={{ backgroundColor: scheme.primary }}
                />
                <div
                  className="w-4 h-4 rounded-full border-2"
                  style={{ backgroundColor: scheme.secondary }}
                />
                <div
                  className="w-4 h-4 rounded-full border-2"
                  style={{ backgroundColor: scheme.accent }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
