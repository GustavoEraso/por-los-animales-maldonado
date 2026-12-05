import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import BannerEditClientPage from './BannerEditClientPage';

interface BannerEditPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the banner edit page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive banner edit form
 */
export default function BannerEditPage({ params }: BannerEditPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <BannerEditPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the client banner edit form.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive banner edit form
 */
async function BannerEditPageContent({ params }: BannerEditPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <BannerEditClientPage bannerId={id} />;
}
