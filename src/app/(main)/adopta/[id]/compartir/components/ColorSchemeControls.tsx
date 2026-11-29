import { CONTROL_PANEL_CLASS, OPTION_BASE, OPTION_IDLE, OPTION_SELECTED } from './optionStyles';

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
 * The swatches are poster content, so they keep their own colors. The selected
 * card uses the system green, not the poster accent.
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
    <section className={CONTROL_PANEL_CLASS}>
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">
          Selector de colores
        </h3>

        {colorSchemes.map((scheme) => {
          const isSelected = selectedColorSchemeName === scheme.name;

          return (
            <button
              key={scheme.name}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectColorScheme(scheme.name)}
              className={`${OPTION_BASE} ${isSelected ? OPTION_SELECTED : OPTION_IDLE}`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium text-ink">{scheme.name}</span>
                <span className="flex shrink-0 gap-1">
                  <span
                    className="h-4 w-4 rounded-full border-2 border-ink/10"
                    style={{ backgroundColor: scheme.primary }}
                  />
                  <span
                    className="h-4 w-4 rounded-full border-2 border-ink/10"
                    style={{ backgroundColor: scheme.secondary }}
                  />
                  <span
                    className="h-4 w-4 rounded-full border-2 border-ink/10"
                    style={{ backgroundColor: scheme.accent }}
                  />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
