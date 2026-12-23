package com.avi12.intellijsvelte.vcs

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.vcs.VcsKey
import com.intellij.openapi.vcs.VcsRootChecker
import com.intellij.openapi.vfs.VirtualFile

/** A folder holding the marker is a root; the build writes a subclass per `.vcs` entrypoint. */
open class HostVcsRootChecker(
  private val provider: String,
  private val title: String
) : VcsRootChecker(),
  HostExtension {
  private val marker: String?
    get() =
      LanguageKind.VCS.providers
        .firstOrNull { it.provider == provider }
        ?.settings
        ?.member(Field.ROOT_MARKER)
        ?.stringOrNull()

  override fun getSupportedVcs(): VcsKey = HostVcs.keyFor(title)

  override fun isRoot(file: VirtualFile): Boolean = marker?.let { file.findChild(it) != null } == true

  override fun isVcsDir(dirName: String): Boolean = dirName.substringAfterLast('/') == marker
}
