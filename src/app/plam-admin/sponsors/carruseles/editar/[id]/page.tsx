import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import CarouselEditClientPage from './CarouselEditClientPage';

interface CarouselEditPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the sponsor carousel edit page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive carousel edit form
 */
export default function CarouselEditPage({ params }: CarouselEditPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <CarouselEditPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the carousel edit form.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive carousel edit form
 */
async function CarouselEditPageContent({ params }: CarouselEditPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <CarouselEditClientPage carouselId={id} />;
}
