package com.avi12.intellijsvelte.dev.errors

private const val STACK_LINES = 40

/** The detail of the problem line: the place first (the feed reads `file:line:column`), then hint, fix and stack. */
internal fun detailOf(error: IdeError): String {
  val frame = pluginFrameOf(error)
  val hint = hintFor(error)
  val place = frame?.file?.let { "$it:${maxOf(frame.line, 1)}:1" }
  val target = frame?.let { " (${it.text})" }.orEmpty()
  val fix = hint?.fix?.let { "Fix: $it$target" }
  return listOfNotNull(
    place,
    "${error.throwableClass ?: "Error"}: ${error.message}",
    hint?.let { "Hint: ${it.text}" },
    fix,
    "Stack:",
    error.frames.take(STACK_LINES).joinToString("\n") { "  at ${it.text}" }
  ).joinToString("\n")
}

internal fun titleOf(error: IdeError): String {
  val kind = error.throwableClass?.substringAfterLast('.') ?: "Error"
  val owner = pluginFrameOf(error)?.owner?.substringAfterLast('.')
  val where = owner?.let { " in $it" }.orEmpty()
  return "IDE error: $kind$where"
}
