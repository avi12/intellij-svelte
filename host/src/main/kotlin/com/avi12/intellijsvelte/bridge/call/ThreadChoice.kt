package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure

/** The thread a call runs on, named as the app names it. */
internal enum class ThreadChoice(
  val wireName: String
) {
  EDT("edt"),
  READ_ACTION("readAction"),
  WRITE_COMMAND("writeCommand"),
  BACKGROUND("background");

  companion object {
    private val UI_PACKAGES = listOf("javax.swing.", "java.awt.", "com.intellij.ui.", "com.intellij.openapi.ui.")
    private const val PSI_PACKAGE = "com.intellij.psi."
    private val BY_ANNOTATION =
      mapOf(
        "RequiresEdt" to EDT,
        "RequiresReadLock" to READ_ACTION,
        "RequiresWriteLock" to WRITE_COMMAND,
        "RequiresBackgroundThread" to BACKGROUND
      )

    fun fromWire(name: String): ThreadChoice =
      entries.firstOrNull { it.wireName == name }
        ?: throw BridgeFailure("thread '$name' is not one of ${entries.joinToString { it.wireName }}")

    /**
     * Where a call runs when the app says nothing: what the member's own threading annotations say when the
     * platform keeps them at run time, the UI thread for Swing and the IDE's UI classes, a read action for the syntax
     * tree, else a background thread.
     */
    fun defaultFor(
      ownerName: String,
      annotationNames: Collection<String>
    ): ThreadChoice {
      val annotated = annotationNames.firstNotNullOfOrNull { BY_ANNOTATION[it] }
      return when {
        annotated != null -> annotated
        UI_PACKAGES.any { ownerName.startsWith(it) } -> EDT
        ownerName.startsWith(PSI_PACKAGE) -> READ_ACTION
        else -> BACKGROUND
      }
    }

    /** What to tell the app when a call failed for lack of the lock or the thread it needed. */
    fun hintFor(failure: Throwable): String? {
      val text = "${failure.javaClass.simpleName} ${failure.message.orEmpty()}"
      return when {
        text.contains("Read access", ignoreCase = true) -> {
          "pass thread: \"readAction\""
        }

        text.contains("Write access", ignoreCase = true) -> {
          "pass thread: \"writeCommand\""
        }

        text.contains("EventDispatchThread", ignoreCase = true) ||
          text.contains("must be called on EDT", ignoreCase = true) -> {
          "pass thread: \"edt\""
        }

        else -> {
          null
        }
      }
    }
  }
}
