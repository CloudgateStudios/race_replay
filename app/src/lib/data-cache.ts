import { unstable_cache } from "next/cache";

/** Raised inside a cached query to return a value without storing it. */
class NotCached<T> extends Error {
  constructor(readonly value: T) {
    super("Result not cached");
  }
}

/**
 * Caches a database query until the next deploy. Race data only changes when a
 * race is ingested or a migration runs; a deploy follows the first and is what
 * runs the second. The week is a backstop for when nobody deploys.
 *
 * `shouldCache` can turn down results that may be about to change. Results go
 * through JSON, so a Date comes back as a string.
 */
export function cacheQuery<Args extends unknown[], T>(
  name: string,
  query: (...args: Args) => Promise<T>,
  shouldCache: (result: T) => boolean = () => true
): (...args: Args) => Promise<T> {
  const cached = unstable_cache(
    async (...args: Args) => {
      const result = await query(...args);
      if (!shouldCache(result)) throw new NotCached(result);
      return result;
    },
    // Vercel keeps cached data across deploys, so key it by build.
    [name, process.env.BUILD_KEY ?? ""],
    { revalidate: 604800 }
  );
  return async (...args) => {
    try {
      return await cached(...args);
    } catch (err) {
      if (err instanceof NotCached) return err.value as T;
      throw err;
    }
  };
}
