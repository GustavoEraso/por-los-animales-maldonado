'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ComponentType, useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  ArrowUpRightIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DollarIcon,
  EyeIcon,
  FormIcon,
  GridViewIcon,
  HeartIcon,
  HomeIcon,
  ImageIcon,
  LogoutIcon,
  MenuIcon,
  PetsIcon,
  RefreshIcon,
  SponsorIcon,
  StarIcon,
  UserIcon,
  WhatsAppIcon,
  XIcon,
  FollowUpIcon,
} from '@/components/Icons';
import { useAuth } from '@/contexts/AuthContext';
import { AdminChatProvider } from '@/contexts/ChatContext';
import { auth } from '@/firebase';
import Loader from '@/components/Loader';
import RoleGuard from '@/components/RoleGuard';
import ProtectedRoute from '@/components/ProtectedRoute';
import { revalidateCache } from '@/lib/revalidateCache';
import { handlePromiseToast } from '@/lib/handleToast';
import { logger } from '@/lib/logger';
import InstallPwaButton from '@/components/InstallPwaButton';
import FloatingChat from './FloatingChat';

type AdminNavIcon = ComponentType<{
  size?: number;
  className?: string;
  title?: string;
  color?: string;
}>;

interface AdminNavItem {
  label: string;
  href: string;
  icon: AdminNavIcon;
  requiredRole: 'rescatista' | 'admin' | 'superadmin';
  exact?: boolean;
  /** When true, only users with the finance permission see this link. */
  requiredFinance?: boolean;
}

interface AdminSidebarContentProps {
  compact: boolean;
  pathname: string;
  userEmail: string | null | undefined;
  isRevalidating: boolean;
  onRevalidate: () => void;
  onLogout: () => void;
  onNavigate?: () => void;
}

const NAV_ITEMS: AdminNavItem[] = [
  {
    label: 'Inicio',
    href: '/plam-admin',
    icon: HomeIcon,
    requiredRole: 'rescatista',
    exact: true,
  },
  {
    label: 'Para vos',
    href: '/plam-admin/para-vos',
    icon: BellIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Casos',
    href: '/plam-admin/animales',
    icon: PetsIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Chat',
    href: '/plam-admin/avisos',
    icon: FormIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Agenda',
    href: '/plam-admin/agenda',
    icon: CalendarIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Casos externos',
    href: '/plam-admin/casos-externos',
    icon: CalendarIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Seguimientos',
    href: '/plam-admin/seguimientos',
    icon: FollowUpIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Colaboraciones',
    href: '/plam-admin/colaboraciones',
    icon: HeartIcon,
    requiredRole: 'rescatista',
    requiredFinance: true,
  },
  {
    label: 'Insumos',
    href: '/plam-admin/insumos',
    icon: StarIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Contabilidad',
    href: '/plam-admin/contabilidad',
    icon: DollarIcon,
    requiredRole: 'rescatista',
    requiredFinance: true,
  },
  {
    label: 'Usuarios',
    href: '/plam-admin/usuarios',
    icon: UserIcon,
    requiredRole: 'admin',
  },
  {
    label: 'Contactos',
    href: '/plam-admin/contactos',
    icon: WhatsAppIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Formularios',
    href: '/plam-admin/formularios',
    icon: FormIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Postulantes',
    href: '/plam-admin/postulantes',
    icon: GridViewIcon,
    requiredRole: 'rescatista',
  },
  {
    label: 'Banners',
    href: '/plam-admin/banners',
    icon: ImageIcon,
    requiredRole: 'admin',
  },
  {
    label: 'Sponsors',
    href: '/plam-admin/sponsors',
    icon: SponsorIcon,
    requiredRole: 'admin',
  },
  {
    label: 'Auditoría',
    href: '/plam-admin/logs',
    icon: EyeIcon,
    requiredRole: 'superadmin',
  },
  {
    label: 'Mi perfil',
    href: '/plam-admin/perfil',
    icon: UserIcon,
    requiredRole: 'rescatista',
  },
];

