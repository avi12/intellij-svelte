// chrome.printing, on the printers the IDE's Java sees.

import { ideLink } from "#src/ide/connection.js";
import { PrintingMessageType } from "#src/protocol/areas/web/windows/printing.js";

import type { PrintColorType, PrintDuplexType, PrintOrientationType } from "./enums.ts";

/** The part of a Cloud Job Ticket this host honours. */
export interface PrintTicket {
  readonly version?: "1.0";
  readonly print: {
    readonly copies?: { readonly copies: number };
    readonly color?: { readonly type: PrintColorType };
    readonly duplex?: { readonly type: PrintDuplexType };
    readonly page_orientation?: { readonly type: PrintOrientationType };
    readonly media_size?: {
      readonly width_microns: number;
      readonly height_microns: number;
    };
    readonly collate?: { readonly collate: boolean };
  };
}

/** What `chrome.printing.submitJob` takes. */
export interface SubmitJobRequest {
  readonly job: {
    readonly printerId: string;
    readonly title: string;
    readonly ticket?: PrintTicket;
    /** `application/pdf`, `image/png`, `image/jpeg` or `text/plain`, if the printer's driver takes it. */
    readonly contentType: string;
    readonly document: Blob;
  };
}

/**
 * `chrome.printing`. A job is printed only after the user agrees in a dialog. A page prints itself with `window.print()`.
 *
 * @example
 *   const [printer] = await printing.getPrinters();
 *   await printing.submitJob({
 *     job: { printerId: printer.id, title: "Chart", contentType: "image/png", document: chart }
 *   });
 */
export const printing = {
  /**
   * The printers of the machine the IDE runs on.
   *
   * @example
   *   const printers = await printing.getPrinters();
   */
  getPrinters() {
    return ideLink().sendMessage(PrintingMessageType.LIST_PRINTERS);
  },
  /**
   * Asks the user, then sends the document to the printer; rejects when the printer cannot take it.
   *
   * @example
   *   const { status } = await printing.submitJob({ job });
   */
  async submitJob({ job: { printerId, title, ticket, contentType, document } }: SubmitJobRequest) {
    const { copies, color, duplex, page_orientation: orientation, media_size: size, collate } = ticket?.print ?? {};
    const bytes = Buffer.from(await document.arrayBuffer());
    const { status, jobId, failure } = await ideLink().sendMessage(PrintingMessageType.SUBMIT_PRINT_JOB, {
      printerId,
      title,
      contentType,
      document: bytes.toString("base64"),
      copies: copies?.copies ?? 1,
      color: color?.type ?? null,
      duplex: duplex?.type ?? null,
      orientation: orientation?.type ?? null,
      widthMicrons: size?.width_microns ?? null,
      heightMicrons: size?.height_microns ?? null,
      isCollated: collate?.collate ?? null
    });
    if (failure !== null) {
      throw new Error(failure);
    }

    return {
      status,
      jobId: jobId ?? undefined
    };
  }
};
