import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import SponsorEditClientPage from './SponsorEditClientPage';

interface SponsorEditPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the sponsor edit page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive sponsor edit form
 */
export default function SponsorEditPage({ params }: SponsorEditPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <SponsorEditPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the sponsor edit form.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive sponsor edit form
 */
async function SponsorEditPageContent({ params }: SponsorEditPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <SponsorEditClientPage sponsorId={id} />;
}
