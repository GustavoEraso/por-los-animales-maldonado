import type { ChangeEvent } from 'react';

interface StickerSwitchProps {
  /** Optional form field name. */
  name?: string;
  /** Controlled checked state. */
  checked?: boolean;
  /** Initial checked state for uncontrolled usage. */
  defaultChecked?: boolean;
  /** Change handler forwarded to the native checkbox. */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  /** Disables the switch. */
  disabled?: boolean;
  /** Optional id used to associate an external label. */
  id?: string;
  /** Accessible label when no external label is present. */
  'aria-label'?: string;
}

/**
 * Green sticker switch used by the share poster builder.
 *
 * The native checkbox stays accessible, while the visible track and thumb are
 * drawn with peer classes. Selected means forest green; `signal` is reserved
 * for destructive actions.
 *
 * @param props - Switch state and change handler
 * @returns The rendered switch
 *
 * @example
 * <StickerSwitch name="showName" defaultChecked onChange={handleChange} />
 */
export default function StickerSwitch({
  name,
  checked,
  defaultChecked,
  onChange,
  disabled = false,
  id,
  'aria-label': ariaLabel,
}: StickerSwitchProps) {
  return (
    <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
      <input
        id={id}
        type="checkbox"
        role="switch"
        name={name}
        checked={checked}
        defaultChecked={defaultChecked}
        onChange={onChange}
        disabled={disabled}
        aria-label={ariaLabel}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full border-2 border-ink/15 bg-ink/15 transition-colors duration-200 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:border-2 after:border-ink/15 after:bg-paper-light after:transition-transform after:duration-200 peer-checked:border-green-forest peer-checked:bg-green-forest peer-checked:after:translate-x-5 peer-checked:after:border-paper-light peer-focus-visible:ring-4 peer-focus-visible:ring-green-forest/30 peer-disabled:opacity-50"
      />
    </span>
  );
}