/**
 * Returns whether a navigation item is active for the current pathname.
 *
 * @param pathname - Current route
 * @param item - Navigation item
 * @returns True when the item should be highlighted
 */
function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) return pathname === item.href;
  if (
    item.href === '/plam-admin/seguimientos' &&
    pathname.startsWith('/plam-admin/seguimientos/confirmar')
  ) {
    return false;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * Renders one navigation pill for the admin sidebar.
 *
 * @param props.item - Navigation item
 * @param props.compact - Hides labels on the desktop sidebar
 * @param props.active - Whether the item is the current route
 * @param props.onNavigate - Optional callback fired after navigating
 * @returns The navigation link
 */
function AdminNavLink({
  item,
  compact,
  active,
  onNavigate,
}: {
  item: AdminNavItem;
  compact: boolean;
  active: boolean;
  onNavigate?: () => void;
}): React.ReactElement {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      prefetch={false}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`group flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-extrabold transition-all duration-200 ${
        active
          ? 'bg-sun text-ink shadow-sticker-sm'
          : 'text-paper-light/80 hover:bg-paper-light/10 hover:text-paper-light'
      } ${compact ? 'lg:justify-center lg:px-2' : ''}`}
    >
      <Icon
        size={22}
        className="h-[22px] w-[22px] shrink-0 transition-transform duration-200 group-hover:scale-110"
      />
      {!compact && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

/**
 * Sidebar navigation shared by the desktop rail and the mobile drawer.
 *
 * @param props - Current route, compact mode and actions
 * @returns The sidebar content
 */
function AdminSidebarContent({
  compact,
  pathname,
  userEmail,
  isRevalidating,
  onRevalidate,
  onLogout,
  onNavigate,
}: AdminSidebarContentProps): React.ReactElement {
  const { canAccessFinance } = useAuth();
  const canConfirmMatches = (process.env.NEXT_PUBLIC_SEGUIMIENTO_ADMIN_EMAILS || '')
    .split(',')
    .filter(Boolean)
    .includes(userEmail || '');

  return (
    <>
      <Link
        href="/plam-admin"
        prefetch={false}
        onClick={onNavigate}
        className={`mb-4 flex items-center gap-3 rounded-2xl border-2 border-paper-light/15 bg-paper-light/10 p-2 transition-colors hover:bg-paper-light/15 ${
          compact ? 'justify-center' : ''
        }`}
        aria-label="Ir al inicio del panel"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-paper-light/30 bg-paper-light p-0.5">
          <Image
            src="/logo300.webp"
            alt="Logo de Por los Animales Maldonado"
            width={40}
            height={40}
            className="h-full w-full object-contain"
          />
        </span>
        {!compact && (
          <span className="flex min-w-0 flex-col leading-none">
            <span className="font-display text-lg font-extrabold tracking-tight">PLAM</span>
            <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-paper-light/60">
              Administración
            </span>
          </span>
        )}
      </Link>

      <Link
        href="/"
        prefetch={false}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        title={compact ? 'Ver sitio público' : undefined}
        aria-label="Abrir el sitio público en una nueva pestaña"
        className={`mb-3 flex min-h-11 items-center gap-3 rounded-2xl border-2 border-sun/50 bg-sun/15 px-3 py-2.5 text-sm font-extrabold text-sun transition-all duration-200 hover:bg-sun/25 ${
          compact ? 'justify-center px-2' : ''
        }`}
      >
        <ArrowUpRightIcon size={20} className="h-5 w-5 shrink-0" />
        {!compact && <span className="truncate">Ver sitio público</span>}
      </Link>

      <nav aria-label="Navegación del panel" className="flex flex-col gap-1">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item);
            if (item.requiredFinance && !canAccessFinance) return null;

            return (
              <RoleGuard key={item.href} requiredRole={item.requiredRole}>
                <li>
                  <AdminNavLink
                    item={item}
                    compact={compact}
                    active={active}
                    onNavigate={onNavigate}
                  />
                </li>
              </RoleGuard>
            );
          })}

          {canConfirmMatches && (
            <RoleGuard requiredRole="rescatista">
              <li>
                <AdminNavLink
                  item={{
                    label: 'Confirmar',
                    href: '/plam-admin/seguimientos/confirmar',
                    icon: CheckIcon,
                    requiredRole: 'rescatista',
                  }}
                  compact={compact}
                  active={isNavItemActive(pathname, {
                    label: 'Confirmar',
                    href: '/plam-admin/seguimientos/confirmar',
                    icon: CheckIcon,
                    requiredRole: 'rescatista',
                  })}
                  onNavigate={onNavigate}
                />
              </li>
            </RoleGuard>
          )}
        </ul>
      </nav>

      <div className="mt-auto flex flex-col gap-2 pt-4">
        <RoleGuard requiredRole="admin">
          <button
            type="button"
            onClick={onRevalidate}
            disabled={isRevalidating}
            title="Forzar actualización de todos los datos cacheados"
            className={`flex min-h-11 items-center gap-3 rounded-2xl border-2 border-paper-light/15 bg-paper-light/5 px-3 py-2.5 text-sm font-extrabold text-paper-light/80 transition-all duration-200 hover:bg-paper-light/10 hover:text-paper-light disabled:cursor-wait disabled:opacity-60 ${
              compact ? 'justify-center px-2' : ''
            }`}
          >
            <RefreshIcon
              size={20}
              title="Revalidar caché"
              className={`h-5 w-5 shrink-0 ${isRevalidating ? 'animate-spin' : ''}`}
            />
            {!compact && <span>{isRevalidating ? 'Revalidando…' : 'Revalidar caché'}</span>}
          </button>
        </RoleGuard>

        <InstallPwaButton compact={compact} />

        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            onLogout();
          }}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className={`flex min-h-11 items-center gap-3 rounded-2xl border-2 border-paper-light/15 bg-paper-light/5 px-3 py-2.5 text-sm font-extrabold text-paper-light/80 transition-all duration-200 hover:bg-paper-light/10 hover:text-paper-light ${
            compact ? 'justify-center px-2' : ''
          }`}
        >
          <LogoutIcon size={20} title="Cerrar sesión" className="h-5 w-5 shrink-0" />
          {!compact && <span>Cerrar sesión</span>}
        </button>
      </div>
    </>
  );
}

