import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import PostulanteDetailContent from './PostulanteDetailContent';

interface PostulanteDetailPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the applicant (ficha de postulante) detail page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter is resolved.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive applicant detail page
 */
export default function PostulanteDetailPage({ params }: PostulanteDetailPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <PostulanteDetailPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and renders the applicant detail page.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive applicant detail page
 */
async function PostulanteDetailPageContent({
  params,
}: PostulanteDetailPageProps): Promise<ReactElement> {
  const { id } = await params;

  return <PostulanteDetailContent applicantId={id} />;
}
