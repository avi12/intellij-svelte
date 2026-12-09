package com.avi12.intellijsvelte.web.files

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.FilesField

/** What a `chooseFiles` message asks for. */
internal data class ChooserRequest(
  val mode: String,
  val isMultiple: Boolean,
  val extensions: List<String>,
  val isShowingHiddenFiles: Boolean,
  val title: String?,
  val description: String?,
  val startPath: String?,
  val suggestedName: String?
) {
  companion object {
    fun from(data: JsonValue) =
      ChooserRequest(
        mode = data.requireString(FilesField.MODE),
        isMultiple = data.member(FilesField.IS_MULTIPLE).booleanOrNull() == true,
        extensions = data.member(FilesField.EXTENSIONS).stringsOrEmpty(),
        isShowingHiddenFiles = data.member(FilesField.SHOW_HIDDEN_FILES).booleanOrNull() == true,
        title = data.member(Field.TITLE).stringOrNull(),
        description = data.member(Field.DESCRIPTION).stringOrNull(),
        startPath = data.member(FilesField.START_PATH).stringOrNull(),
        suggestedName = data.member(FilesField.SUGGESTED_NAME).stringOrNull()
      )
  }
}
