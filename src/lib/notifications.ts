import type { NotificationPrefs } from '@/types';

/** Default notification preferences for a member without stored settings. */
export const NOTIFICATION_DEFAULTS: NotificationPrefs = {
  recordatorio: true,
  liberado: true,
  urgentes: true,
  seguimientos: true,
  colab: true,
  avisos: false,
};

export interface NotificationOption {
  key: keyof NotificationPrefs;
  title: string;
  description: string;
  financeOnly?: boolean;
}

/** Notification options shown in the profile settings page. */
export const NOTIFICATION_OPTIONS: NotificationOption[] = [
  {
    key: 'recordatorio',
    title: '30 minutos antes de mi publicación',
    description: 'Con botones para confirmar o liberar el horario',
  },
  {
    key: 'liberado',
    title: 'Cuando se libera un horario de la agenda',
    description: 'Para tomarlo con un toque',
  },
  {
    key: 'urgentes',
    title: 'Avisos urgentes del equipo',
    description: '',
  },
  {
    key: 'seguimientos',
    title: 'Seguimientos que tocan hoy',
    description: 'Un resumen por la mañana',
  },
  {
    key: 'colab',
    title: 'Comprobantes de colaboraciones para verificar',
    description: 'Solo para personas con acceso a Economía',
    financeOnly: true,
  },
  {
    key: 'avisos',
    title: 'Todos los avisos del equipo',
    description: 'Incluye los que no son urgentes',
  },
];
