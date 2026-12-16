'use client';
import React from 'react';
import { loginWithGoogle } from '@/lib/firebase/loginWithGoogle';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { logger } from '@/lib/logger';

/**
 * Login form component with Google authentication.
 *
 * Provides a login interface with Google OAuth integration. Displays the organization
 * logo, welcome message, and a Google sign-in button. Handles authentication flow
 * and redirects users to the admin panel on success or error page on failure.
 *
 * @returns {React.ReactElement} The rendered login form component
 *
 * @example
 * // Basic usage
 * <LoginForm />
 *
 * @example
 * // Typically used in a login page
 * export default function LoginPage() {
 *   return <LoginForm />;
 * }
 */
export default function LoginForm(): React.ReactElement {
  const router = useRouter();
  const handleGoogleSigIn = async (): Promise<void> => {
    try {
      await loginWithGoogle();
      router.replace('/plam-admin');
    } catch (error) {
      logger({
        level: 'error',
        code: 'GOOGLE_LOGIN_ERROR',
        message: error instanceof Error ? error.message : 'Google login error',
        data: error,
      });
      router.replace('/login?error=unauthorized'); // Redirect to error page if user is not authorized
    }
  };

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
            handleGoogleSigIn();
          }}
          type="button"
          className="flex w-full items-center justify-center gap-4 rounded-full border-2 border-ink/10 bg-paper-light px-5 py-4 font-display text-sm font-extrabold uppercase tracking-wide text-ink shadow-sticker transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-sun hover:shadow-sticker-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Image
            width={500}
            height={500}
            className="h-6 w-6"
            src="https://cloudinary-res.cloudinary.com/image/upload/v1645708175/sign_up/cdnlogo.com_google-icon.svg"
            alt=" google logo"
          />
          <span>Iniciar con Google</span>
        </button>
      </div>
    </div>
  );
}
