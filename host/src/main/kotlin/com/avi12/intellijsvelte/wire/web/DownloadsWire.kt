package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.downloads: mirrors `src/protocol/areas/web/downloads.ts`. */
internal object DownloadsMessage {
  const val START_TRANSFER = "startTransfer"
  const val STOP_TRANSFER = "stopTransfer"
  const val TRANSFER_EVENT = "transferEvent"
  const val CHOOSE_DOWNLOAD_PATH = "chooseDownloadPath"
  const val OPEN_DOWNLOAD = "openDownload"
  const val SHOW_DOWNLOAD = "showDownload"
}

/** The member names of those messages that `Field` does not already have. */
internal object DownloadsField {
  const val TRANSFER_ID = "transferId"
  const val HEADERS = "headers"
  const val BODY = "body"
  const val CONNECT_TIMEOUT = "connectTimeout"
  const val READ_TIMEOUT = "readTimeout"
  const val REDIRECT_LIMIT = "redirectLimit"
  const val USE_PROXY = "useProxy"
  const val FORCE_HTTPS = "forceHttps"
  const val PHASE = "phase"
  const val BYTES_RECEIVED = "bytesReceived"
  const val FINAL_URL = "finalUrl"
  const val MIME = "mime"
  const val CONTENT_DISPOSITION = "contentDisposition"
  const val CONTENT_LENGTH = "contentLength"
  const val ACCEPTS_RANGES = "acceptsRanges"
  const val VALIDATOR = "validator"
}
