package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.printing: mirrors `src/protocol/areas/web/printing.ts`. */
internal object PrintingMessage {
  const val LIST_PRINTERS = "listPrinters"
  const val SUBMIT_PRINT_JOB = "submitPrintJob"
}

/** The member names of those messages that `Field` does not already have. */
internal object PrintingField {
  const val PRINTER_ID = "printerId"
  const val CONTENT_TYPE = "contentType"
  const val DOCUMENT = "document"
  const val COPIES = "copies"
  const val COLOR = "color"
  const val DUPLEX = "duplex"
  const val ORIENTATION = "orientation"
  const val WIDTH_MICRONS = "widthMicrons"
  const val HEIGHT_MICRONS = "heightMicrons"
  const val IS_COLLATED = "isCollated"
  const val DESCRIPTION = "description"
  const val URI = "uri"
  const val SOURCE = "source"
  const val IS_DEFAULT = "isDefault"
  const val RECENTLY_USED_RANK = "recentlyUsedRank"
  const val JOB_ID = "jobId"
}

/** The values of `chrome.printing`'s `status` and `source`. */
internal object PrintingValue {
  const val OK = "OK"
  const val USER_REJECTED = "USER_REJECTED"
  const val USER_SOURCE = "USER"
}
