package com.avi12.intellijsvelte.process

import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.nio.file.Path
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlin.io.path.isRegularFile

internal class HostStartException(
  message: String
) : IllegalStateException(message)

/** The app's Node process: its standard streams carry the protocol, its error stream is its log. */
internal class NodeProcess private constructor(
  private val process: Process,
  private val onLog: (String) -> Unit
) {
  val stderr = StderrBuffer()
  val id: Long
    get() = process.pid()
  val isAlive: Boolean
    get() = process.isAlive
  val input: InputStream
    get() = process.inputStream
  val output: OutputStream
    get() = process.outputStream

  init {
    thread(isDaemon = true, name = "intellij-svelte stderr") {
      process.errorStream.bufferedReader(Charsets.UTF_8).forEachLine {
        stderr.append(it)
        onLog(it)
      }
    }
  }

  fun onExit(action: (exitCode: Int) -> Unit) {
    process.onExit().thenAccept { action(it.exitValue()) }
  }

  /** Closing the app's input asks it to leave; it is killed, with what it started, when it has not after a moment. */
  fun stop() {
    try {
      process.outputStream.close()
    } catch (expectedWhenGone: IOException) {
      onLog("The app's input was already closed: ${expectedWhenGone.message}")
    }
    process.onExit().orTimeout(GRACE_SECONDS, TimeUnit.SECONDS).exceptionally {
      process.descendants().forEach { it.destroyForcibly() }
      process.destroyForcibly()
    }
  }

  companion object {
    const val ENTRY_PROPERTY = "intellij.svelte.entry"
    const val WIZARD_ENVIRONMENT = "INTELLIJ_SVELTE_WIZARD"

    /** Names the process whose UI is still on show to the app that takes it over (UI_KEPT_ENV of the toolchain). */
    const val UI_KEPT_ENVIRONMENT = "INTELLIJ_SVELTE_UI_KEPT"

    private const val BUNDLED_ENTRY = "app/main.mjs"

    /** What a development run writes beside the entry: it ends at the next edit (DEV_REVIVE_FILE of the toolchain). */
    private const val REVIVE_FILE = "revive.mjs"
    private const val GRACE_SECONDS = 2L

    fun entry(pluginPath: Path?): Path? =
      System.getProperty(ENTRY_PROPERTY)?.let(Path::of) ?: pluginPath?.resolve(BUNDLED_ENTRY)

    /** The script that waits for an edit, in a development run only. */
    fun reviver(pluginPath: Path?): Path? =
      entry(pluginPath)?.resolveSibling(REVIVE_FILE)?.takeIf { it.isRegularFile() }

    fun start(
      pluginPath: Path?,
      environment: Map<String, String> = emptyMap(),
      script: Path? = entry(pluginPath),
      onLog: (String) -> Unit
    ): NodeProcess {
      val node =
        NodeLocator.locate(NodeLocator.systemLookup())
          ?: throw HostStartException(
            "Node.js was not found. Install it, or point ${NodeLocator.ENVIRONMENT} " +
              "(or the system property ${NodeLocator.PROPERTY}) at the node executable."
          )
      val entry = script
      val isEntryMissing = entry == null || !entry.isRegularFile()
      if (isEntryMissing) {
        throw HostStartException("The app's entry was not found: ${entry ?: BUNDLED_ENTRY}")
      }
      val directory: File? = entry.toAbsolutePath().parent?.toFile()
      val builder = ProcessBuilder(node, entry.toString()).directory(directory)
      builder.environment().putAll(environment)
      val process = builder.start()
      return NodeProcess(process, onLog)
    }
  }
}
