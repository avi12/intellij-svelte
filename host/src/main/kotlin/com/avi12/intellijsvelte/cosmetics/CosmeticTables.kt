package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.decorations.HexColors
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.ui.JBColor
import java.awt.Color

/** The icon of the files a rule matches; the picture is made when first wanted. */
internal class FileIconRule(
  private val spec: String
) {
  val icon by lazy { IconResolver.resolve(spec) }
}

/** How the tab of a file looks: either part may be missing. */
internal class EditorTabRule(
  val color: Color?,
  val tooltip: String?
)

/** The text after the name of a file in the project view. */
internal class ProjectBadgeRule(
  val text: String,
  val color: Color?
)

/**
 * The tables of the three cosmetic kinds, read from `intellij-svelte.properties` (their keys are named by
 * `src/pipeline/kinds/file-icons.ts`, `editor-tabs.ts` and `project-badges.ts`). The providers answer from these
 * alone, so painting never waits for the app.
 */
internal object CosmeticTables {
  private const val FILE_ICONS = "fileIcons"
  private const val EDITOR_TABS = "editorTabs"
  private const val PROJECT_BADGES = "projectBadges"

  val fileIcons: FileRuleTable<FileIconRule> by HostSettings.derived {
    FileRuleTable.parse(HostSettings.valueOf(FILE_ICONS)) { entry ->
      entry.member(Field.ICON).stringOrNull()?.let(::FileIconRule)
    }
  }

  val editorTabs: FileRuleTable<EditorTabRule> by HostSettings.derived {
    FileRuleTable.parse(HostSettings.valueOf(EDITOR_TABS)) { entry ->
      EditorTabRule(
        color = entry.member(Field.COLOR).stringOrNull()?.let(::themedColor),
        tooltip = entry.member(Field.TOOLTIP).stringOrNull()
      )
    }
  }

  val projectBadges: FileRuleTable<ProjectBadgeRule> by HostSettings.derived {
    FileRuleTable.parse(HostSettings.valueOf(PROJECT_BADGES)) { entry ->
      entry.member(Field.TEXT).stringOrNull()?.let {
        ProjectBadgeRule(it, entry.member(Field.COLOR).stringOrNull()?.let(::themedColor))
      }
    }
  }

  /** One colour, or a pair of which the IDE paints the side of its current theme. */
  private fun themedColor(text: String): Color? {
    val (light, dark) = HexColors.parsePair(text) ?: return HexColors.parse(text)
    return JBColor(light, dark)
  }

  /** Whether the plugin's own condition (`activeWhen`) lets it change this project's looks; a missing project says yes. */
  fun isActive(project: Project?): Boolean = project?.service<ProjectGateService>()?.isActive ?: true
}
