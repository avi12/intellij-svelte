package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** The typing rules of the plugin, parsed once and again when a development run reads its settings anew. */
internal object TypingTable {
  private val rules: Map<String, TypingRules> by HostSettings.derived {
    LanguageKind.TYPING.providers.associate { spec -> spec.provider to parse(spec) }
  }

  /** The providers that cover the file, each with its rules. */
  fun covering(
    project: Project,
    file: PsiFile
  ): List<Pair<ProviderSpec, TypingRules>> {
    val name = file.originalFile.virtualFile?.name ?: return emptyList()
    return LanguageKind.TYPING.covering(project, name).mapNotNull { spec -> rules[spec.provider]?.let { spec to it } }
  }

  fun rulesOf(
    project: Project,
    file: PsiFile
  ): TypingRules = TypingRules.merge(covering(project, file).map { it.second })

  private fun parse(spec: ProviderSpec): TypingRules {
    val parsed = TypingRules.of(spec.settings)
    for (pattern in parsed.invalidPatterns) {
      logger<TypingTable>().warn("${spec.provider}.typing: the IDE cannot read beforeText /$pattern/, simplify it")
    }
    return parsed
  }
}
