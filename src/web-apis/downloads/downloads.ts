import { randomUUID } from "node:crypto";
import { access, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/data/downloads.js";

import { DownloadState, InterruptReason } from "./enums.ts";
import { suggestedFilename } from "./filename-rules.ts";
import { downloadsFolder, resolveFilename } from "./naming.ts";
import { queryDownloads } from "./search.ts";
import { changed, created, erased, records, requireRecord, updateItem } from "./store.ts";
import type { DownloadRecord } from "./store.ts";
import { discardPartial, interrupt, startTransfer, stopTransfer } from "./transfer.ts";
import { downloadOptionsSchema } from "./types.ts";
import type { DownloadOptions, DownloadQuery } from "./types.ts";

const PARTIAL_ID_LENGTH = 8;
let nextDownloadId = 1;

function parseOptions(options: DownloadOptions) {
  const parsed = downloadOptionsSchema.safeParse(options);
  if (!parsed.success) {
    throw new TypeError(`download: invalid options\n${z.prettifyError(parsed.error)}`);
  }

  // The schema transforms nothing, so what passed it is what was given
  return options;
}

function isOnDisk(file: string) {
  return access(file).then(
    () => true,
    () => false
  );
}

/** Where a download is meant to go before the server answers; the save dialog picks it when `saveAs`. */
async function chooseDestination({ url, filename, saveAs: isSaveAs = false }: DownloadOptions) {
  const suggested =
    filename === undefined
      ? path.join(
          downloadsFolder(),
          suggestedFilename({
            url,
            disposition: null
          })
        )
      : resolveFilename(filename);
  if (!isSaveAs) {
    return suggested;
  }

  const picked = await ideLink().sendMessage(DownloadsMessageType.CHOOSE_DOWNLOAD_PATH, { path: suggested });
  if (picked === null) {
    throw new Error("Download canceled");
  }

  return picked;
}

/**
 * Starts a download with the IDE's HTTP client (its proxy and certificates), shown in its progress.
 *
 * @example
 *   const id = await downloads.download({ url: "https://example.com/a.zip", filename: "tools/a.zip" });
 *
 * @returns The id of the download. Failures after the start show up in `onChanged` and `search`.
 */
async function download(options: DownloadOptions) {
  const parsed = parseOptions(options);
  const target = await chooseDestination(parsed);
  await mkdir(path.dirname(target), { recursive: true });
  const id = nextDownloadId++;
  const record: DownloadRecord = {
    options: parsed,
    partial: `${target}.${randomUUID().slice(0, PARTIAL_ID_LENGTH)}.crdownload`,
    isNamedByServer: parsed.filename === undefined && parsed.saveAs !== true,
    transferId: null,
    closed: Promise.resolve(),
    validator: null,
    item: {
      id,
      url: parsed.url,
      finalUrl: parsed.url,
      filename: target,
      mime: "",
      startTime: new Date().toISOString(),
      state: DownloadState.IN_PROGRESS,
      paused: false,
      canResume: false,
      bytesReceived: 0,
      totalBytes: -1,
      fileSize: -1,
      exists: true
    }
  };
  records.set(id, record);
  created.dispatch(record.item);
  await startTransfer({
    record,
    offset: 0
  });
  return id;
}

/** Marks the finished files that are gone from the disk. */
async function refreshExistence() {
  const finished = [...records.values()].filter(({ item }) => item.state === DownloadState.COMPLETE);
  await Promise.all(
    finished.map(async record => {
      const exists = await isOnDisk(record.item.filename);
      updateItem({
        record,
        change: {
          exists
        }
      });
    })
  );
}

/**
 * The downloads of this run of the plugin that match a query.
 *
 * @example
 *   const running = await downloads.search({ state: DownloadState.IN_PROGRESS, orderBy: ["-startTime"] });
 */
async function search(query: DownloadQuery = {}) {
  await refreshExistence();
  return queryDownloads({
    items: [...records.values()].map(({ item }) => item),
    query
  });
}

/**
 * Stops the transfer and keeps what arrived.
 *
 * @example
 *   await downloads.pause(id);
 */
async function pause(downloadId: number) {
  const record = requireRecord(downloadId);
  if (record.item.state !== DownloadState.IN_PROGRESS) {
    throw new Error(`download ${downloadId} is not in progress, so it cannot be paused`);
  }

  if (record.item.paused) {
    return;
  }

  stopTransfer(record);
  updateItem({
    record,
    change: {
      paused: true
    }
  });
}

/**
 * Continues a paused or interrupted download; a server without ranges sends the file from its start.
 *
 * @example
 *   await downloads.resume(id);
 */
async function resume(downloadId: number) {
  const record = requireRecord(downloadId);
  const { state, paused, canResume } = record.item;
  const isPaused = state === DownloadState.IN_PROGRESS && paused;
  const isRetriable = state === DownloadState.INTERRUPTED && canResume;
  if (!isPaused && !isRetriable) {
    throw new Error(`download ${downloadId} cannot be resumed: it is neither paused nor resumable`);
  }

  record.transferId = null;
  updateItem({
    record,
    change: {
      state: DownloadState.IN_PROGRESS,
      paused: false,
      error: undefined,
      endTime: undefined
    }
  });
  await record.closed;
  // Paused or cancelled again while the old file closed
  const isIdle = record.transferId === null && !record.item.paused;
  const isStillWanted = isIdle && record.item.state === DownloadState.IN_PROGRESS;
  if (!isStillWanted) {
    return;
  }

  const kept = record.item.canResume
    ? await stat(record.partial).then(
        ({ size }) => size,
        () => 0
      )
    : 0;
  await startTransfer({
    record,
    offset: kept
  });
}

/**
 * Cancels a download and deletes what arrived; a finished one is left alone.
 *
 * @example
 *   await downloads.cancel(id);
 */
async function cancel(downloadId: number) {
  const record = requireRecord(downloadId);
  const { state, error } = record.item;
  const isOver = state === DownloadState.COMPLETE || error === InterruptReason.USER_CANCELED;
  if (isOver) {
    return;
  }

  stopTransfer(record);
  interrupt({
    record,
    error: InterruptReason.USER_CANCELED
  });
  discardPartial(record);
}

/**
 * Removes downloads from the list, not their finished files; running ones are cancelled.
 *
 * @example
 *   const ids = await downloads.erase({ state: DownloadState.COMPLETE });
 *
 * @returns The ids that were erased.
 */
async function erase(query: DownloadQuery) {
  const found = await search(query);
  return Promise.all(
    found.map(async ({ id }) => {
      await cancel(id);
      discardPartial(requireRecord(id));
      records.delete(id);
      erased.dispatch(id);
      return id;
    })
  );
}

function requireFile(downloadId: number) {
  const record = requireRecord(downloadId);
  if (record.item.state !== DownloadState.COMPLETE) {
    throw new Error(`download ${downloadId} is not complete, so it has no file yet`);
  }

  return record;
}

/**
 * Deletes the file of a finished download.
 *
 * @example
 *   await downloads.removeFile(id);
 */
async function removeFile(downloadId: number) {
  const record = requireFile(downloadId);
  await rm(record.item.filename);
  updateItem({
    record,
    change: {
      exists: false
    }
  });
}

/**
 * Opens the finished file with the system's application for it.
 *
 * @example
 *   await downloads.open(id);
 */
async function open(downloadId: number) {
  const { filename } = requireFile(downloadId).item;
  await ideLink().sendMessage(DownloadsMessageType.OPEN_DOWNLOAD, { path: filename });
}

/**
 * Reveals the file in the system's file manager (the IDE's `RevealFileAction`).
 *
 * @example
 *   await downloads.show(id);
 */
async function show(downloadId: number) {
  const { filename } = requireRecord(downloadId).item;
  await ideLink().sendMessage(DownloadsMessageType.SHOW_DOWNLOAD, { path: filename });
}

/**
 * Opens the Downloads folder in the system's file manager.
 *
 * @example
 *   await downloads.showDefaultFolder();
 */
async function showDefaultFolder() {
  const folder = downloadsFolder();
  await mkdir(folder, { recursive: true });
  await ideLink().sendMessage(DownloadsMessageType.SHOW_DOWNLOAD, { path: folder });
}

/**
 * `chrome.downloads` over the IDE: transfers go through its HTTP client, and the list lasts while the plugin runs.
 *
 * @example
 *   downloads.onChanged.addListener(({ state }) => console.error(state?.current));
 *   await downloads.download({ url: "https://example.com/a.zip", saveAs: true });
 */
export const downloads = {
  download,
  search,
  pause,
  resume,
  cancel,
  erase,
  removeFile,
  open,
  show,
  showDefaultFolder,
  onCreated: created.event,
  onChanged: changed.event,
  onErased: erased.event
} as const;
