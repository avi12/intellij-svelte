package com.avi12.intellijsvelte.process

/** The last lines the app wrote to its error stream: what is shown when it dies. */
internal class StderrBuffer(
  private val capacity: Int = DEFAULT_CAPACITY
) {
  private val lines = ArrayDeque<String>()

  @Synchronized
  fun append(line: String) {
    val isFull = lines.size == capacity
    if (isFull) {
      lines.removeFirst()
    }
    lines.addLast(line)
  }

  @Synchronized
  fun text(): String = lines.joinToString("\n")

  private companion object {
    const val DEFAULT_CAPACITY = 200
  }
}
