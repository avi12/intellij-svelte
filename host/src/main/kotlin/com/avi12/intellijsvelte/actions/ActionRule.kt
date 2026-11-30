package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.FileGlob
import com.avi12.intellijsvelte.wire.Field

/** What the host knows of the place an action is drawn in, without asking the app or the IDE for more. */
internal data class ActionFacts(
  val hasEditor: Boolean,
  val hasSelection: Boolean,
  val selectedFileCount: Int,
  val fileName: String?
)

/**
 * An action's `enabledWhen`: each part given must hold (a part left out is not checked), so the host can hide the
 * action while the menu is drawn.
 */
internal class ActionRule(
  private val hasEditor: Boolean?,
  private val hasSelection: Boolean?,
  private val hasSelectedFiles: Boolean?,
  private val fileGlobs: List<FileGlob>?
) {
  fun allows(facts: ActionFacts): Boolean {
    val isEditorRight = hasEditor == null || hasEditor == facts.hasEditor
    val isSelectionRight = hasSelection == null || hasSelection == facts.hasSelection
    val isFileSelectionRight = hasSelectedFiles == null || hasSelectedFiles == (facts.selectedFileCount > 0)
    val isNameRight = fileGlobs == null || (facts.fileName != null && fileGlobs.any { it.matches(facts.fileName) })
    return isEditorRight && isSelectionRight && isFileSelectionRight && isNameRight
  }

  companion object {
    /** The rules the build wrote, by action id; anything unreadable is no rules. */
    fun parseAll(json: String?): Map<String, ActionRule> {
      val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptyMap()
      return entries
        .itemsOrEmpty()
        .mapNotNull { entry ->
          val id = entry.member(Field.ID).stringOrNull() ?: return@mapNotNull null
          val patterns = entry.member(Field.FILE_PATTERNS).stringsOrEmpty()
          id to
            ActionRule(
              hasEditor = entry.member(Field.HAS_EDITOR).booleanOrNull(),
              hasSelection = entry.member(Field.HAS_SELECTION).booleanOrNull(),
              hasSelectedFiles = entry.member(Field.HAS_SELECTED_FILES).booleanOrNull(),
              fileGlobs = patterns.takeIf { it.isNotEmpty() }?.map(FileGlob::of)
            )
        }.toMap()
    }

    /** Every rule of the plugin, read once, since the properties are part of the plugin. */
    val all: Map<String, ActionRule> by HostSettings.derived { parseAll(HostSettings.valueOf("actionRules")) }
  }
}
