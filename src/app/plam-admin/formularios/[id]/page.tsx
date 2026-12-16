import { Suspense } from 'react';
import type { ReactElement } from 'react';

import Loader from '@/components/Loader';
import { getActiveAnimalsData } from '@/lib/data/animals';
import { getUsersData } from '@/lib/data/users';
import FormularioDetailContent from './FormularioDetailContent';

interface FormularioDetailPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Server wrapper for the adoption form detail page.
 *
 * Passes the dynamic route parameter promise to a Suspense-wrapped child so
 * Cache Components can prerender a fallback while the parameter and data resolve.
 *
 * @param props - Dynamic route parameters
 * @returns The loading fallback and the interactive form detail page
 */
export default function FormularioDetailPage({ params }: FormularioDetailPageProps): ReactElement {
  return (
    <Suspense fallback={<Loader />}>
      <FormularioDetailPageContent params={params} />
    </Suspense>
  );
}

/**
 * Resolves the dynamic route parameter and loads the animals and users data.
 *
 * @param props - Dynamic route parameters
 * @returns The interactive form detail page
 */
async function FormularioDetailPageContent({
  params,
}: FormularioDetailPageProps): Promise<ReactElement> {
  const { id } = await params;
  const animals = await getActiveAnimalsData();
  const users = await getUsersData();

  return <FormularioDetailContent formId={id} initialAnimals={animals} initialUsers={users} />;
}
