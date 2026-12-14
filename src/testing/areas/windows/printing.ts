import type { Printer } from "#src/protocol/areas/web/windows/printing.js";
import { PrintingMessageType } from "#src/protocol/areas/web/windows/printing.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";
import { PrintJobStatus } from "#src/web-apis/printing/enums.js";

/** The fake IDE for chrome.printing: nothing is ever sent to a printer. */
export function printingFake({ host }: FakeAreaContext) {
  let printers: Printer[] = [];
  const printJobs: {
    printerId: string;
    contentType: string;
    document: string;
    copies: number;
  }[] = [];
  host.onMessage(PrintingMessageType.LIST_PRINTERS, () => printers);
  host.onMessage(PrintingMessageType.SUBMIT_PRINT_JOB, ({ data }) => {
    printJobs.push(data);
    return {
      status: PrintJobStatus.OK,
      jobId: String(printJobs.length),
      failure: null
    };
  });

  return {
    /** Every job the plugin submitted; `document` is base64. */
    printJobs,
    /** The printers the machine has. */
    setPrinters(...next: Printer[]) {
      printers = next;
    }
  };
}
