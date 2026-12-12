package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project

/** Where a click in the gutter landed: the file, the line (from zero) and an offset in that line. */
internal data class GutterSpot(
  val path: String,
  val line: Int,
  val offset: Int
)

/** The spot of a click on [line] of a gutter text column: the start of that line, or the end when it has gone. */
internal fun lineSpot(
  document: Document,
  path: String,
  line: Int
): GutterSpot {
  val isInDocument = line < document.lineCount
  val offset =
    if (isInDocument) {
      document.getLineStartOffset(line)
    } else {
      document.textLength
    }
  return GutterSpot(path, line, offset)
}

/** Hands a click to the app's function [clickId] names; never waits for the app. */
internal fun sendGutterClick(
  project: Project,
  clickId: String,
  spot: GutterSpot
) {
  NodeQuery.request(
    project,
    MessageType.GUTTER_CLICKED,
    jsonObject(
      Field.CLICK_ID to clickId.toJson(),
      Field.PATH to spot.path.toJson(),
      Field.LINE to spot.line.toJson(),
      Field.OFFSET to spot.offset.toJson()
    )
  )
}
