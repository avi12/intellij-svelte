import { rm, stat } from "node:fs/promises";
import path from "node:path";

import { ideLink } from "#src/ide/connection.js";
import { TransferFailure, TransferPhase } from "#src/protocol/areas/web/data/downloads.js";
import type { TransferEvent } from "#src/protocol/areas/web/data/downloads.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/data/downloads.js";

import { DownloadHttpMethod, DownloadState, FilenameConflictAction, InterruptReason } from "./enums.ts";
import { suggestedFilename } from "./filename-rules.ts";
import { placeFile } from "./naming.ts";
import { records, updateItem } from "./store.ts";
import type { DownloadRecord } from "./store.ts";

const PARTIAL_CONTENT = 206;
const HTTP_REASONS: Readonly<Record<number, InterruptReason>> = {
  401: InterruptReason.SERVER_UNAUTHORIZED,
  403: InterruptReason.SERVER_FORBIDDEN,
  404: InterruptReason.SERVER_BAD_CONTENT,
  407: InterruptReason.SERVER_UNAUTHORIZED,
  416: InterruptReason.SERVER_NO_RANGE
};
const FAILURE_REASONS = {
  [TransferFailure.HTTP]: InterruptReason.SERVER_FAILED,
  [TransferFailure.TIMEOUT]: InterruptReason.NETWORK_TIMEOUT,
  [TransferFailure.NETWORK]: InterruptReason.NETWORK_FAILED,
  [TransferFailure.FILE]: InterruptReason.FILE_FAILED,
  [TransferFailure.ACCESS_DENIED]: InterruptReason.FILE_ACCESS_DENIED
} as const satisfies Record<TransferFailure, InterruptReason>;

interface Transfer {
  readonly record: DownloadRecord;
  readonly offset: number;
  close(): void;
}

const transfers = new Map<number, Transfer>();
let nextTransferId = 0;

/** Marks a download as ended without its file. */
export function interrupt({ record, error }: { record: DownloadRecord; error: InterruptReason }) {
  record.transferId = null;
  updateItem({
    record,
    change: {
      state: DownloadState.INTERRUPTED,
      paused: false,
      error,
      endTime: new Date().toISOString(),
      ...(error === InterruptReason.USER_CANCELED && {
        canResume: false
      })
    }
  });
}

/** Deletes the partial file once the host has closed it. */
export function discardPartial(record: DownloadRecord) {
  void record.closed.then(() => rm(record.partial, { force: true })).catch((error: unknown) => console.error(error));
}

/** Asks the host to stop the transfer that feeds a download, if one does. */
export function stopTransfer({ transferId }: DownloadRecord) {
  if (transferId === null) {
    return;
  }

  ideLink().notify(DownloadsMessageType.STOP_TRANSFER, { transferId });
}

/** Starts the request of a download at byte `offset`. */
export async function startTransfer({ record, offset }: { record: DownloadRecord; offset: number }) {
  const transferId = nextTransferId++;
  const { promise, resolve } = Promise.withResolvers<void>();
  transfers.set(transferId, {
    record,
    offset,
    close: resolve
  });
  record.transferId = transferId;
  record.closed = promise;
  const { url, method = DownloadHttpMethod.GET, headers = [], body } = record.options;
  const { connectTimeout, readTimeout, redirectLimit, useProxy, forceHttps } = record.options;
  const isValidated = offset > 0 && record.validator !== null;
  const resumeHeaders = isValidated
    ? [
        {
          name: "If-Range",
          value: record.validator ?? ""
        }
      ]
    : [];
  try {
    await ideLink().sendMessage(DownloadsMessageType.START_TRANSFER, {
      transferId,
      title: `Downloading ${path.basename(record.item.filename)}`,
      url,
      path: record.partial,
      method,
      headers: [...headers, ...resumeHeaders],
      body: body ?? null,
      offset,
      ...(connectTimeout !== undefined && {
        connectTimeout
      }),
      ...(readTimeout !== undefined && {
        readTimeout
      }),
      ...(redirectLimit !== undefined && {
        redirectLimit
      }),
      ...(useProxy !== undefined && {
        useProxy
      }),
      ...(forceHttps !== undefined && {
        forceHttps
      })
    });
  } catch (error) {
    transfers.delete(transferId);
    resolve();
    interrupt({
      record,
      error: InterruptReason.FILE_FAILED
    });
    throw error;
  }
}

