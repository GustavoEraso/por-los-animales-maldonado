'use client';
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { loginWithGoogle } from '@/lib/firebase/loginWithGoogle';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { useAuth } from '@/contexts/AuthContext';
import { handleToast } from '@/lib/handleToast';
import { logger } from '@/lib/logger';
import {
  ADMIN_GHOST_BUTTON,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
} from '@/lib/adminUi';

type RequestStatus = 'loading' | 'idle' | 'sending' | 'pending';

/**
 * Login form component with Google authentication and access request flow.
 *
 * If the Google account is not in `authorizedEmails`, the user is not signed
 * out: they can request access and wait for an admin to approve it.
 *
 * @returns {React.ReactElement} The rendered login form component
 *
 * @example
 * // Basic usage
 * <LoginForm />
 */
export default function LoginForm(): React.ReactElement {
  const router = useRouter();
  const { firebaseUser, isAuthorized, isLoadingAuth, refreshAuthorization } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [requestStatus, setRequestStatus] = useState<RequestStatus>('loading');
  const [requesterName, setRequesterName] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const userEmail = firebaseUser?.email?.toLowerCase() || '';

  useEffect(() => {
    if (firebaseUser && isAuthorized) {
      router.replace('/plam-admin');
    }
  }, [firebaseUser, isAuthorized, router]);

  useEffect(() => {
    if (!firebaseUser || isAuthorized) return;

    setRequesterName(firebaseUser.displayName || userEmail.split('@')[0] || '');
    let isActive = true;

    const loadRequest = async (): Promise<void> => {
      if (!userEmail) {
        setRequestStatus('idle');
        return;
      }
      try {
        const requestSnap = await getDoc(doc(db, 'accessRequests', userEmail));
        if (!isActive) return;
        setRequestStatus(requestSnap.exists() ? 'pending' : 'idle');
      } catch (error) {
        logger({
          level: 'error',
          code: 'LOAD_ACCESS_REQUEST_ERROR',
          message: 'Error loading access request:',
          data: error,
        });
        if (isActive) setRequestStatus('idle');
      }
    };

    void loadRequest();
    return () => {
      isActive = false;
    };
  }, [firebaseUser, isAuthorized, userEmail]);

  const handleGoogleSignIn = async (): Promise<void> => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      await loginWithGoogle();
    } catch (error) {
      logger({
        level: 'error',
        code: 'GOOGLE_LOGIN_ERROR',
        message: error instanceof Error ? error.message : 'Google login error',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo iniciar sesión',
        text: 'Intentá de nuevo con tu cuenta de Google.',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRequestAccess = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const trimmedName = requesterName.trim();
    if (!trimmedName || !userEmail) {
      handleToast({
        type: 'warning',
        title: 'Falta tu nombre',
        text: 'Escribí tu nombre para que el equipo sepa quién sos.',
      });
      return;
    }

    setRequestStatus('sending');
    try {
      await postFirestoreData({
        data: {
          email: userEmail,
          name: trimmedName,
          requestedAt: Date.now(),
          status: 'pending',
        },
        currentCollection: 'accessRequests',
        id: userEmail,
      });
      setRequestStatus('pending');
      handleToast({
        type: 'success',
        title: 'Solicitud enviada',
        text: 'Una administradora tiene que aprobar tu acceso.',
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_ACCESS_REQUEST_ERROR',
        message: 'Error creating access request:',
        data: error,
      });
      setRequestStatus('idle');
      handleToast({
        type: 'error',
        title: 'No se pudo enviar',
        text: 'Intentá de nuevo en unos minutos.',
      });
    }
  };

  const handleRefresh = async (): Promise<void> => {
    setIsRefreshing(true);
    try {
      await refreshAuthorization();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSignOut = async (): Promise<void> => {
    try {
      await signOut(auth);
      setRequestStatus('idle');
    } catch (error) {
      logger({
        level: 'error',
        code: 'LOGIN_LOGOUT_ERROR',
        message: 'Error closing session:',
        data: error,
      });
    }
  };

  if (firebaseUser && isLoadingAuth) {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center bg-paper px-6 py-16">
        <p className="text-sm font-semibold text-ink/70" role="status">
          Verificando acceso…
        </p>
      </div>
    );
  }

  if (firebaseUser && !isAuthorized) {
    return (
      <div className="flex min-h-full flex-1 flex-col justify-center bg-paper px-6 py-16 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Image
            width={500}
            height={500}
            className="mx-auto h-32 w-auto rounded-full border-4 border-paper-light bg-paper-light p-2 shadow-sticker"
            src={'/logo300.webp'}
            alt="logo por los animales"
          />
          <h2 className="mt-6 text-center font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
            Solicitar acceso
          </h2>
          <p className="mt-3 text-center text-sm font-medium leading-relaxed text-ink/70">
            Entraste con <strong>{userEmail}</strong>, pero todavía no tenés acceso al panel.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-sm">
          {requestStatus === 'loading' ? (
            <p className="text-center text-sm font-semibold text-ink/60">Buscando tu solicitud…</p>
          ) : requestStatus === 'pending' ? (
            <div className="rounded-sticker border-2 border-ink/10 bg-paper-light p-5 text-center shadow-sticker-sm">
              <p className="text-sm font-semibold text-ink">
                Tu solicitud quedó pendiente. Cuando una administradora te apruebe, vas a poder
                entrar.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  disabled={isRefreshing}
                  className={ADMIN_PRIMARY_BUTTON}
                >
                  {isRefreshing ? 'Actualizando…' : 'Actualizar estado'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className={ADMIN_GHOST_BUTTON}
                >
                  Cerrar sesión
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(event) => void handleRequestAccess(event)}
              className="flex flex-col gap-4 rounded-sticker border-2 border-ink/10 bg-paper-light p-5 shadow-sticker-sm"
            >
              <div>
                <label htmlFor="requester-name" className={ADMIN_LABEL_CLASS}>
                  Tu nombre
                </label>
                <input
                  id="requester-name"
                  type="text"
                  value={requesterName}
                  onChange={(event) => setRequesterName(event.target.value)}
                  required
                  maxLength={60}
                  placeholder="Ej.: Ana"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <button
                type="submit"
                disabled={requestStatus === 'sending'}
                className={ADMIN_PRIMARY_BUTTON}
              >
                {requestStatus === 'sending' ? 'Enviando…' : 'Pedir acceso al equipo'}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className={ADMIN_GHOST_BUTTON}
              >
                Cerrar sesión
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col justify-center bg-paper px-6 py-16 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Image
          width={500}
          height={500}
          className="mx-auto h-40 w-auto rounded-full border-4 border-paper-light bg-paper-light p-2 shadow-sticker"
          src={'/logo300.webp'}
          alt="logo por los animales"
        />
        <h2 className="mt-8 text-center font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
          Hola, bienvenido
        </h2>
        <p className="mt-4 text-center text-sm font-medium leading-relaxed text-ink/70">
          Accedé con tu cuenta de Google para continuar.
        </p>
      </div>

      <div className="mt-10 flex flex-col gap-8 sm:mx-auto sm:w-full sm:max-w-sm">
        <button
          onClick={() => {
            void handleGoogleSignIn();
          }}
          disabled={isSigningIn}
          type="button"
          className="flex w-full items-center justify-center gap-4 rounded-full border-2 border-ink/10 bg-paper-light px-5 py-4 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-sun hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:opacity-60"
        >
          <Image
            width={500}
            height={500}
            className="h-6 w-6"
            src="https://cloudinary-res.cloudinary.com/image/upload/v1645708175/sign_up/cdnlogo.com_google-icon.svg"
            alt=" google logo"
          />
          <span>{isSigningIn ? 'Ingresando…' : 'Iniciar con Google'}</span>
        </button>
      </div>
    </div>
  );
}
