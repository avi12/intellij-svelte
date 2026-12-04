import { EXACT_KEYS } from "./types.ts";
import type { DownloadItem, DownloadQuery } from "./types.ts";

const DEFAULT_LIMIT = 1000;
const EXCLUDED = "-";

function isTermMatch({ item, term }: { item: DownloadItem; term: string }) {
  const isExclusion = term.startsWith(EXCLUDED);
  const wanted = (isExclusion ? term.slice(EXCLUDED.length) : term).toLowerCase();
  const isFound = [item.url, item.finalUrl, item.filename].some(text => text.toLowerCase().includes(wanted));
  return isFound !== isExclusion;
}

function isBetween({
  time,
  after,
  before
}: {
  time: string | undefined;
  after: string | undefined;
  before: string | undefined;
}) {
  const timestamp = time === undefined ? Number.NaN : Date.parse(time);
  const isLateEnough = after === undefined || timestamp > Date.parse(after);
  const isEarlyEnough = before === undefined || timestamp < Date.parse(before);
  return isLateEnough && isEarlyEnough;
}

function isMatch({ item, query }: { item: DownloadItem; query: DownloadQuery }) {
  const isExact = EXACT_KEYS.every(key => query[key] === undefined || query[key] === item[key]);
  const isLargeEnough = query.totalBytesGreater === undefined || item.totalBytes > query.totalBytesGreater;
  const isSmallEnough = query.totalBytesLess === undefined || item.totalBytes < query.totalBytesLess;
  const isStartedInTime = isBetween({
    time: item.startTime,
    after: query.startedAfter,
    before: query.startedBefore
  });
  const isEndedInTime = isBetween({
    time: item.endTime,
    after: query.endedAfter,
    before: query.endedBefore
  });
  const hasTerms = (query.query ?? []).every(term =>
    isTermMatch({
      item,
      term
    })
  );
  const hasPatterns = [
    [query.urlRegex, item.url],
    [query.finalUrlRegex, item.finalUrl],
    [query.filenameRegex, item.filename]
  ].every(([pattern, text = ""]) => pattern === undefined || new RegExp(pattern, "u").test(text));
  const isSized = isLargeEnough && isSmallEnough;
  const isTimed = isStartedInTime && isEndedInTime;
  return isExact && isSized && isTimed && hasTerms && hasPatterns;
}

function compareBy(orderBy: NonNullable<DownloadQuery["orderBy"]>) {
  return (left: DownloadItem, right: DownloadItem) => {
    const leftValues = new Map<string, unknown>(Object.entries(left));
    const rightValues = new Map<string, unknown>(Object.entries(right));
    for (const order of orderBy) {
      const isDescending = order.startsWith(EXCLUDED);
      const name = isDescending ? order.slice(EXCLUDED.length) : order;
      const first = String(leftValues.get(name) ?? "");
      const difference = first.localeCompare(String(rightValues.get(name) ?? ""), "en", { numeric: true });
      if (difference !== 0) {
        return isDescending ? -difference : difference;
      }
    }

    return 0;
  };
}

/** The items a `chrome.downloads.DownloadQuery` asks for, in its order. */
export function queryDownloads({ items, query }: { items: readonly DownloadItem[]; query: DownloadQuery }) {
  const found = items
    .filter(item =>
      isMatch({
        item,
        query
      })
    )
    .toSorted(compareBy(query.orderBy ?? []));
  const limit = query.limit ?? DEFAULT_LIMIT;
  return limit === 0 ? found : found.slice(0, limit);
}
