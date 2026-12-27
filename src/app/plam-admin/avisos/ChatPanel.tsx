'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import Loader from '@/components/Loader';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useChatData } from '@/contexts/ChatContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { getTodayKeyUY } from '@/lib/adminFormat';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SELECT_CLASS, ADMIN_SMALL_BUTTON } from '@/lib/adminUi';
import type {
  Animal,
  AvisoType,
  JornadaPartType,
  JornadaType,
  LevantarType,
  UserType,
} from '@/types';
import { logger } from '@/lib/logger';
import { getFirstChatUrl, splitTextByLinks } from '@/lib/chatLinks';
import MessageLinkPreview from './MessageLinkPreview';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '🙏', '🐾'];
const SWIPE_REPLY_THRESHOLD = 56;
const SWIPE_REPLY_MAX = 88;

interface SwipeReplyContainerProps {
  children: React.ReactNode;
  onReply: () => void;
}

/**
 * Wraps one chat message and lets users swipe horizontally (touch or mouse)
 * to trigger the reply action, showing a reply indicator while dragging.
 */
function SwipeReplyContainer({ children, onReply }: SwipeReplyContainerProps): React.ReactElement {
  const [offset, setOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    swiping: boolean;
    offset: number;
  } | null>(null);
  const didSwipeRef = useRef<boolean>(false);

  const resetGesture = (): void => {
    gestureRef.current = null;
    setOffset(0);
    setIsDragging(false);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('article')) return;
    if (target.closest('a, button, input, textarea, select, summary, label')) return;
    didSwipeRef.current = false;
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      swiping: false,
      offset: 0,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;

    if (!gesture.swiping) {
      if (Math.abs(deltaY) > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
        resetGesture();
        return;
      }
      if (deltaX > 12 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        gesture.swiping = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setIsDragging(true);
        window.getSelection()?.removeAllRanges();
      } else {
        return;
      }
    }

    didSwipeRef.current = true;
    const clampedOffset = Math.max(0, Math.min(deltaX, SWIPE_REPLY_MAX));
    gesture.offset = clampedOffset;
    setOffset(clampedOffset);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const shouldReply = gesture.swiping && gesture.offset >= SWIPE_REPLY_THRESHOLD;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resetGesture();
    if (shouldReply) {
      onReply();
    }
  };

  const handlePointerCancel = (): void => {
    resetGesture();
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (!didSwipeRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    didSwipeRef.current = false;
  };

  const indicatorOpacity = Math.min(1, offset / 32);

  return (
    <div
      className="relative touch-pan-y"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClickCapture={handleClickCapture}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-green-forest bg-paper text-lg font-extrabold text-green-forest transition-opacity"
        style={{ opacity: indicatorOpacity }}
      >
        ↩
      </span>
      <div
        className={isDragging ? '' : 'transition-transform duration-200'}
        style={{ transform: offset > 0 ? `translateX(${offset}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}

function LinkifiedMessageText({ text }: { text: string }): React.ReactElement {
  const segments = splitTextByLinks(text);
  const firstUrl = getFirstChatUrl(text);
  return (
    <>
      <span className="whitespace-pre-wrap break-words">
        {segments.map((segment, index) =>
          segment.type === 'link' && segment.href ? (
            <a
              key={`${segment.href}-${index}`}
              href={segment.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              className="break-all font-bold underline decoration-2 underline-offset-2"
            >
              {segment.text}
            </a>
          ) : (
            <span key={`text-${index}`}>{segment.text}</span>
          )
        )}
      </span>
      {firstUrl && <MessageLinkPreview url={firstUrl} />}
    </>
  );
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit' });
}

function getDayLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Hoy';
  const date = new Date(`${dateKey}T12:00:00`);
  return date.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' });
}

interface ChatPanelProps {
  variant?: 'page' | 'floating';
  /** Called when a link inside the chat navigates to another admin page. */
  onNavigate?: () => void;
}

/**
 * Shared team chat panel used by the full chat page and the floating chat
 * widget: chronological messages, replies, reactions, pending team items and
 * system messages for pickups and events.
 */
export default function ChatPanel({
  variant = 'page',
  onNavigate,
}: ChatPanelProps): React.ReactElement {
  const { currentUser, checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const { latestAvisos, loadingAvisos, avisosError, markChatSeen } = useChatData();
  const [messageText, setMessageText] = useState<string>('');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [animalId, setAnimalId] = useState<string>('');
  const [replyTo, setReplyTo] = useState<AvisoType | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [messageToDelete, setMessageToDelete] = useState<AvisoType | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const todayKey = getTodayKeyUY();
  const animalSelectId = `chat-animal-${variant}`;

  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 500 });
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });
  const { items: pickups } = useFirestoreCollection<LevantarType>('levantar', {
    limitCount: 150,
  });
  const { items: events } = useFirestoreCollection<JornadaType>('jornadas', { limitCount: 100 });
  const { items: eventParts } = useFirestoreCollection<JornadaPartType>('jparts', {
    limitCount: 300,
  });

  const messages = useMemo(() => [...latestAvisos].reverse(), [latestAvisos]);

  const activeAnimals = useMemo(
    () =>
      animals
        .filter((animal) => !animal.isDeleted)
        .sort((firstAnimal, secondAnimal) =>
          String(firstAnimal.name || '').localeCompare(String(secondAnimal.name || ''))
        ),
    [animals]
  );

  const animalNameById = useMemo(() => {
    const map = new Map<string, string>();
    animals.forEach((animal) => map.set(animal.id, animal.name || 'Sin nombre'));
    return map;
  }, [animals]);

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id, user.name || ''));
    return map;
  }, [users]);

  const eventById = useMemo(() => {
    const map = new Map<string, JornadaType>();
    events.forEach((event) => map.set(event.id, event));
    return map;
  }, [events]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    if (!loadingAvisos) {
      markChatSeen();
    }
  }, [loadingAvisos, latestAvisos.length, markChatSeen]);

  const resolveAuthorName = (aviso: AvisoType): string => {
    if (aviso.aName) return aviso.aName;
    if (aviso.a && aviso.a === currentUser?.id) return currentUser.name;
    return (aviso.a && userNameByEmail.get(aviso.a)) || 'Una integrante';
  };

  const pendingPickups = useMemo(
    () => pickups.filter((item) => item.estado !== 'hecho' && !item.toma),
    [pickups]
  );

  const pendingEvents = useMemo(() => {
    const limitKey = new Date();
    limitKey.setDate(limitKey.getDate() + 14);
    const limitDate = limitKey.toISOString().slice(0, 10);
    return events.filter((event) => event.fecha >= todayKey && event.fecha <= limitDate);
  }, [events, todayKey]);

  const handleInternalNavigate = (): void => {
    onNavigate?.();
  };

  const handleOpenEvent = (eventId?: string): void => {
    if (eventId && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('plam:open-event', { detail: { eventId } }));
    }
    onNavigate?.();
  };

  const handleReply = (aviso: AvisoType): void => {
    setReplyTo(aviso);
    setSelectedMessageId(null);
    textareaRef.current?.focus();
  };

  const handleReaction = async (aviso: AvisoType, emoji: string): Promise<void> => {
    if (!currentUser) return;
    const currentReactions = { ...(aviso.reac || {}) };
    const usersForEmoji = Array.isArray(currentReactions[emoji]) ? currentReactions[emoji] : [];
    const nextUsers = usersForEmoji.includes(currentUser.id)
      ? usersForEmoji.filter((email) => email !== currentUser.id)
      : [...usersForEmoji, currentUser.id];
    if (nextUsers.length > 0) currentReactions[emoji] = nextUsers;
    else delete currentReactions[emoji];
    setSelectedMessageId(null);
    try {
      await updateDoc(doc(db, 'avisos', aviso.id), { reac: currentReactions });
    } catch (error) {
      logger({
        level: 'error',
        code: 'CHAT_REACTION_ERROR',
        message: 'Error updating reaction:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo reaccionar',
        text: 'Intentá de nuevo.',
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const trimmedText = messageText.trim().slice(0, 2000);
    if (!trimmedText || !currentUser) return;
    setIsSending(true);
    try {
      const messageId = generateId();
      await postFirestoreData({
        data: {
          txt: trimmedText,
          urg: isUrgent,
          tipo: isUrgent ? 'urg' : 'chat',
          animalId: animalId || '',
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
          ...(replyTo
            ? {
                re: {
                  id: replyTo.id,
                  n: replyTo.a ? resolveAuthorName(replyTo) : replyTo.aName || 'PLAM',
                  txt: String(replyTo.txt || '').slice(0, 140),
                },
              }
            : {}),
        },
        currentCollection: 'avisos',
        id: messageId,
      });
      void notifyPlamEvent('aviso', messageId);
      setMessageText('');
      setIsUrgent(false);
      setAnimalId('');
      setReplyTo(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_CHAT_MESSAGE_ERROR',
        message: 'Error sending chat message:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo enviar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!messageToDelete) return;
    setIsDeleting(true);
    try {
      await deleteFirestoreData({ collection: 'avisos', docId: messageToDelete.id });
      handleToast({ type: 'success', title: 'Mensaje borrado', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_CHAT_MESSAGE_ERROR',
        message: 'Error deleting message:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo borrar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsDeleting(false);
      setMessageToDelete(null);
    }
  };

  if (loadingAvisos) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <Loader />
      </div>
    );
  }

  let lastDayKey = '';

  return (
    <>
      <div className={`flex min-h-0 flex-col gap-3 ${variant === 'floating' ? 'flex-1' : ''}`}>
        <div className="flex flex-wrap gap-2">
          {pendingPickups.slice(0, 4).map((pickup) => (
            <Link
              key={pickup.id}
              href="/plam-admin/insumos?mode=levantar"
              prefetch={false}
              onClick={handleInternalNavigate}
              className="inline-flex items-center gap-1 rounded-full border-2 border-signal/40 bg-signal/10 px-3 py-1.5 text-xs font-extrabold text-signal"
            >
              🚗 {pickup.que} · ¿quién lo levanta?
            </Link>
          ))}
          {pendingEvents.map((event) => {
            const parts = eventParts.filter((part) => part.jor === event.id);
            const animalsWithoutTransport = parts.filter(
              (part) => part.tipo === 'animal' && (!part.lleva || !part.trae)
            ).length;
            const attending = parts.some(
              (part) => part.tipo === 'persona' && part.a === currentUser?.id
            );
            return (
              <div key={event.id} className="flex flex-wrap gap-1.5">
                {animalsWithoutTransport > 0 && (
                  <Link
                    href={`/plam-admin/agenda?mode=events&event=${event.id}`}
                    prefetch={false}
                    onClick={() => handleOpenEvent(event.id)}
                    className="inline-flex items-center gap-1 rounded-full border-2 border-signal/40 bg-signal/10 px-3 py-1.5 text-xs font-extrabold text-signal"
                  >
                    🎪 {event.titulo} · {animalsWithoutTransport} sin traslado
                  </Link>
                )}
                {!attending && (
                  <Link
                    href={`/plam-admin/agenda?mode=events&event=${event.id}`}
                    prefetch={false}
                    onClick={() => handleOpenEvent(event.id)}
                    className="inline-flex items-center gap-1 rounded-full border-2 border-ink/15 bg-paper px-3 py-1.5 text-xs font-extrabold text-ink"
                  >
                    🎪 {event.titulo} · ¿vas?
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        {messages.length === 0 ? (
          <div className={`admin-empty ${variant === 'floating' ? 'flex-1' : ''}`}>
            <p className="font-bold">Todavía no hay mensajes.</p>
            <p className="text-xs">Escribí el primero.</p>
          </div>
        ) : (
          <div
            ref={messagesContainerRef}
            className={`flex flex-col gap-2 overflow-y-auto pr-1 ${
              variant === 'floating' ? 'min-h-0 flex-1' : 'max-h-[28rem]'
            }`}
          >
            {avisosError && (
              <p className="rounded-2xl bg-signal/10 p-3 text-sm font-bold text-signal">
                No se pudieron cargar los mensajes.
              </p>
            )}
            {messages.map((aviso) => {
              const dayKey = new Date(aviso.t || Date.now()).toISOString().slice(0, 10);
              let dayHeader: React.ReactNode = null;
              if (dayKey !== lastDayKey) {
                lastDayKey = dayKey;
                dayHeader = (
                  <div
                    key={`day-${dayKey}`}
                    className="my-1 text-center text-[11px] font-extrabold uppercase tracking-wide text-ink/40"
                  >
                    {getDayLabel(dayKey, todayKey)}
                  </div>
                );
              }
              const isMine = Boolean(aviso.a && aviso.a === currentUser?.id);
              const isSelected = selectedMessageId === aviso.id;
              const reactions = Object.entries(aviso.reac || {}).filter(
                ([, emails]) => Array.isArray(emails) && emails.length > 0
              );
              const canDelete = (isMine || isAdmin) && aviso.kind !== 'lev' && aviso.kind !== 'ev';
              const linkedAnimalName = aviso.animalId
                ? animalNameById.get(aviso.animalId)
                : undefined;
              const linkedEventId =
                aviso.kind === 'ev' || aviso.tipo === 'ev' ? aviso.ref : undefined;
              const linkedEvent = linkedEventId ? eventById.get(linkedEventId) : undefined;
              const eventFlyer = linkedEvent?.flyer || aviso.flyer;
              const eventFlyerUrl = eventFlyer?.imgUrl;
              const isSystem = Boolean(aviso.kind) || (!aviso.a && aviso.aName);
              const reactionHtml = reactions.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {reactions.map(([emoji, emails]) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => void handleReaction(aviso, emoji)}
                      title={emails
                        .map((email) =>
                          email === currentUser?.id ? 'Vos' : userNameByEmail.get(email) || email
                        )
                        .join(', ')}
                      className={`inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 text-xs font-extrabold ${
                        currentUser && emails.includes(currentUser.id)
                          ? 'border-green-forest bg-green-forest/10 text-green-forest'
                          : 'border-ink/10 bg-paper text-ink'
                      }`}
                    >
                      {emoji} {emails.length}
                    </button>
                  ))}
                </div>
              );
              const actions =
                isSelected && currentUser ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-2xl bg-paper p-2">
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => void handleReaction(aviso, emoji)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-base hover:bg-sun"
                        aria-label={`Reaccionar con ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleReply(aviso)}
                      className="ml-1 text-xs font-extrabold text-ink underline-offset-2 hover:underline"
                    >
                      Responder
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setMessageToDelete(aviso)}
                        className="text-xs font-extrabold text-signal underline-offset-2 hover:underline"
                      >
                        Borrar
                      </button>
                    )}
                  </div>
                ) : null;

              return (
                <div key={aviso.id}>
                  {dayHeader}
                  <SwipeReplyContainer onReply={() => handleReply(aviso)}>
                    {isSystem ? (
                      <article
                        className={`mx-auto max-w-2xl cursor-pointer rounded-2xl border-2 bg-paper px-3 py-2 text-sm font-semibold text-ink ${
                          aviso.urg ? 'border-signal/40 bg-signal/5' : 'border-ink/10'
                        }`}
                        onClick={() =>
                          setSelectedMessageId((previous) =>
                            previous === aviso.id ? null : aviso.id
                          )
                        }
                      >
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                          {aviso.kind === 'lev'
                            ? '🚗 Para levantar'
                            : aviso.kind === 'ev'
                              ? '🎪 Eventos'
                              : '💬 Aviso'}
                          {aviso.urg ? ' · Urgente' : ''}
                        </p>
                        <div className="mt-1">
                          <LinkifiedMessageText text={aviso.txt} />
                        </div>
                        {eventFlyerUrl && (
                          <Link
                            href={`/plam-admin/agenda?mode=events&event=${linkedEvent?.id || linkedEventId || ''}`}
                            prefetch={false}
                            onClick={(clickEvent) => {
                              clickEvent.stopPropagation();
                              handleOpenEvent(linkedEvent?.id || linkedEventId || '');
                            }}
                            className="mt-2 block w-fit"
                          >
                            <img
                              src={eventFlyerUrl}
                              alt={
                                linkedEvent?.titulo
                                  ? `Flyer de ${linkedEvent.titulo}`
                                  : 'Flyer del evento'
                              }
                              loading="lazy"
                              className="max-h-72 max-w-full rounded-2xl border-2 border-ink/10 object-contain"
                            />
                          </Link>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {aviso.kind === 'lev' && (
                            <Link
                              href="/plam-admin/insumos?mode=levantar"
                              prefetch={false}
                              onClick={handleInternalNavigate}
                              className={ADMIN_SMALL_BUTTON}
                            >
                              Abrir →
                            </Link>
                          )}
                          {aviso.kind === 'ev' && (
                            <Link
                              href={`/plam-admin/agenda?mode=events${aviso.ref ? `&event=${aviso.ref}` : ''}`}
                              prefetch={false}
                              onClick={() => handleOpenEvent(aviso.ref)}
                              className={ADMIN_SMALL_BUTTON}
                            >
                              Abrir →
                            </Link>
                          )}
                          {aviso.animalId && (
                            <Link
                              href={`/plam-admin/animales/${aviso.animalId}`}
                              prefetch={false}
                              onClick={(clickEvent) => {
                                clickEvent.stopPropagation();
                                handleInternalNavigate();
                              }}
                              className={ADMIN_SMALL_BUTTON}
                            >
                              🐾 {linkedAnimalName || 'Ver animal'}
                            </Link>
                          )}
                          <span className="text-[11px] font-semibold text-ink/50">
                            {aviso.a ? resolveAuthorName(aviso) : aviso.aName} ·{' '}
                            {formatMessageTime(aviso.t)}
                          </span>
                        </div>
                        {reactionHtml}
                        {actions}
                      </article>
                    ) : (
                      <article
                        className={`max-w-[85%] cursor-pointer rounded-2xl border-2 px-3 py-2 text-sm font-semibold shadow-sticker-sm sm:max-w-[75%] ${
                          isMine
                            ? 'ml-auto border-green-forest/30 bg-green-forest text-paper-light'
                            : 'border-ink/10 bg-paper-light text-ink'
                        } ${aviso.urg ? 'ring-2 ring-signal' : ''}`}
                        onClick={() =>
                          setSelectedMessageId((previous) =>
                            previous === aviso.id ? null : aviso.id
                          )
                        }
                      >
                        <p
                          className={`text-[11px] font-extrabold ${
                            isMine ? 'text-paper-light/80' : 'text-ink/55'
                          }`}
                        >
                          {resolveAuthorName(aviso)}
                          {aviso.urg ? ' · 🚨 Urgente' : ''}
                        </p>
                        {aviso.re && (
                          <div
                            className={`my-1 rounded-2xl border-l-4 px-2 py-1 text-xs ${
                              isMine
                                ? 'border-sun bg-paper-light/10 text-paper-light/85'
                                : 'border-green-forest bg-paper text-ink/70'
                            }`}
                          >
                            <strong>{aviso.re.n}</strong>: {aviso.re.txt}
                          </div>
                        )}
                        <div className="mt-0.5">
                          <LinkifiedMessageText text={aviso.txt} />
                        </div>
                        {aviso.animalId && (
                          <Link
                            href={`/plam-admin/animales/${aviso.animalId}`}
                            prefetch={false}
                            onClick={(clickEvent) => {
                              clickEvent.stopPropagation();
                              handleInternalNavigate();
                            }}
                            className={`mt-1 inline-flex rounded-full px-2 py-1 text-[11px] font-extrabold ${
                              isMine
                                ? 'bg-paper-light/15 text-paper-light'
                                : 'bg-paper text-green-forest'
                            }`}
                          >
                            🐾 {linkedAnimalName || 'Ver animal'}
                          </Link>
                        )}
                        <div
                          className={`mt-1 text-right text-[10px] font-semibold ${
                            isMine ? 'text-paper-light/70' : 'text-ink/45'
                          }`}
                        >
                          {formatMessageTime(aviso.t)}
                        </div>
                        {reactionHtml}
                        {actions}
                      </article>
                    )}
                  </SwipeReplyContainer>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-2">
          {replyTo && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-paper px-3 py-2 text-xs font-semibold text-ink/75">
              <span className="truncate">
                ↩ Respondiendo a <strong>{resolveAuthorName(replyTo)}</strong>:{' '}
                {String(replyTo.txt).slice(0, 100)}
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="shrink-0 text-[11px] font-extrabold uppercase text-signal"
              >
                Cancelar
              </button>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <textarea
              ref={textareaRef}
              value={messageText}
              onChange={(event) => setMessageText(event.target.value)}
              rows={2}
              maxLength={2000}
              required
              placeholder="Escribí un mensaje…"
              className="min-h-16 flex-1 rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold focus:border-green-forest focus:outline-none"
            />
            <button type="submit" disabled={isSending} className={ADMIN_PRIMARY_BUTTON}>
              {isSending ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
          <details className="rounded-2xl border-2 border-ink/10 bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-extrabold text-ink/70">
              Opciones del mensaje (urgente / vincular animal)
            </summary>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor={animalSelectId} className="admin-label">
                  Vincular a un animal
                </label>
                <select
                  id={animalSelectId}
                  value={animalId}
                  onChange={(event) => setAnimalId(event.target.value)}
                  className={ADMIN_SELECT_CLASS}
                >
                  <option value="">Sin animal vinculado</option>
                  {activeAnimals.map((animal) => (
                    <option key={animal.id} value={animal.id}>
                      {animal.name || 'Sin nombre'} ({animal.id})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border-2 border-ink/10 bg-paper-light px-3 text-sm font-extrabold text-ink">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(event) => setIsUrgent(event.target.checked)}
                  className="admin-checkbox"
                />
                Urgente
              </label>
            </div>
          </details>
        </form>
      </div>

      <ConfirmDialog
        isOpen={messageToDelete !== null}
        title="Borrar mensaje"
        message="¿Seguro que querés borrar este mensaje del chat?"
        confirmText={isDeleting ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setMessageToDelete(null)}
      />
    </>
  );
}
