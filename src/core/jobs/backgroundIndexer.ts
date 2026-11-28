import { processQueue } from './pipeline';

export interface IndexSummary {
  succeeded: string[];
  failed: { id: string; error: string }[];
}

let chain: Promise<void> = Promise.resolve();

/**
 * Starts indexing without keeping the caller mounted. Runs are serialized so
 * multiple imports never process the same database concurrently, and the
 * global status banner reports progress from the jobs table.
 */
export function enqueueIndexing(
  ids: string[],
  options: { allowCloudOcr?: boolean } = {}
): Promise<IndexSummary> {
  const run = chain.then(() => processQueue(ids, options));
  chain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
