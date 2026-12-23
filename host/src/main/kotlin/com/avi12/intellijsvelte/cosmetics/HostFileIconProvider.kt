package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.FileIconProvider
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import javax.swing.Icon

/**
 * The icon of a file from `<name>.icons.ts`: a table lookup first, then what the app has computed so far. It never
 * waits for the app.
 */
class HostFileIconProvider :
  FileIconProvider,
  HostExtension {
  override fun getIcon(
    file: VirtualFile,
    flags: Int,
    project: Project?
  ): Icon? {
    if (!CosmeticTables.isActive(project)) {
      return null
    }
    // Made first, so an edit of a static table repaints too
    val computed = project?.service<ComputedIcons>()
    return CosmeticTables.fileIcons.firstMatch(file.path)?.icon ?: computed?.iconOf(file)
  }
}
