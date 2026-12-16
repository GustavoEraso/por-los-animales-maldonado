import React from 'react';
import Link from 'next/link';
import { BUTTON_VARIANTS, type ButtonVariant } from '@/lib/uiStyles';

type SmartLinkStyleProps = {
  /** Predefined cartoon sticker button variant. */
  variant?: ButtonVariant;
  /** Extra classes appended after the variant styles. */
  className?: string;
};

/**
 * Props for the SmartLink component.
 * Extends all native anchor element attributes for full compatibility.
 */
type SmartLinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className'> &
  SmartLinkStyleProps & {
    /** The URL to navigate to (internal or external) */
    href: string;
    /** Content to render inside the link */
    children: React.ReactNode;
    /** Controls Next.js prefetching for internal links */
    prefetch?: boolean;
  };

/**
 * Smart link component that automatically chooses between Next.js Link and native anchor tag.
 *
 * Automatically detects if the href is internal or external and renders the appropriate
 * component with proper attributes for security and performance.
 *
 * Optionally accepts a `variant` prop to apply predefined button styles from the design system.
 * Extra classes can be passed through `className` and are appended after the variant styles.
 *
 * Inherits all native anchor element props for full compatibility.
 *
 * @param props - The component props (extends all anchor attributes)
 * @returns React element (Link for internal routes, anchor for external)
 *
 * @example
 * // Internal link (renders Next.js Link)
 * <SmartLink href="/animales">Ver animales</SmartLink>
 *
 * @example
 * // External link (renders anchor with security attributes)
 * <SmartLink href="https://instagram.com/account">Instagram</SmartLink>
 *
 * @example
 * // Primary button style
 * <SmartLink href="/nosotros" variant="primary">Ver más</SmartLink>
 *
 * @example
 * // Primary button with a compact size
 * <SmartLink href="/adopta" variant="primary" className="px-4 py-2 text-xs">
 *   Adoptá
 * </SmartLink>
 */
export default function SmartLink({
  href,
  children,
  variant,
  className,
  prefetch,
  ...props
}: SmartLinkProps): React.ReactElement {
  const resolvedClassName = [variant ? BUTTON_VARIANTS[variant] : '', className]
    .filter(Boolean)
    .join(' ');

  // Check if the URL is external
  const isExternal =
    href.startsWith('http') ||
    href.startsWith('https://') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('//');

  if (isExternal) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={resolvedClassName}
        {...props}
      >
        {children}
      </a>
    );
  }

  // Internal link - use Next.js Link
  return (
    <Link href={href} prefetch={prefetch} className={resolvedClassName} {...props}>
      {children}
    </Link>
  );
}
