package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.openapi.components.service
import com.intellij.psi.PsiFile
import com.intellij.psi.codeStyle.modifier.CodeStyleSettingsModifier
import com.intellij.psi.codeStyle.modifier.CodeStyleStatusBarUIContributor
import com.intellij.psi.codeStyle.modifier.TransientCodeStyleSettings

private const val PROPERTY = "codeStyle"

/**
 * The right margin of the files a code style entrypoint covers. A file's settings take one modifier only, so this one
 * also sets the indentation the indent options provider would, and leaves a file without a margin to the others.
 */
class HostRightMarginModifier :
  CodeStyleSettingsModifier,
  HostExtension {
  private val styles: List<ProviderSpec> by HostSettings.derived {
    ProviderSpec.parseAll(HostSettings.valueOf(PROPERTY))
  }

  override fun modifySettings(
    settings: TransientCodeStyleSettings,
    file: PsiFile
  ): Boolean {
    val style = styles.firstOrNull { it.covers(file.coveredPath) } ?: return false
    val rule = IndentRule.parse(style.settings)
    val margin = rule.rightMargin
    val isLeftAlone = margin == null || !file.project.service<ProjectGateService>().isActive
    if (isLeftAlone) {
      return false
    }
    settings.defaultRightMargin = margin
    settings.getCommonSettings(file.language).RIGHT_MARGIN = margin
    settings.getIndentOptions(file.fileType)?.let(rule::applyTo)
    return true
  }

  override fun getName(): String = "intellij-svelte"

  override fun getStatusBarUiContributor(settings: TransientCodeStyleSettings): CodeStyleStatusBarUIContributor? = null
}
