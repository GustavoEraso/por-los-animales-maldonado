'use client';
import { useSearchParams } from 'next/navigation';
import Loginform from '@/components/LoginForm';
export default function LoginClient() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const errorMessage =
    error === 'unauthorized' ? 'No estás autorizado para acceder a esta página.' : '';

  return (
    <main className="flex flex-col items-center justify-center min-h-screen p-4">
      {errorMessage && (
        <div className="bg-signal/15 text-signal p-4 rounded-sticker mb-4">
          <p>{errorMessage}</p>
        </div>
      )}
      <Loginform />
      {errorMessage && (
        <div className="bg-signal/15 text-signal p-4 rounded-sticker mb-4">
          <p>{errorMessage}</p>
        </div>
      )}
    </main>
  );
}
