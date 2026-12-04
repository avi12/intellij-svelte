package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.ProviderSpec
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.codeStyle.CodeStyleSettings
import com.intellij.psi.codeStyle.CommonCodeStyleSettings
import com.intellij.psi.codeStyle.FileIndentOptionsProvider
import com.intellij.psi.codeStyle.modifier.TransientCodeStyleSettings

private const val PROPERTY = "codeStyle"

/**
 * The indentation of the files a code style entrypoint covers. Settings a modifier already changed for the file, as
 * `.editorconfig` does, are left to it.
 */
class HostIndentOptionsProvider : FileIndentOptionsProvider() {
  private val styles: List<ProviderSpec> by HostSettings.derived {
    ProviderSpec.parseAll(HostSettings.valueOf(PROPERTY))
  }

  override fun getIndentOptions(
    project: Project,
    settings: CodeStyleSettings,
    file: VirtualFile
  ): CommonCodeStyleSettings.IndentOptions? {
    val isModified = settings is TransientCodeStyleSettings
    val isLeftAlone = isModified || !project.service<ProjectGateService>().isActive
    if (isLeftAlone) {
      return null
    }
    val style = styles.firstOrNull { it.covers(file.name) } ?: return null
    val rule = IndentRule.parse(style.settings)
    val options =
      settings.getIndentOptions(file.fileType).clone() as? CommonCodeStyleSettings.IndentOptions ?: return null
    rule.tabWidth?.let {
      options.INDENT_SIZE = it
      options.TAB_SIZE = it
    }
    rule.isUsingTabs?.let { options.USE_TAB_CHARACTER = it }
    rule.continuationWidth?.let { options.CONTINUATION_INDENT_SIZE = it }
    return options
  }
}
