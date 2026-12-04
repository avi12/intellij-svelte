package com.avi12.intellijsvelte.language.grammar

/** The folder of the plugin's resources the build writes the tables into (`src/shims/grammar.ts`). */
private const val TABLES_FOLDER = "grammars/"

/** Whether resources `dev` changed include a grammar's tables: added, edited or removed. */
internal fun isGrammarChange(changed: List<String>): Boolean = changed.any { it.startsWith(TABLES_FOLDER) }

/**
 * A value loaded once per [generation]. When loading a later generation fails, the value held stays: a grammar that
 * was removed is still read by whatever holds it until the IDE lets go.
 */
internal class Reloadable<T : Any>(
  private val generation: () -> Int,
  private val load: () -> T
) {
  @Volatile private var held: Held<T>? = null

  fun get(): T {
    val now = generation()
    val current = held
    val isCurrent = current?.generation == now
    if (isCurrent) {
      return checkNotNull(current).value
    }
    val value = runCatching(load).getOrElse { current?.value ?: throw it }
    held = Held(now, value)
    return value
  }

  private class Held<T>(
    val generation: Int,
    val value: T
  )
}
