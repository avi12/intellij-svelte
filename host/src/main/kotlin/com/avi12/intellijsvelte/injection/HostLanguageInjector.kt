package com.avi12.intellijsvelte.injection

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.coveredPath
import com.intellij.lang.Language
import com.intellij.lang.injection.MultiHostInjector
import com.intellij.lang.injection.MultiHostRegistrar
import com.intellij.openapi.components.service
import com.intellij.openapi.util.ModificationTracker
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiLanguageInjectionHost
import com.intellij.psi.util.CachedValueProvider
import com.intellij.psi.util.CachedValuesManager

private const val PROPERTY = "injections"

private val rules: List<InjectionRule> by HostSettings.derived {
  InjectionRule.parseAll(HostSettings.valueOf(PROPERTY))
}

/**
 * Injects the languages of the app's `<name>.injection.ts` files: their patterns run once per version of a file, and
 * each string or comment that holds a `code` group gets that stretch as the other language.
 */
class HostLanguageInjector :
  MultiHostInjector,
  HostExtension {
  override fun elementsToInjectIn(): List<Class<out PsiElement>> = listOf(PsiLanguageInjectionHost::class.java)

  override fun getLanguagesToInject(
    registrar: MultiHostRegistrar,
    context: PsiElement
  ) {
    val host = context as? PsiLanguageInjectionHost ?: return
    val file = host.containingFile ?: return
    val isUsable = host.isValidHost && file.project.service<ProjectGateService>().isActive
    if (!isUsable) {
      return
    }
    val range = host.textRange
    for (span in spansOf(file)) {
      val isInside = span.start >= range.startOffset && span.end <= range.endOffset
      val language = languageOf(span.rule.language).takeIf { isInside } ?: continue
      val place = TextRange(span.start, span.end).shiftLeft(range.startOffset)
      registrar
        .startInjecting(language)
        .addPlace(span.rule.prefix, span.rule.suffix, host, place)
        .doneInjecting()
    }
  }

  private fun spansOf(file: PsiFile): List<CodeSpan> =
    CachedValuesManager.getCachedValue(file) {
      val covering = rules.filter { it.covers(file.coveredPath) }
      // A development run reads edited rules from disk
      val settings = ModificationTracker { DevResources.settingsGeneration().toLong() }
      CachedValueProvider.Result.create(codeSpans(covering, file.viewProvider.contents), file, settings)
    }

  private fun languageOf(id: String): Language? =
    Language.findLanguageByID(id) ?: Language.getRegisteredLanguages().firstOrNull { it.id.equals(id, true) }
}
