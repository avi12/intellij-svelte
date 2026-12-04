package com.avi12.intellijsvelte.web.runtime

import java.net.URI
import java.nio.file.Path

private const val FILE_SCHEME = "file:"

/** The file an address of the app names: a path, or the `file:` URL `runtime.getURL` answers. */
internal fun pathOfAddress(address: String): Path =
  if (address.startsWith(FILE_SCHEME)) {
    Path.of(URI(address))
  } else {
    Path.of(address)
  }
