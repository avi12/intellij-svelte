package com.avi12.intellijsvelte.web.runtime

/** The hosts of the IDE's comma-separated proxy exceptions. */
internal fun bypassList(exceptions: String): List<String> =
  exceptions.split(',', ';').map(String::trim).filter(String::isNotEmpty)
