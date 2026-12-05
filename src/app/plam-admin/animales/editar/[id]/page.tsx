import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import AnimalEditClientPage from './AnimalEditClientPage';

interface AnimalEditPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the animal edit page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive animal edit form
 */
export default function AnimalEditPage({ params }: AnimalEditPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <AnimalEditPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the client animal edit form.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive animal edit form
 */
async function AnimalEditPageContent({ params }: AnimalEditPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <AnimalEditClientPage animalId={id} />;
}
