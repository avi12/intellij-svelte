package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.dev.HOTSWAP_PROPERTY
import com.intellij.openapi.diagnostic.logger
import java.io.IOException
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption
import java.nio.file.StandardOpenOption

/**
 * In a development run, what the app writes (its `console` output, a component that does not compile) also goes to the
 * file `intellij-svelte dev` prints from: the IDE's log holds it where nobody looks while editing.
 */
internal object DevConsole {
  /** In the exchange folder; `tooling/crates/host-hot/src/session/console.rs` reads it. */
  private const val FILE = "app.log"
  private val log = logger<DevConsole>()

  private val exchange by lazy { DevProperties.valueOf(HOTSWAP_PROPERTY)?.let { Path.of(it) } }

  fun say(line: String) = appendTo(FILE, line)

  /** Writes a file of the exchange folder whole, so nobody reads half of it; outside a development run nothing. */
  fun replace(
    name: String,
    text: String
  ) {
    val target = exchange?.resolve(name) ?: return
    val pending = target.resolveSibling("$name.tmp")
    try {
      Files.writeString(pending, text)
      Files.move(pending, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)
    } catch (unwritten: IOException) {
      log.debug(unwritten)
    }
  }

  /** Appends one line to a file of the exchange folder, outside a development run nothing. */
  fun appendTo(
    name: String,
    line: String
  ) {
    val target = exchange?.resolve(name) ?: return
    try {
      Files.writeString(target, "$line\n", StandardOpenOption.CREATE, StandardOpenOption.APPEND)
    } catch (unwritten: IOException) {
      log.debug(unwritten)
    }
  }
}
