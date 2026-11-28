'use client';

import { useEffect, useState } from 'react';
import { SponsorType, CarouselType, CarouselsConfigType } from '@/types';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import Image from 'next/image';
import { EditIcon, TrashIcon } from '@/components/Icons';
import { Modal } from '@/components/Modal';
import { handlePromiseToast } from '@/lib/handleToast';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { auth } from '@/firebase';
import { deleteImage } from '@/lib/deleteIgame';
import Link from 'next/link';

import ProtectedRoute from '@/components/ProtectedRoute';
import { revalidateCache } from '@/lib/revalidateCache';
import { logger } from '@/lib/logger';
import { hasSponsorCardContent, isSponsorShownInDonations } from '@/lib/sponsorCard';
import { getButtonClass } from '@/lib/uiStyles';

/**
 * Admin page for managing sponsors and carousels.
 */
export default function PlamAdminSponsors() {
  const [sponsors, setSponsors] = useState<SponsorType[]>([]);
  const [carousels, setCarousels] = useState<CarouselType[]>([]);
  const [carouselsConfig, setCarouselsConfig] = useState<CarouselsConfigType>({});
  const [expandedPlaces, setExpandedPlaces] = useState<Set<string>>(new Set());

  const toggleExpandedPlace = (place: string) => {
    setExpandedPlaces((prev) => {
      const next = new Set(prev);
      if (next.has(place)) next.delete(place);
      else next.add(place);
      return next;
    });
  };

  const fetchData = async () => {
    const [sponsorsRes, carouselsRes, configRes] = await Promise.all([
      getFirestoreData({ currentCollection: 'sponsors' }),
      getFirestoreData({ currentCollection: 'carousels' }),
      getFirestoreDocById<CarouselsConfigType>({
        currentCollection: 'config',
        id: 'carouselsConfig',
      }),
    ]);
    setSponsors(sponsorsRes.sort((a, b) => a.name.localeCompare(b.name)));
    setCarousels(carouselsRes);
    if (configRes) setCarouselsConfig(configRes);
  };

  useEffect(() => {
    const load = async () => {
      const [sponsorsRes, carouselsRes, configRes] = await Promise.all([
        getFirestoreData({ currentCollection: 'sponsors' }),
        getFirestoreData({ currentCollection: 'carousels' }),
        getFirestoreDocById<CarouselsConfigType>({
          currentCollection: 'config',
          id: 'carouselsConfig',
        }),
      ]);
      setSponsors(sponsorsRes.sort((a, b) => a.name.localeCompare(b.name)));
      setCarousels(carouselsRes);
      if (configRes) setCarouselsConfig(configRes);
    };
    load();
  }, []);

  const handleDeleteSponsor = async (sponsorId: string) => {
    const current = sponsors.find((s) => s.id === sponsorId);
    if (!current) return;

    // Build updated carousels removing the deleted sponsor from all sponsorIds
    const affectedCarousels = carousels
      .filter((c) => c.sponsorIds.includes(sponsorId))
      .map((c) => ({ ...c, sponsorIds: c.sponsorIds.filter((id) => id !== sponsorId) }));

    try {
      await createAuditLog({
        type: 'sponsor',
        action: 'delete',
        entityId: sponsorId,
        modifiedBy: auth.currentUser?.email || 'system',
      });
      await handlePromiseToast(
        Promise.all([
          deleteImage(current.image.imgId),
          deleteFirestoreData({ collection: 'sponsors', docId: sponsorId }),
          ...affectedCarousels.map((c) =>
            postFirestoreData<CarouselType>({ data: c, currentCollection: 'carousels', id: c.id })
          ),
        ]),
        {
          messages: {
            pending: { title: 'Eliminando sponsor', text: 'Borrando el sponsor...' },
            success: { title: 'Sponsor eliminado', text: 'El sponsor se eliminó correctamente' },
            error: { title: 'Error', text: 'No se pudo eliminar el sponsor' },
          },
        }
      );
      await revalidateCache('sponsors');
      await fetchData();
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_SPONSOR_ERROR',
        message: 'Error deleting sponsor:',
        data: error,
      });
    }
  };

  const handleToggleCarousel = async (carousel: CarouselType) => {
    const updated: CarouselType = { ...carousel, active: !carousel.active };
    setCarousels((prev) => prev.map((c) => (c.id === carousel.id ? updated : c)));
    try {
      await handlePromiseToast(
        postFirestoreData<CarouselType>({
          data: updated,
          currentCollection: 'carousels',
          id: carousel.id,
        }),
        {
          messages: {
            pending: { title: 'Actualizando...', text: 'Guardando cambio...' },
            success: {
              title: updated.active ? 'Carrusel activado' : 'Carrusel desactivado',
              text: `"${carousel.name}" fue ${updated.active ? 'activado' : 'desactivado'}`,
            },
            error: { title: 'Error', text: 'No se pudo actualizar el carrusel' },
          },
        }
      );
      await revalidateCache('sponsors');
    } catch (error) {
      logger({
        level: 'error',
        code: 'TOGGLE_CAROUSEL_ERROR',
        message: 'Error toggling carousel:',
        data: error,
      });
      setCarousels((prev) => prev.map((c) => (c.id === carousel.id ? carousel : c)));
    }
  };

  const handleUpdatePlacement = async (updated: CarouselsConfigType) => {
    setCarouselsConfig(updated);
    try {
      await postFirestoreData<CarouselsConfigType>({
        data: updated,
        currentCollection: 'config',
        id: 'carouselsConfig',
      });
      await revalidateCache('sponsors');
    } catch (error) {
      logger({
        level: 'error',
        code: 'UPDATE_PLACEMENTS_ERROR',
        message: 'Error updating placements:',
        data: error,
      });
      await fetchData();
    }
  };

  const handleAddToPlace = (place: string, carouselId: string) => {
    if (!carouselId || (carouselsConfig[place] ?? []).includes(carouselId)) return;
    handleUpdatePlacement({
      ...carouselsConfig,
      [place]: [...(carouselsConfig[place] ?? []), carouselId],
    });
  };

  const handleRemoveFromPlace = (place: string, carouselId: string) => {
    handleUpdatePlacement({
      ...carouselsConfig,
      [place]: (carouselsConfig[place] ?? []).filter((id) => id !== carouselId),
    });
  };

  const handleReorderInPlace = (place: string, index: number, dir: 'up' | 'down') => {
    const ids = [...(carouselsConfig[place] ?? [])];
    const target = dir === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    handleUpdatePlacement({ ...carouselsConfig, [place]: ids });
  };

  const handleDeleteCarousel = async (carouselId: string) => {
    try {
      await createAuditLog({
        type: 'carousel',
        action: 'delete',
        entityId: carouselId,
        modifiedBy: auth.currentUser?.email || 'system',
      });
      // Build updated config removing the deleted carousel from all places
      const cleanedConfig = Object.fromEntries(
        Object.entries(carouselsConfig).map(([place, ids]) => [
          place,
          ids.filter((id) => id !== carouselId),
        ])
      );

      await handlePromiseToast(
        Promise.all([
          deleteFirestoreData({ collection: 'carousels', docId: carouselId }),
          postFirestoreData<CarouselsConfigType>({
            data: cleanedConfig,
            currentCollection: 'config',
            id: 'carouselsConfig',
          }),
        ]),
        {
          messages: {
            pending: { title: 'Eliminando carrusel...', text: 'Por favor espera...' },
            success: { title: 'Carrusel eliminado', text: 'El carrusel se eliminó correctamente' },
            error: { title: 'Error', text: 'No se pudo eliminar el carrusel' },
          },
        }
      );
      await revalidateCache('sponsors');
      setCarouselsConfig(cleanedConfig);
      await fetchData();
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_CAROUSEL_ERROR',
        message: 'Error deleting carousel:',
        data: error,
      });
    }
  };

  return (
    <ProtectedRoute requiredRole="admin" redirectPath="/plam-admin">
      <main className="admin-page flex flex-col gap-8">
        <header className="admin-page-header">
          <div className="min-w-0">
            <span className="admin-eyebrow">Contenido</span>
            <h1 className="admin-title mt-2">Sponsors y carruseles</h1>
            <p className="admin-subtitle">
              Gestioná los logos, los carruseles y las ubicaciones donde aparecen en el sitio.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/plam-admin/sponsors/crear"
              prefetch={false}
              className={getButtonClass('primary', 'min-h-10 px-4 py-2 text-sm')}
            >
              + Nuevo sponsor
            </Link>
          </div>
        </header>

        {/* ── Placements ─────────────────────────────────────────── */}
        <section className="flex flex-col gap-4 bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
          <div>
            <h2 className="text-xl font-bold text-ink">Ubicaciones</h2>
            <p className="text-sm text-ink/60 mt-0.5">
              Define qué carruseles aparecen en cada página y en qué orden
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {/* Filled places — full card grid */}
            {Object.entries(carouselsConfig).filter(([, ids]) => ids.length > 0).length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {Object.entries(carouselsConfig)
                  .filter(([, ids]) => ids.length > 0)
                  .map(([place, ids]) => {
                    const available = carousels.filter((c) => !ids.includes(c.id));
                    return (
                      <div
                        key={place}
                        className="flex flex-col gap-2 bg-paper rounded-2xl border-2 border-ink/10 p-4"
                      >
                        <h3 className="font-semibold text-sm text-ink capitalize">{place}</h3>
                        <ol className="flex flex-col gap-1.5">
                          {ids.map((id, index) => {
                            const c = carousels.find((x) => x.id === id);
                            return (
                              <li
                                key={id}
                                className="flex items-center gap-2 bg-paper-light rounded-2xl border-2 border-ink/10 px-2 py-1.5"
                              >
                                <span className="w-5 h-5 text-xs font-bold text-ink/50 shrink-0 text-center">
                                  {index + 1}
                                </span>
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    c?.active ? 'bg-green-forest' : 'bg-ink/15'
                                  }`}
                                />
                                <span className="flex-1 text-sm truncate">{c?.name ?? id}</span>
                                <div className="flex gap-1 shrink-0">
                                  <button
                                    onClick={() => handleReorderInPlace(place, index, 'up')}
                                    disabled={index === 0}
                                    className="w-6 h-6 flex items-center justify-center rounded-2xl bg-paper hover:bg-ink/10 disabled:opacity-20 disabled:cursor-not-allowed text-xs"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    onClick={() => handleReorderInPlace(place, index, 'down')}
                                    disabled={index === ids.length - 1}
                                    className="w-6 h-6 flex items-center justify-center rounded-2xl bg-paper hover:bg-ink/10 disabled:opacity-20 disabled:cursor-not-allowed text-xs"
                                  >
                                    ▼
                                  </button>
                                  <button
                                    onClick={() => handleRemoveFromPlace(place, id)}
                                    className="w-6 h-6 flex items-center justify-center rounded-2xl bg-signal/10 hover:bg-signal/15 text-signal/70 hover:text-signal text-xs"
                                    title="Quitar de esta página"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                        {available.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              handleAddToPlace(place, e.target.value);
                              e.target.value = '';
                            }}
                            className="mt-1 border-2 border-ink/10 rounded-2xl px-2 py-1.5 text-sm text-ink/70 bg-paper-light focus:outline-none focus:ring-2 focus:ring-green-forest"
                          >
                            <option value="" disabled>
                              + Agregar carrusel
                            </option>
                            {available.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Empty places — collapsed accordion rows */}
            {Object.entries(carouselsConfig).filter(([, ids]) => ids.length === 0).length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-xs text-ink/50 font-medium uppercase tracking-wide px-1 pb-0.5">
                  Páginas sin carruseles
                </p>
                {Object.entries(carouselsConfig)
                  .filter(([, ids]) => ids.length === 0)
                  .map(([place]) => {
                    const isOpen = expandedPlaces.has(place);
                    return (
                      <div
                        key={place}
                        className="rounded-2xl border-2 border-ink/10 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleExpandedPlace(place)}
                          className="w-full flex items-center justify-between px-4 py-2 bg-paper hover:bg-paper transition-colors"
                        >
                          <span className="text-sm font-medium text-ink/50 capitalize">
                            {place}
                          </span>
                          <span className="text-xs text-ink/50">{isOpen ? '▲' : '▼'}</span>
                        </button>
                        {isOpen && (
                          <div className="px-4 py-3 flex flex-col gap-2 bg-paper-light">
                            {carousels.length > 0 ? (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  handleAddToPlace(place, e.target.value);
                                  e.target.value = '';
                                }}
                                className="border-2 border-ink/10 rounded-2xl px-2 py-1.5 text-sm text-ink/70 bg-paper-light focus:outline-none focus:ring-2 focus:ring-green-forest"
                              >
                                <option value="" disabled>
                                  + Agregar carrusel
                                </option>
                                {carousels.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <p className="text-xs text-ink/50 text-center py-1">
                                No hay carruseles creados todavía
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </section>

        {/* ── Carousels ──────────────────────────────────────────── */}
        <section className="flex flex-col gap-4 bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-xl font-bold text-ink">Carruseles</h2>
              <p className="text-sm text-ink/60 mt-0.5">
                Cada carrusel tiene su propia lista de sponsors, dirección y velocidad
              </p>
            </div>
            <Link
              href="/plam-admin/sponsors/carruseles/crear"
              className="flex items-center gap-2 px-4 py-2 bg-green-forest text-paper-light rounded-2xl hover:bg-green-dark transition-colors text-sm font-semibold"
            >
              + Nuevo carrusel
            </Link>
          </div>

          {carousels.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {carousels.map((carousel) => {
                const sponsorCount = carousel.sponsorIds?.length ?? 0;
                return (
                  <li
                    key={carousel.id}
                    className="flex items-center gap-3 bg-paper rounded-2xl border-2 border-ink/10 p-3 flex-wrap"
                  >
                    {/* Active toggle */}
                    <button
                      onClick={() => handleToggleCarousel(carousel)}
                      title={carousel.active ? 'Desactivar carrusel' : 'Activar carrusel'}
                      className={`w-10 h-6 rounded-full shrink-0 transition-colors relative focus:outline-none focus-visible:ring-2 focus-visible:ring-green-forest ${
                        carousel.active ? 'bg-green-forest' : 'bg-ink/15'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-paper-light shadow transition-transform ${
                          carousel.active ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-ink truncate">{carousel.name}</p>
                      <p className="text-xs text-ink/50">
                        {carousel.direction === 'normal' ? '→ Normal' : '← Invertido'} · vel.{' '}
                        {carousel.speed} · {sponsorCount}{' '}
                        {sponsorCount === 1 ? 'sponsor' : 'sponsors'}
                      </p>
                    </div>

                    {/* Sponsor thumbnails */}
                    <div className="hidden sm:flex items-center gap-1 shrink-0">
                      {carousel.sponsorIds?.slice(0, 5).map((id) => {
                        const s = sponsors.find((sp) => sp.id === id);
                        return s ? (
                          <div
                            key={id}
                            className="w-7 h-7 rounded-2xl border-2 border-ink/10 bg-paper-light overflow-hidden flex items-center justify-center"
                          >
                            <Image
                              src={s.image.imgUrl}
                              alt={s.name}
                              width={28}
                              height={28}
                              className="object-contain"
                            />
                          </div>
                        ) : null;
                      })}
                      {sponsorCount > 5 && (
                        <span className="text-xs text-ink/50">+{sponsorCount - 5}</span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/plam-admin/sponsors/carruseles/editar/${carousel.id}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-ink text-paper-light rounded-2xl hover:bg-ink/90 transition-colors text-sm"
                      >
                        <EditIcon size={14} />
                        <span className="hidden sm:inline">Editar</span>
                      </Link>
                      <Modal
                        buttonText={<TrashIcon size={14} />}
                        buttonStyles="flex items-center px-3 py-1.5 bg-signal text-paper-light rounded-2xl hover:bg-signal/90 transition-colors text-sm"
                      >
                        <div className="flex flex-col gap-4 p-6 bg-paper min-h-full">
                          <h3 className="text-xl font-bold text-signal">Eliminar carrusel</h3>
                          <p className="text-ink/70 text-sm">
                            ¿Eliminar <strong>{carousel.name}</strong>? Esta acción no se puede
                            deshacer.
                          </p>
                          <button
                            onClick={() => handleDeleteCarousel(carousel.id)}
                            className="px-6 py-3 bg-signal text-paper-light rounded-2xl hover:bg-signal/80 font-semibold"
                          >
                            Sí, eliminar
                          </button>
                        </div>
                      </Modal>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink/50 py-4 text-center">
              No hay carruseles todavía. Creá el primero con el botón de arriba.
            </p>
          )}
        </section>

        {/* ── Sponsors master catalog ────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl font-extrabold text-ink">Sponsors</h2>
              {sponsors.length > 0 && (
                <span className="text-sm text-ink/60 font-medium">
                  {sponsors.length} {sponsors.length === 1 ? 'sponsor' : 'sponsors'}
                </span>
              )}
            </div>
            <Link
              href="/plam-admin/sponsors/crear"
              className="flex items-center gap-2 px-4 py-2 bg-green-forest text-paper-light rounded-2xl hover:bg-green-dark transition-colors text-sm font-semibold"
            >
              + Nuevo sponsor
            </Link>
          </div>

          {sponsors.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {sponsors.map((sponsor) => (
                <li
                  key={sponsor.id}
                  className="flex items-center gap-2 sm:gap-4 bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm hover:shadow-sticker transition-shadow p-4"
                >
                  {/* Logo */}
                  <div className="shrink-0 w-16 h-16 rounded-2xl border-2 border-ink/5 bg-paper overflow-hidden flex items-center justify-center">
                    <Image
                      src={sponsor.image.imgUrl}
                      alt={sponsor.image.imgAlt}
                      width={64}
                      height={64}
                      className="object-contain w-full h-full p-1"
                    />
                  </div>
                  <div className="flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-ink truncate">{sponsor.name}</p>
                        {isSponsorShownInDonations(sponsor) && hasSponsorCardContent(sponsor) && (
                          <span className="inline-flex items-center rounded-full bg-green-forest/10 px-2 py-0.5 text-xs font-medium text-ink">
                            Tarjeta en Donaciones
                          </span>
                        )}
                        {sponsor.showInDonations === false && (
                          <span className="inline-flex items-center rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-ink/60">
                            Oculta en Donaciones
                          </span>
                        )}
                      </div>
                      {(sponsor.sections?.length ?? 0) > 0 ? (
                        <p className="text-xs text-ink/60 mt-0.5">
                          {sponsor.sections?.length}{' '}
                          {sponsor.sections?.length === 1 ? 'sección' : 'secciones'}
                        </p>
                      ) : sponsor.description?.trim() ? (
                        <p className="text-xs text-ink/60 line-clamp-2 mt-0.5">
                          {sponsor.description}
                        </p>
                      ) : null}
                      {sponsor.href && (
                        <a
                          href={sponsor.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-green-forest hover:underline truncate hidden md:block"
                        >
                          {sponsor.href}
                        </a>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/plam-admin/sponsors/editar/${sponsor.id}/`}
                        className="flex items-center gap-1.5 px-3 py-2 bg-ink text-paper-light rounded-2xl hover:bg-ink/90 transition-colors text-sm"
                      >
                        <EditIcon size={16} />
                        <span className="hidden sm:inline">Editar</span>
                      </Link>
                      <Modal
                        buttonText={
                          <div className="flex items-center gap-1.5">
                            <TrashIcon size={16} />
                            <span className="hidden sm:inline">Eliminar</span>
                          </div>
                        }
                        buttonStyles="flex items-center gap-1.5 px-3 py-2 bg-signal text-paper-light rounded-2xl hover:bg-signal/90 transition-colors text-sm"
                      >
                        <div className="flex flex-col justify-between items-center gap-4 p-4 w-full min-h-full bg-paper">
                          <h2 className="text-xl font-bold text-signal">Confirmar Eliminación</h2>
                          <div className="w-full flex flex-col items-center justify-center gap-2">
                            <div className="flex items-center gap-4 bg-paper-light rounded-2xl p-3 border-2 border-ink/5">
                              <Image
                                src={sponsor.image.imgUrl}
                                alt={sponsor.image.imgAlt}
                                width={64}
                                height={64}
                                className="object-contain rounded-2xl w-16 h-16"
                              />
                              <p className="font-semibold text-ink">{sponsor.name}</p>
                            </div>
                            <p className="text-ink/70 text-sm">
                              Esta acción eliminará el sponsor y su imagen de Cloudinary. No se
                              puede deshacer.
                            </p>
                          </div>
                          <button
                            onClick={() => handleDeleteSponsor(sponsor.id)}
                            className="px-6 py-3 bg-signal text-paper-light rounded-2xl hover:bg-signal/80 transition-colors font-semibold"
                          >
                            Sí, eliminar
                          </button>
                        </div>
                      </Modal>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 py-24 text-ink/50">
              <span className="text-5xl">🤝</span>
              <p className="text-lg font-medium">No hay sponsors todavía</p>
              <p className="text-sm">
                Usá el botón &quot;+ Nuevo sponsor&quot; para agregar el primero
              </p>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
