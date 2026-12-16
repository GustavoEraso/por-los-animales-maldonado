import { CONTROL_PANEL_CLASS, OPTION_BASE, OPTION_IDLE, OPTION_SELECTED } from './optionStyles';

interface TitleControlsProps {
  titles: string[];
  selectedTitle: string;
  titleSize: number;
  onSelectTitle: (title: string) => void;
  onTitleSizeChange: (value: number) => void;
}

/**
 * Renders title presets, custom title input, and title size slider.
 *
 * @example
 * <TitleControls
 *   titles={titles}
 *   selectedTitle={selectedTitle}
 *   titleSize={titleSize}
 *   onSelectTitle={setSelectedTitle}
 *   onTitleSizeChange={setTitleSize}
 * />
 */
export default function TitleControls({
  titles,
  selectedTitle,
  titleSize,
  onSelectTitle,
  onTitleSizeChange,
}: TitleControlsProps) {
  const isCustomTitle = !titles.includes(selectedTitle);

  return (
    <section className={CONTROL_PANEL_CLASS}>
      <div className="space-y-3">
        <h3 className="font-display text-2xl font-extrabold leading-none text-ink">
          Selector de título
        </h3>

        {titles.map((title) => {
          const isSelected = selectedTitle === title;

          return (
            <button
              key={title}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectTitle(title)}
              className={`${OPTION_BASE} ${isSelected ? OPTION_SELECTED : OPTION_IDLE}`}
            >
              {title}
            </button>
          );
        })}

        <div
          className={`rounded-2xl border-2 p-3 transition-colors ${
            isCustomTitle ? OPTION_SELECTED : OPTION_IDLE
          }`}
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs font-extrabold uppercase tracking-wide text-ink/60">
              Título personalizado
            </span>
            <input
              type="text"
              placeholder="Escribí un título"
              value={isCustomTitle ? selectedTitle : ''}
              onChange={(event) => onSelectTitle(event.target.value)}
              className="w-full bg-transparent font-medium text-ink outline-none placeholder:text-ink/40"
            />
          </label>
        </div>

        <div className="rounded-2xl border-2 border-ink/10 p-3">
          <label htmlFor="titleSize" className="font-bold text-ink">
            Tamaño del título
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="range"
              id="titleSize"
              min="14"
              max="28"
              value={titleSize}
              onChange={(event) => onTitleSizeChange(Number(event.target.value))}
              className="w-full accent-green-forest"
            />
            <span className="min-w-10 text-right text-xs font-extrabold text-ink/60">
              {titleSize}px
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
