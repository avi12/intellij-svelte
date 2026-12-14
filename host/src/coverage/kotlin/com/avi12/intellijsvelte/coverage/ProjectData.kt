package com.avi12.intellijsvelte.coverage

import com.intellij.rt.coverage.data.LineCoverage
import com.intellij.rt.coverage.data.LineData
import com.intellij.rt.coverage.data.ProjectData

/**
 * The files as the Coverage tool window reads them: one class of data per file, its lines counted from one, and a line
 * with a branch that never ran partly covered.
 */
internal fun projectDataOf(files: List<CoveredFile>): ProjectData {
  val data = ProjectData()
  files.forEach { file ->
    val lines = arrayOfNulls<LineData>((file.lines.maxOfOrNull { it.line } ?: -1) + 2)
    file.lines.forEach { covered ->
      val number = covered.line + 1
      val line = LineData(number, null)
      line.setHits(covered.hits)
      val status =
        when {
          covered.hits == 0 -> LineCoverage.NONE
          covered.isPartial -> LineCoverage.PARTIAL
          else -> LineCoverage.FULL
        }
      line.setStatus(status)
      lines[number] = line
    }
    data.getOrCreateClassData(coverageKeyOf(file.path)).setLines(lines)
  }
  return data
}