function receiveResponse({
  record,
  offset,
  response
}: {
  record: DownloadRecord;
  offset: number;
  response: Extract<TransferEvent, { phase: typeof TransferPhase.RESPONSE }>;
}) {
  const { status, finalUrl, mime, contentDisposition, contentLength, acceptsRanges, validator } = response;
  const isContinued = status === PARTIAL_CONTENT;
  const kept = isContinued ? offset : 0;
  record.validator = validator;
  const serverName = path.join(
    path.dirname(record.item.filename),
    suggestedFilename({
      url: finalUrl,
      disposition: contentDisposition
    })
  );
  updateItem({
    record,
    change: {
      finalUrl,
      filename: record.isNamedByServer ? serverName : record.item.filename,
      mime: mime ?? "",
      bytesReceived: kept,
      totalBytes: contentLength < 0 ? -1 : kept + contentLength,
      canResume: (acceptsRanges || isContinued) && record.options.method !== DownloadHttpMethod.POST
    }
  });
}

/** Where a finished download goes; `null` when the user closed the prompt for a taken name. */
async function chooseTarget({ item: { filename }, options }: DownloadRecord) {
  const { saveAs = false, conflictAction = FilenameConflictAction.UNIQUIFY } = options;
  // The save dialog already asked about replacing the file it picked
  if (saveAs) {
    return {
      target: filename,
      isUniquified: false
    };
  }

  const isPrompting = conflictAction === FilenameConflictAction.PROMPT;
  const isTaken =
    isPrompting &&
    (await stat(filename).then(
      () => true,
      () => false
    ));
  if (!isTaken) {
    return {
      target: filename,
      isUniquified: conflictAction !== FilenameConflictAction.OVERWRITE
    };
  }

  const picked = await ideLink().sendMessage(DownloadsMessageType.CHOOSE_DOWNLOAD_PATH, { path: filename });
  return picked === null
    ? null
    : {
        target: picked,
        isUniquified: false
      };
}

async function complete({ record, bytesReceived }: { record: DownloadRecord; bytesReceived: number }) {
  record.transferId = null;
  updateItem({
    record,
    change: {
      bytesReceived
    }
  });
  const isTruncated = bytesReceived < record.item.totalBytes;
  if (isTruncated) {
    interrupt({
      record,
      error: InterruptReason.NETWORK_FAILED
    });
    return;
  }

  try {
    const choice = await chooseTarget(record);
    const isCanceled = choice === null || record.item.state !== DownloadState.IN_PROGRESS;
    if (isCanceled) {
      interrupt({
        record,
        error: InterruptReason.USER_CANCELED
      });
      discardPartial(record);
      return;
    }

    const filename = await placeFile({
      partial: record.partial,
      ...choice
    });
    updateItem({
      record,
      change: {
        filename,
        state: DownloadState.COMPLETE,
        paused: false,
        canResume: false,
        totalBytes: bytesReceived,
        fileSize: bytesReceived,
        endTime: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error(error);
    interrupt({
      record,
      error: InterruptReason.FILE_FAILED
    });
  }
}

/** Hands what the host reported to the download it is about. */
export function routeTransferEvent(event: TransferEvent) {
  const transfer = transfers.get(event.transferId);
  if (!transfer) {
    return;
  }

  const { record, offset } = transfer;
  const isLast = event.phase !== TransferPhase.RESPONSE && event.phase !== TransferPhase.PROGRESS;
  if (isLast) {
    transfers.delete(event.transferId);
    transfer.close();
  }

  // A transfer that was replaced, cancelled or erased has nothing left to say
  const isOwn = record.transferId === event.transferId && records.has(record.item.id);
  const isCurrent = isOwn && record.item.state === DownloadState.IN_PROGRESS;
  if (!isCurrent) {
    return;
  }

  switch (event.phase) {
    case TransferPhase.RESPONSE:
      receiveResponse({
        record,
        offset,
        response: event
      });
      return;
    case TransferPhase.PROGRESS:
      updateItem({
        record,
        change: {
          bytesReceived: event.bytesReceived
        }
      });
      return;
    case TransferPhase.DONE:
      void complete({
        record,
        bytesReceived: event.bytesReceived
      });
      return;
    case TransferPhase.FAILED: {
      const byStatus = event.failure === TransferFailure.HTTP ? HTTP_REASONS[event.status] : undefined;
      interrupt({
        record,
        error: byStatus ?? FAILURE_REASONS[event.failure]
      });
      return;
    }

    case TransferPhase.CANCELED:
      interrupt({
        record,
        error: InterruptReason.USER_CANCELED
      });
      discardPartial(record);
      return;
    case TransferPhase.STOPPED:
  }
}

/** Forgets every download when the plugin stops, asking the host to stop the ones that run. */
export function resetDownloads() {
  for (const record of records.values()) {
    stopTransfer(record);
  }

  transfers.clear();
  records.clear();
}
