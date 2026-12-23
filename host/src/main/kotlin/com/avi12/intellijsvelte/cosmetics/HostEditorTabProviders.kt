package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.fileEditor.impl.EditorTabColorProvider
import com.intellij.openapi.fileEditor.impl.EditorTabTitleProvider
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.text.HtmlChunk
import com.intellij.openapi.vfs.VirtualFile
import java.awt.Color

/** The colour of the tab of a file whose name a `<name>.tabs.ts` pattern matches. */
class HostEditorTabColorProvider :
  EditorTabColorProvider,
  HostExtension {
  override fun getEditorTabColor(
    project: Project,
    file: VirtualFile
  ): Color? {
    if (!CosmeticTables.isActive(project)) {
      return null
    }
    return CosmeticTables.editorTabs.firstMatch(file.path)?.color
  }
}

/** The tooltip of that tab; the title is left to the IDE. */
class HostEditorTabTitleProvider :
  EditorTabTitleProvider,
  HostExtension {
  override fun getEditorTabTitle(
    project: Project,
    file: VirtualFile
  ): String? = null

  override fun getEditorTabTooltipHtml(
    project: Project,
    virtualFile: VirtualFile
  ): HtmlChunk? {
    if (!CosmeticTables.isActive(project)) {
      return null
    }
    val tooltip = CosmeticTables.editorTabs.firstMatch(virtualFile.path)?.tooltip
    return tooltip?.let(HtmlChunk::text)
  }
}
