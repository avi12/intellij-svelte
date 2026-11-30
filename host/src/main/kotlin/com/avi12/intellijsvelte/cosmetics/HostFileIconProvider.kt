package com.avi12.intellijsvelte.cosmetics

import com.intellij.ide.FileIconProvider
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import javax.swing.Icon

/** The icon of a file whose name a `<name>.icons.ts` pattern matches: a table lookup, never a question to the app. */
class HostFileIconProvider : FileIconProvider {
  override fun getIcon(
    file: VirtualFile,
    flags: Int,
    project: Project?
  ): Icon? {
    if (!CosmeticTables.isActive(project)) {
      return null
    }
    return CosmeticTables.fileIcons.firstMatch(file.name)?.icon
  }
}
