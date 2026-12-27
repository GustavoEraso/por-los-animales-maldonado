'use client';

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';

interface FinanceGuardProps {
  children: ReactNode;
}

/**
 * Protects finance routes (Contabilidad and Colaboraciones).
 *
 * Requires an authenticated user with the explicit finance permission
 * (`financeAccess` flag or superadmin role). Unauthorized users are sent back
 * to the admin dashboard. Firestore rules enforce the same permission.
 *
 * @example
 * <ProtectedRoute requiredRole="rescatista">
 *   <FinanceGuard>
 *     <FinancePageContent />
 *   </FinanceGuard>
 * </ProtectedRoute>
 */
export default function FinanceGuard({ children }: FinanceGuardProps): React.ReactElement | null {
  const router = useRouter();
  const { firebaseUser, isLoadingAuth, canAccessFinance } = useAuth();

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!firebaseUser || !canAccessFinance) {
      router.replace('/plam-admin');
    }
  }, [firebaseUser, isLoadingAuth, canAccessFinance, router]);

  if (isLoadingAuth) return <Loader />;
  if (!firebaseUser || !canAccessFinance) return null;

  return <>{children}</>;
}
