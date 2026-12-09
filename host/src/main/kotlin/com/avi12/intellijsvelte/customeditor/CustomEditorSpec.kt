package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field

/** How an editor stands next to the text editor, by the names `src/pipeline/kinds/views/editor.ts` writes. */
internal enum class EditorPlacement(
  val wireName: String
) {
  REPLACE("replace"),
  BESIDE("beside");

  companion object {
    fun of(name: String?): EditorPlacement = entries.firstOrNull { it.wireName == name } ?: BESIDE
  }
}

/** What a tab was built from. */
internal data class CustomEditorShape(
  val name: String,
  val title: String,
  val placement: EditorPlacement
)

/**
 * Whether a file's editors must be built again to be what is [wanted]. A title is read as it is shown, and the IDE
 * keeps a copy only in the labels it draws when a file has several editors, so alone it rebuilds only then.
 */
internal fun isRebuildNeeded(
  wanted: Set<CustomEditorShape>,
  shown: Set<CustomEditorShape>,
  isTitleCopied: Boolean
): Boolean {
  if (isTitleCopied) {
    return wanted != shown
  }
  return wanted.map { it.copy(title = "") }.toSet() != shown.map { it.copy(title = "") }.toSet()
}

/** One editor of the app, as the build described it. */
internal class CustomEditorSpec(
  val shape: CustomEditorShape,
  private val provider: ProviderSpec
) {
  fun covers(fileName: String): Boolean = provider.covers(fileName)

  companion object {
    private const val SURFACE_PREFIX = "editor:"

    /** The editors by name; anything but the JSON the build writes is no editors. */
    fun parseAll(json: String?): Map<String, CustomEditorSpec> =
      ProviderSpec.parseAll(json).associate { provider ->
        val name = provider.provider
        val title = provider.settings.member(Field.TITLE).stringOrNull() ?: name
        val placement = EditorPlacement.of(provider.settings.member(Field.PLACEMENT).stringOrNull())
        name to CustomEditorSpec(CustomEditorShape(name, title, placement), provider)
      }

    /** The surface of one tab, as `customEditorOf` of the app reads it. */
    fun surfaceOf(
      name: String,
      tab: Int
    ): String = "$SURFACE_PREFIX$name:$tab"
  }
}
