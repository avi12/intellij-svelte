package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.exchange.pollEvery
import com.intellij.openapi.Disposable
import com.intellij.openapi.extensions.PluginId
import java.nio.file.Files
import java.nio.file.Path
import kotlin.io.path.isDirectory
import kotlin.io.path.listDirectoryEntries
import kotlin.io.path.readLines

/** The folder of the test IDE (TEST_IDE_PROPERTY of `src/pipeline/host/host-contract.ts`), a property of the IDE. */
private const val TEST_IDE_PROPERTY = "intellij.svelte.testIde"
private const val EXCHANGE_PROPERTY = "intellij.svelte.hotswap"
private const val POLL_MILLISECONDS = 500L
private const val ANSWER_FILE = "loaded.txt"

/**
 * Loads a plugin into the running IDE. The platform allows that only through internal API, so the class that does is
 * compiled into development runs alone (`dev/internal`).
 */
internal interface PluginLoading {
  /** Loads the plugin of [folder] unless it is loaded, opens [project] when named, and answers what went wrong. */
  fun load(
    folder: Path,
    project: Path?,
    answer: (failure: String?) -> Unit
  )

  /** As [load], at once: on the UI thread, outside a write action. */
  fun loadNow(folder: Path): String?

  /**
   * Lets this plugin's classes see those of each of [ids] that is loaded, as a dependency its descriptor declared
   * would, without the IDE reloading the plugin.
   */
  fun link(ids: List<PluginId>)

  /** The class loader of a plugin the IDE has enabled. */
  fun loaderOf(id: PluginId): ClassLoader?
}

internal val pluginLoading: PluginLoading by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalPluginLoading")
    .getDeclaredConstructor()
    .newInstance() as PluginLoading
}

/**
 * In the plugin the test IDE was started for, loads each plugin another `dev` run asks it to
 * (`tooling/crates/host-hot/src/jvm/attach/test_ide.rs`: a file of exchange folder, plugin folder and project).
 */
internal fun welcomeGuests(
  parent: Disposable,
  exchange: Path
) {
  val testIde = System.getProperty(TEST_IDE_PROPERTY) ?: return
  val started = System.getProperty(EXCHANGE_PROPERTY) ?: return
  val isStartedFor = Path.of(started) == exchange
  if (!isStartedFor) {
    return
  }
  val guests = Path.of(testIde, "guests")
  // By the time of the request, so a plugin that asks again is answered again
  val welcomed = mutableSetOf<Pair<Path, Long>>()
  pollEvery(parent, POLL_MILLISECONDS) {
    val requests = guests.takeIf { it.isDirectory() }?.listDirectoryEntries().orEmpty()
    for (request in requests) {
      val isNew = welcomed.add(request to Files.getLastModifiedTime(request).toMillis())
      if (isNew) {
        welcome(request.readLines())
      }
    }
  }
}

private fun welcome(request: List<String>) {
  val (exchange, folder) = request
  val project = request.getOrNull(2)?.takeIf { it.isNotBlank() }
  pluginLoading.load(Path.of(folder), project?.let(Path::of)) { failure ->
    Files.writeString(Path.of(exchange, ANSWER_FILE), failure ?: "ok")
  }
}
