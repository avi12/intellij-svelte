package com.avi12.intellijsvelte.coverage

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.util.io.FileUtil

/** One measured line, counted from zero. */
internal data class CoveredLine(
  val line: Int,
  val hits: Int,
  val isPartial: Boolean
)

/** The measured lines of one file, by its absolute path. */
internal data class CoveredFile(
  val path: String,
  val lines: List<CoveredLine>
) {
  companion object {
    /** Reads the app's answer to `readCoverage`. */
    fun listFrom(answer: JsonValue): List<CoveredFile> =
      answer.member(Field.FILES).itemsOrEmpty().map { file ->
        val lines =
          file.member(Field.LINES).itemsOrEmpty().mapNotNull { line ->
            val number = line.member(Field.LINE).intOrNull() ?: return@mapNotNull null
            val hits = line.member(Field.HITS).intOrNull() ?: 0
            CoveredLine(number, hits, line.member(Field.IS_PARTIAL).booleanOrNull() == true)
          }
        CoveredFile(file.requireString(Field.PATH), lines)
      }
  }
}

/** The key the platform's annotator finds a file's data by: its path with forward slashes. */
internal fun coverageKeyOf(path: String): String = FileUtil.toSystemIndependentName(path)