/**
 * Client shell for the admin panel with authentication, role guards and responsive navigation.
 *
 * The server `layout.tsx` wraps this shell in a Suspense boundary so `usePathname`
 * can suspend while Cache Components prerenders dynamic route segments.
 *
 * The admin owns its own chrome: the public site header and footer are not rendered
 * here. Desktop uses a collapsible sticker sidebar. Mobile uses a sticky top bar and
 * a full-height drawer. The content area keeps the cream paper background and the
 * admin pages own their internal spacing.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { firebaseUser, isLoadingAuth, isAuthorized } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isRevalidating, setIsRevalidating] = useState<boolean>(false);

  useEffect(() => {
    if (isLoadingAuth) return;

    if (!firebaseUser || !isAuthorized) {
      router.replace('/login');
    }
  }, [firebaseUser, isLoadingAuth, isAuthorized, router]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async (): Promise<void> => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      logger({
        level: 'error',
        code: 'ADMIN_LOGOUT_ERROR',
        message: 'Error al cerrar sesión:',
        data: error,
      });
    }
  };

  const handleRevalidate = async (): Promise<void> => {
    setIsRevalidating(true);

    try {
      await handlePromiseToast(revalidateCache('revalidate-all'), {
        messages: {
          pending: {
            title: 'Invalidando caché...',
            text: 'Por favor espera mientras se actualiza el caché',
          },
          success: {
            title: 'Caché invalidado',
            text: 'El caché fue invalidado exitosamente',
          },
          error: {
            title: 'Error',
            text: 'No se pudo invalidar el caché',
          },
        },
      });
    } finally {
      setIsRevalidating(false);
    }
  };

  if (isLoadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <Loader />
      </div>
    );
  }

  if (!firebaseUser) return null;

  return (
    <ProtectedRoute requiredRole="rescatista">
      <AdminChatProvider>
        <div className="admin-app min-h-screen bg-paper">
          <div className="sticky top-0 z-40 flex items-center justify-between border-b-2 border-ink/10 bg-paper-light px-4 py-3 shadow-sticker-sm lg:hidden">
            <Link
              href="/plam-admin"
              prefetch={false}
              className="flex items-center gap-2"
              aria-label="Ir al inicio del panel"
            >
              <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-ink/10 bg-paper p-0.5">
                <Image
                  src="/logo300.webp"
                  alt="Logo de Por los Animales Maldonado"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="font-display text-lg font-extrabold leading-none text-ink">
                PLAM Admin
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="admin-icon-button"
              aria-label="Abrir menú del panel"
              aria-expanded={isMobileMenuOpen}
            >
              <MenuIcon size={20} title="Abrir menú" />
            </button>
          </div>

          <div className="lg:flex lg:items-start">
            <aside
              className={`sticky top-3 ml-3 mt-3 hidden h-[calc(100vh-1.5rem)] shrink-0 flex-col overflow-hidden rounded-sticker-lg border-4 border-paper-light bg-green-forest p-3 text-paper-light shadow-sticker-lg transition-[width] duration-300 lg:flex ${
                isSidebarOpen ? 'w-64' : 'w-20'
              }`}
            >
              <div className="admin-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pr-1">
                <AdminSidebarContent
                  compact={!isSidebarOpen}
                  pathname={pathname}
                  userEmail={firebaseUser.email}
                  isRevalidating={isRevalidating}
                  onRevalidate={handleRevalidate}
                  onLogout={handleLogout}
                />
              </div>

              <button
                type="button"
                onClick={() => setIsSidebarOpen((isOpen) => !isOpen)}
                className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-2xl border-2 border-paper-light/15 bg-paper-light/5 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-paper-light/70 transition-colors hover:bg-paper-light/10 hover:text-paper-light"
                aria-label={isSidebarOpen ? 'Colapsar menú' : 'Expandir menú'}
              >
                {isSidebarOpen ? (
                  <>
                    <ChevronLeftIcon size={16} title="Colapsar" />
                    <span>Colapsar</span>
                  </>
                ) : (
                  <ChevronRightIcon size={16} title="Expandir" />
                )}
              </button>
            </aside>

            <main className="min-w-0 flex-1">{children}</main>
          </div>

          {isMobileMenuOpen && (
            <div className="fixed inset-0 z-[70] lg:hidden">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute inset-0 bg-ink/60"
                aria-label="Cerrar menú del panel"
              />

              <aside className="relative flex h-full w-[min(18rem,85vw)] flex-col overflow-hidden border-r-4 border-paper-light bg-green-forest p-4 text-paper-light shadow-sticker-lg">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="font-display text-xl font-extrabold leading-none">
                    PLAM Admin
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-paper-light/20 bg-paper-light/10 text-paper-light transition-colors hover:bg-paper-light/20"
                    aria-label="Cerrar menú"
                  >
                    <XIcon size={20} title="Cerrar menú" />
                  </button>
                </div>

                <div className="admin-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pr-1">
                  <AdminSidebarContent
                    compact={false}
                    pathname={pathname}
                    userEmail={firebaseUser.email}
                    isRevalidating={isRevalidating}
                    onRevalidate={handleRevalidate}
                    onLogout={handleLogout}
                    onNavigate={() => setIsMobileMenuOpen(false)}
                  />
                </div>
              </aside>
            </div>
          )}

          <FloatingChat />
        </div>
      </AdminChatProvider>
    </ProtectedRoute>
  );
}
