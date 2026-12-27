import React from 'react';
import { PlusIcon, EditIcon } from '@/components/Icons';

/**
 * Props for the FloatButton component.
 */
interface FloatButtonProps {
  /** Function to execute when the button is clicked */
  action: () => void;
  /** Visual style of the button determining the icon displayed */
  buttonStyle: 'add' | 'edit';
}

/**
 * Floating action button component with customizable icons and actions.
 *
 * Displays a fixed-position floating button in the bottom-right corner of the screen.
 * Features hover opacity effects and supports two visual styles with corresponding
 * icons: 'add' for creation actions and 'edit' for modification actions.
 *
 * @param {FloatButtonProps} props - Component props
 * @param {function} props.action - Function to execute when the button is clicked
 * @param {string} props.buttonStyle - Visual style determining the icon (add|edit)
 * @returns {React.ReactElement} The rendered floating action button
 *
 * @example
 * // Add button for creating new items
 * <FloatButton
 *   action={() => navigate('/admin/animals/new')}
 *   buttonStyle="add"
 * />
 *
 * @example
 * // Edit button for modifying existing items
 * <FloatButton
 *   action={() => setEditMode(true)}
 *   buttonStyle="edit"
 * />
 *
 * @example
 * // Add new animal button in admin panel
 * <FloatButton
 *   action={() => router.push('/admin/animals/create')}
 *   buttonStyle="add"
 * />
 */
export default function FloatButton({ action, buttonStyle }: FloatButtonProps): React.ReactElement {
  return (
    <div className="fixed bottom-4 right-20 z-40">
      <button
        type="button"
        onClick={action}
        aria-label={buttonStyle === 'add' ? 'Agregar' : 'Editar'}
        className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-paper-light bg-green-forest text-paper-light shadow-sticker-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-green-dark hover:shadow-sticker active:translate-y-0.5"
      >
        {buttonStyle === 'add' && (
          <PlusIcon size={28} color="currentColor" title="Agregar" className="h-7 w-7" />
        )}
        {buttonStyle === 'edit' && (
          <EditIcon size={24} color="currentColor" title="Editar" className="h-6 w-6" />
        )}
      </button>
    </div>
  );
}
