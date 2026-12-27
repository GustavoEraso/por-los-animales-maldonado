import type { NotificationPrefs } from '@/types';

/** Default notification preferences for a member without stored settings. */
export const NOTIFICATION_DEFAULTS: NotificationPrefs = {
  recordatorio: true,
  liberado: true,
  web: true,
  urg: true,
  caso: true,
  colab: true,
  chat: false,
  adop: false,
  lev: false,
  ev: false,
  seguimientos: true,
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
    key: 'web',
    title: 'Novedades de la web',
    description: 'Cambios de publicación',
  },
  {
    key: 'urg',
    title: 'Mensajes urgentes del chat',
    description: '',
  },
  {
    key: 'caso',
    title: 'Casos nuevos',
    description: '',
  },
  {
    key: 'adop',
    title: 'Adopciones y bajas',
    description: '',
  },
  {
    key: 'lev',
    title: 'Cosas para levantar',
    description: '',
  },
  {
    key: 'ev',
    title: 'Eventos nuevos',
    description: '',
  },
  {
    key: 'colab',
    title: 'Comprobantes de colaboraciones para verificar',
    description: 'Solo para personas con acceso a Economía',
    financeOnly: true,
  },
  {
    key: 'chat',
    title: 'Todos los mensajes del chat',
    description: 'Incluye los que no son urgentes',
  },
  {
    key: 'seguimientos',
    title: 'Seguimientos que tocan hoy',
    description: 'Un resumen por la mañana',
  },
];
