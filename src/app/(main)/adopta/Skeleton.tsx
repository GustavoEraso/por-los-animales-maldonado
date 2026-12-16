import Loader from '@/components/Loader';

/**
 * Skeleton component for the Adopta page.
 *
 * Displays loading skeletons that maintain the same structure as the original page,
 * providing visual feedback while the actual content is being fetched.
 *
 * @returns {React.ReactElement} The loading skeleton
 */
export default function AdoptaSkeleton(): React.ReactElement {
  return (
    <div className="flex min-h-screen w-full flex-col items-center gap-8 bg-paper">
      <Loader />
      {/* Hero Skeleton */}
      <section className="relative flex h-[60svh] w-full justify-center overflow-hidden border-b-2 border-ink bg-ink">
        <div className="absolute h-full w-full animate-pulse bg-ink/60" />
      </section>

      <section className="flex w-full max-w-7xl flex-col items-center justify-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
        {/* SearchBox Skeleton */}
        <div className="mb-7 w-full">
          <div className="h-14 w-full animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
        </div>

        <div className="w-full">
          {/* Results count skeleton */}
          <div className="mb-4 h-5 w-48 animate-pulse bg-ink/20" />

          {/* CardContainer Skeleton - Grid of card skeletons */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-6 sm:p-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <CardSkeleton key={`card-skeleton-${index}`} />
            ))}
          </div>

          {/* Pagination Skeleton */}
          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="h-5 w-40 animate-pulse bg-ink/20" />
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
              <div className="h-10 w-10 animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
              <div className="h-10 w-10 animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
              <div className="h-10 w-10 animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
              <div className="h-10 w-10 animate-pulse rounded-full border-2 border-ink/10 bg-paper-light" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Skeleton component for individual animal cards.
 * Matches the structure and dimensions of the Card component.
 *
 * @returns {React.ReactElement} The card skeleton element
 */
function CardSkeleton(): React.ReactElement {
  return (
    <article className="flex flex-col rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker-sm">
      {/* Image skeleton */}
      <div className="aspect-square animate-pulse border-b-2 border-ink bg-ink/10" />

      {/* Content skeleton */}
      <div className="flex flex-col items-center gap-2 p-4">
        <div className="h-6 w-3/4 animate-pulse bg-ink/15" />
        <div className="h-4 w-1/2 animate-pulse bg-ink/10" />
      </div>
    </article>
  );
}
