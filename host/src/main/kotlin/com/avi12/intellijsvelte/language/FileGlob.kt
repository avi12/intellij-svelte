package com.avi12.intellijsvelte.language

/**
 * A pattern on a file's name, as a provider's `filePatterns` writes it: `*` is any run of characters, `?` is one,
 * `{a,b}` is either; everything else is itself. Letter case does not matter.
 */
internal class FileGlob private constructor(
  private val regex: Regex
) {
  fun matches(fileName: String): Boolean = regex.matches(fileName)

  companion object {
    fun of(pattern: String): FileGlob {
      val source = StringBuilder()
      var depth = 0
      for (character in pattern) {
        val isInBraces = depth > 0
        source.append(
          when {
            character == '*' -> ".*"
            character == '?' -> "."
            character == '{' -> "(?:"
            character == '}' && isInBraces -> ")"
            character == ',' && isInBraces -> "|"
            else -> Regex.escape(character.toString())
          }
        )
        depth +=
          when {
            character == '{' -> 1
            character == '}' && isInBraces -> -1
            else -> 0
          }
      }
      repeat(depth) { source.append(')') }
      return FileGlob(Regex(source.toString(), RegexOption.IGNORE_CASE))
    }
  }
}
