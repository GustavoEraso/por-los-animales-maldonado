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
  return (
    <section className="flex flex-col gap-6 p-6 rounded-sticker border-2 border-sun py-6 shadow-sticker-sm bg-sun/15">
      <div className="space-y-3">
        <h3 className="leading-none font-semibold text-2xl">Selector de título</h3>
        {titles.map((title) => (
          <div
            key={title}
            className={`p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker ${
              selectedTitle === title
                ? 'border-signal bg-signal/10'
                : 'border-ink/10 hover:border-signal/30'
            }`}
            onClick={() => onSelectTitle(title)}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink">{title}</span>
            </div>
          </div>
        ))}

        <div
          className={`p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker ${
            !titles.some((title) => title === selectedTitle)
              ? 'border-signal bg-signal/10'
              : 'border-ink/10 hover:border-signal/30'
          }`}
        >
          <label className="flex items-center justify-between">
            <input
              type="text"
              placeholder="Título personalizado"
              onChange={(e) => onSelectTitle(e.target.value)}
              onClick={(e) => onSelectTitle(e.currentTarget.value)}
              className="font-medium text-ink outline-0"
            ></input>
          </label>
        </div>

        <div className="p-3 rounded-2xl border-2 cursor-pointer transition-all hover:shadow-sticker border-ink/10 hover:border-signal/30 ">
          <label htmlFor="titleSize">Tamaño del título: </label>
          <span className="text-center">{titleSize}px</span>
          <input
            type="range"
            id="titleSize"
            min="10"
            max="60"
            value={titleSize}
            onChange={(e) => onTitleSizeChange(Number(e.target.value))}
            className="w-full"
          />
        </div>
      </div>
    </section>
  );
}
