package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import java.nio.file.Path

/** The test a provider's `createTest` writes: where, and its text. */
internal data class CreatedTestFile(
  val path: Path,
  val text: String
)

/** How the answers of a `<name>.tests.ts` name files: absolute, or relative to the asked file's folder. */
internal object TestFileLinks {
  /** The file a path of an answer names, from the folder of the file that was asked about. */
  fun resolve(
    asked: Path,
    path: String
  ): Path = (asked.parent ?: asked).resolve(path).normalize()

  /** The files of an answer to `relatedTestFiles`, without repeats and without the asked file itself. */
  fun related(
    asked: Path,
    answer: JsonValue
  ): List<Path> =
    answer
      .stringsOrEmpty()
      .filter { it.isNotBlank() }
      .map { resolve(asked, it) }
      .filter { it != asked.normalize() }
      .distinct()

  /** The answer to `createTest`, or null when the provider makes no test for the file. */
  fun created(
    asked: Path,
    answer: JsonValue
  ): CreatedTestFile? {
    val path = answer.member(Field.PATH).stringOrNull()?.takeIf { it.isNotBlank() } ?: return null
    val text = answer.member(Field.TEXT).stringOrNull() ?: return null
    return CreatedTestFile(resolve(asked, path), text)
  }
}
