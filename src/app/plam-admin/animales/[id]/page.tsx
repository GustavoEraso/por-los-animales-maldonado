import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import AnimalClientPage from './AnimalClientPage';

interface AnimalPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the administrative animal detail page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive animal detail page
 */
export default function AnimalPage({ params }: AnimalPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <AnimalPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the client animal detail page.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive animal detail page
 */
async function AnimalPageContent({ params }: AnimalPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <AnimalClientPage animalId={id} />;
}
