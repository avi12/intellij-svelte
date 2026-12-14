import { appendFile, writeFile } from "node:fs/promises";

import { TransferPhase } from "#src/protocol/areas/web/data/downloads.js";
import type { StartTransfer, TransferFailure } from "#src/protocol/areas/web/data/downloads.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/data/downloads.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

const HTTP_OK = 200;
const PARTIAL_CONTENT = 206;

/** What the fake IDE answers, and the moves a test can make, for chrome.downloads. */
export function downloadsFake({ host, settle }: FakeAreaContext) {
  const transfers: StartTransfer[] = [];
  const opened: string[] = [];
  const shown: string[] = [];
  let pickedPath: string | null = null;
  host.onMessage(DownloadsMessageType.START_TRANSFER, ({ data }) => {
    transfers.push(data);
  });
  host.onMessage(DownloadsMessageType.STOP_TRANSFER, ({ data: { transferId } }) => {
    // Sent after the answer, as the host does once its file is closed
    setImmediate(() => {
      void host.sendMessage(DownloadsMessageType.TRANSFER_EVENT, {
        transferId,
        phase: TransferPhase.STOPPED
      });
    });
  });
  host.onMessage(DownloadsMessageType.CHOOSE_DOWNLOAD_PATH, () => pickedPath);
  host.onMessage(DownloadsMessageType.OPEN_DOWNLOAD, ({ data }) => {
    opened.push(data.path);
  });
  host.onMessage(DownloadsMessageType.SHOW_DOWNLOAD, ({ data }) => {
    shown.push(data.path);
  });

  function latest() {
    const transfer = transfers.at(-1);
    if (!transfer) {
      throw new Error("the fake IDE has no transfer: call downloads.download first");
    }

    return transfer;
  }

  return {
    /** The IDE's side of downloads: what was asked of it, and the moves that play the server. */
    downloads: {
      transfers,
      opened,
      shown,
      /** What the save dialog picks; `null` is a cancel. */
      pickSavePath(savePath: string | null) {
        pickedPath = savePath;
      },
      /** Plays the server answering the latest transfer with `content`, and ending unless `isPartial`. */
      async respond({
        content,
        contentDisposition = null,
        totalBytes = Buffer.byteLength(content),
        isPartial = false
      }: {
        content: string;
        contentDisposition?: string | null;
        totalBytes?: number;
        isPartial?: boolean;
      }) {
        const { transferId, url, path, offset } = latest();
        await host.sendMessage(DownloadsMessageType.TRANSFER_EVENT, {
          transferId,
          phase: TransferPhase.RESPONSE,
          status: offset > 0 ? PARTIAL_CONTENT : HTTP_OK,
          finalUrl: url,
          mime: "text/plain",
          contentDisposition,
          contentLength: totalBytes - offset,
          acceptsRanges: true,
          validator: '"fake"'
        });
        await (offset > 0 ? appendFile(path, content) : writeFile(path, content));
        await host.sendMessage(DownloadsMessageType.TRANSFER_EVENT, {
          transferId,
          phase: isPartial ? TransferPhase.PROGRESS : TransferPhase.DONE,
          bytesReceived: offset + Buffer.byteLength(content)
        });
        await settle();
      },
      /** Plays the latest transfer failing. */
      async fail({ failure, status = 0 }: { failure: TransferFailure; status?: number }) {
        const { transferId } = latest();
        await host.sendMessage(DownloadsMessageType.TRANSFER_EVENT, {
          transferId,
          phase: TransferPhase.FAILED,
          failure,
          status
        });
        await settle();
      }
    }
  };
}
