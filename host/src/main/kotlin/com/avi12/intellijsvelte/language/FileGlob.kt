package com.avi12.intellijsvelte.language

/**
 * A pattern of a provider's `filePatterns`: `*` is any run of characters within a folder name, `?` is one, `**` is any
 * number of folders, `{a,b}` is either; everything else is itself. Letter case does not matter. A pattern with no `/`
 * matches a file's name (`*.md`); one with a `/` matches the end of its path, starting at a folder, so `src`, then `**`,
 * then `*.ts`, joined by slashes, covers `/work/app/src/a/b.ts`.
 */
internal class FileGlob private constructor(
  private val regex: Regex,
  private val isOnPath: Boolean
) {
  /** [path] is the file's path with `/` between folders, as `VirtualFile.path` writes it; a bare name works too. */
  fun matches(path: String): Boolean {
    val subject = path.takeIf { isOnPath } ?: path.substringAfterLast(SEPARATOR)
    return regex.matches(subject)
  }

  companion object {
    private const val SEPARATOR = '/'
    private const val ANY_FOLDERS_REGEX = "(?:.*/)?"

    /** Each wildcard the pattern may use, longest first, and the regex it stands for. */
    private val WILDCARDS =
      listOf(
        "**/" to ANY_FOLDERS_REGEX,
        "**" to ".*",
        "*" to "[^/]*",
        "?" to "[^/]"
      )

    fun of(pattern: String): FileGlob {
      val isOnPath = SEPARATOR in pattern
      val source = StringBuilder(ANY_FOLDERS_REGEX.takeIf { isOnPath }.orEmpty())
      var depth = 0
      var index = 0
      while (index in pattern.indices) {
        val wildcard = WILDCARDS.firstOrNull { (glob) -> pattern.startsWith(glob, index) }
        val character = pattern[index]
        source.append(wildcard?.second ?: braceOrLiteral(character, depth))
        depth += depthChange(character, depth)
        index += wildcard?.first?.length ?: 1
      }
      repeat(depth) { source.append(')') }
      return FileGlob(Regex(source.toString(), RegexOption.IGNORE_CASE), isOnPath)
    }

    private fun braceOrLiteral(
      character: Char,
      depth: Int
    ): String {
      val isInBraces = depth > 0
      return when {
        character == '{' -> "(?:"
        character == '}' && isInBraces -> ")"
        character == ',' && isInBraces -> "|"
        else -> Regex.escape(character.toString())
      }
    }

    private fun depthChange(
      character: Char,
      depth: Int
    ): Int =
      when {
        character == '{' -> 1
        character == '}' && depth > 0 -> -1
        else -> 0
      }
  }
}

/**
 * The `filePatterns` of a provider: a file is covered when one pattern matches it and no pattern that starts with `!`
 * does, so `["*.{svelte,ts,js}", "!*.d.ts", "!*.svelte.ts"]` leaves out those two kinds of file.
 */
internal class FileGlobs private constructor(
  private val included: List<FileGlob>,
  private val excluded: List<FileGlob>
) {
  /** [path] is the file's path with `/`, as `VirtualFile.path` writes it; a bare name matches name patterns only. */
  fun matches(path: String): Boolean = included.any { it.matches(path) } && excluded.none { it.matches(path) }

  companion object {
    private const val EXCLUDE = "!"

    fun of(patterns: List<String>): FileGlobs {
      val (excluded, included) = patterns.partition { it.startsWith(EXCLUDE) }
      return FileGlobs(included.map(FileGlob::of), excluded.map { FileGlob.of(it.removePrefix(EXCLUDE)) })
    }
  }
}
