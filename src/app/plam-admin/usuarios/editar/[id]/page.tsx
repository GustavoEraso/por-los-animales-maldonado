import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import UserEditClientPage from './UserEditClientPage';

interface UserEditPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the authorized user edit page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive user edit form
 */
export default function UserEditPage({ params }: UserEditPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <UserEditPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the user edit form.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive user edit form
 */
async function UserEditPageContent({ params }: UserEditPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <UserEditClientPage userId={id} />;
}
