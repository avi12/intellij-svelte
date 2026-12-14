package com.avi12.intellijsvelte.dialogs

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.ui.Messages
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import javax.swing.Icon

private const val ICON_WARNING = "warning"
private const val ICON_ERROR = "error"
private const val ICON_QUESTION = "question"

private fun iconOf(name: String?): Icon =
  when (name) {
    ICON_WARNING -> Messages.getWarningIcon()
    ICON_ERROR -> Messages.getErrorIcon()
    ICON_QUESTION -> Messages.getQuestionIcon()
    else -> Messages.getInformationIcon()
  }

/** Modal dialogs: a message with buttons, a prompt for one line of text, and a quick pick. */
internal fun dialogHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  return mapOf(
    MessageType.SHOW_MESSAGE to { data ->
      val buttons = data.member(Field.BUTTONS).stringsOrEmpty().toTypedArray()
      val icon = iconOf(data.member(Field.ICON).stringOrNull())
      val message = data.requireString(Field.MESSAGE)
      val title = data.requireString(Field.TITLE)
      withContext(Dispatchers.EDT) { Messages.showDialog(project, message, title, buttons, 0, icon) }.toJson()
    },
    MessageType.SHOW_INPUT to { data ->
      val message = data.requireString(Field.MESSAGE)
      val title = data.requireString(Field.TITLE)
      val initialValue = data.member(Field.INITIAL_VALUE).stringOrNull().orEmpty()
      withContext(Dispatchers.EDT) {
        Messages.showInputDialog(project, message, title, Messages.getQuestionIcon(), initialValue, null)
      }.toJson()
    },
    MessageType.SHOW_QUICK_PICK to { data -> showQuickPick(project, QuickPick.from(data)) }
  )
}
