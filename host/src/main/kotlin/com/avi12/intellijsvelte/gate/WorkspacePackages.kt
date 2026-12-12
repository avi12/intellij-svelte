package com.avi12.intellijsvelte.gate

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.intellij.openapi.vfs.VirtualFile

private const val WORKSPACES = "workspaces"
private const val PACKAGES = "packages"

/** A root and its workspace members, whose `package.json` is where a monorepo's dependencies are listed. */
internal object WorkspacePackages {
  fun of(root: VirtualFile): List<VirtualFile> {
    val manifest = root.findChild(ProjectGate.PACKAGE_JSON) ?: return listOf(root)
    val patterns = patterns(String(manifest.contentsToByteArray(), Charsets.UTF_8))
    return listOf(root) + patterns.flatMap { members(root, it) }
  }

  /** The directories a `package.json` lists as workspaces, a folder or a folder with a trailing star, as written. */
  fun patterns(packageJson: String): List<String> {
    val root = runCatching { JsonReader(packageJson).readDocument() }.getOrNull() as? JsonObject ?: return emptyList()
    val workspaces = root.member(WORKSPACES)
    if (workspaces is JsonObject) {
      return workspaces.member(PACKAGES).stringsOrEmpty()
    }
    return workspaces.stringsOrEmpty()
  }

  private fun members(
    root: VirtualFile,
    pattern: String
  ): List<VirtualFile> {
    val parent = pattern.removeSuffix("/**").removeSuffix("/*")
    val isGlob = parent != pattern
    val directory = root.findFileByRelativePath(parent)?.takeIf(VirtualFile::isDirectory)
    if (!isGlob) {
      return listOfNotNull(directory)
    }
    return directory?.children?.filter(VirtualFile::isDirectory).orEmpty()
  }
}
