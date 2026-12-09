package com.avi12.intellijsvelte.metadata.classes.collect

/** The curated classes no extension point leads to, from `root-classes.txt`: the one list the dumper reads. */
internal object RootClasses {
  private const val RESOURCE = "root-classes.txt"
  private const val COMMENT = "#"

  val curated: List<String> by lazy {
    val stream =
      checkNotNull(RootClasses::class.java.getResourceAsStream("/$RESOURCE")) { "$RESOURCE is missing from the tool" }
    stream.bufferedReader().use { parse(it.readText()) }
  }

  fun parse(text: String): List<String> =
    text
      .lines()
      .map { it.trim() }
      .filter { it.isNotEmpty() && !it.startsWith(COMMENT) }
      .distinct()
}
