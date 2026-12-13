package com.avi12.intellijsvelte.dev.errors

private const val HOT_MARKER = "\$\$hot\$"

private val HOT_CLASS = Regex("""[\w.$]+""" + Regex.escape(HOT_MARKER) + """\w*""")

private val WRITE_UNSAFE =
  IdeErrorHint(
    "A model change ran in a write-unsafe context: invokeLater(..., ModalityState.any()) may run inside a modal " +
      "event. Use ModalityState.nonModal() (or defaultModalityState()); any() is for painting only.",
    "Replace ModalityState.any() with ModalityState.nonModal() at the plugin frame"
  )

private val READ_ACCESS =
  IdeErrorHint(
    "PSI, VFS or an index was read outside a read action. Wrap it in a read action (readAction { } or " +
      "ReadAction.compute) and keep it off the EDT."
  )

private val SLOW_OPERATION =
  IdeErrorHint(
    "Slow work ran on the EDT. Move it to a background thread or coroutine and apply the result on the EDT."
  )

private fun hotNullHint(text: String): IdeErrorHint {
  val renamed = HOT_CLASS.find(text)?.value ?: "a hot-swapped class"
  return IdeErrorHint(
    "A null from a hot-swapped class: $renamed was renamed by a swap that gave it a new field with no value to " +
      "replay. Restart dev to run the class fresh, or give the field a default."
  )
}

/** The hint for an error of a known pattern, or null. */
internal fun hintFor(error: IdeError): IdeErrorHint? {
  val text = "${error.message}\n${error.frames.joinToString("\n") { it.text }}"
  val isNullFromHotClass = error.throwableClass == "java.lang.NullPointerException" && HOT_MARKER in text
  return when {
    "Write-unsafe context" in text -> WRITE_UNSAFE
    "Read access is allowed from" in text -> READ_ACCESS
    "Slow operations are prohibited on EDT" in text -> SLOW_OPERATION
    isNullFromHotClass -> hotNullHint(text)
    else -> null
  }
}
