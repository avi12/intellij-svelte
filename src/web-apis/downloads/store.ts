import { createChromeEvent } from "#src/web-apis/events.js";

import { DELTA_KEYS } from "./types.ts";
import type { DownloadDelta, DownloadItem, DownloadOptions } from "./types.ts";

/** One download the plugin started: what plugins see, and what the transfer needs. */
export interface DownloadRecord {
  item: DownloadItem;
  readonly options: DownloadOptions;
  /** The file the bytes go to until the download completes. */
  readonly partial: string;
  /** Whether the server or the URL still gets to name the file. */
  readonly isNamedByServer: boolean;
  /** The transfer that now feeds the download, if any. */
  transferId: number | null;
  /** Settles once the host closed the file of the latest transfer. */
  closed: Promise<void>;
  /** The server's `ETag` or `Last-Modified`, so a resume does not splice two versions of a file. */
  validator: string | null;
}

export const records = new Map<number, DownloadRecord>();
export const created = createChromeEvent<[downloadItem: DownloadItem]>();
export const changed = createChromeEvent<[downloadDelta: DownloadDelta]>();
export const erased = createChromeEvent<[downloadId: number]>();

/** The record of an id; an id nothing has throws, as Chrome rejects it. */
export function requireRecord(downloadId: number) {
  const record = records.get(downloadId);
  if (!record) {
    throw new Error(`Invalid download id ${downloadId}: it was never started, or it was erased`);
  }

  return record;
}

/** What may change on an item; `error` and `endTime` are removed by giving them as `undefined`. */
export type DownloadChange = Partial<Omit<DownloadItem, "id" | "error" | "endTime">> & {
  error?: DownloadItem["error"] | undefined;
  endTime?: string | undefined;
};

/** Changes an item and tells `onChanged` what differs. */
export function updateItem({ record, change }: { record: DownloadRecord; change: DownloadChange }) {
  const previous = record.item;
  const { error, endTime, ...next } = {
    ...previous,
    ...change
  };
  record.item = {
    ...next,
    ...(error !== undefined && {
      error
    }),
    ...(endTime !== undefined && {
      endTime
    })
  };
  const differing = DELTA_KEYS.filter(key => previous[key] !== record.item[key]);
  const isSilent = differing.length === 0 || !records.has(previous.id);
  if (isSilent) {
    return;
  }

  const delta = Object.fromEntries(
    differing.map(key => [
      key,
      {
        ...(previous[key] !== undefined && {
          previous: previous[key]
        }),
        ...(record.item[key] !== undefined && {
          current: record.item[key]
        })
      }
    ])
  );
  changed.dispatch({
    ...delta,
    id: previous.id
  });
}
