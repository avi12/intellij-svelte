package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.wire.Field
import com.intellij.lang.Language
import com.intellij.psi.PsiElement
import com.intellij.ui.breadcrumbs.BreadcrumbsProvider

/**
 * The IDE shows the breadcrumbs of a file only when some provider names its language, so this names the languages
 * of the structure providers and offers no element itself: the crumbs come from `HostBreadcrumbsCollector`. It is
 * asked last, so a language that has breadcrumbs of its own keeps them in the files no structure provider covers.
 */
class HostBreadcrumbLanguages :
  BreadcrumbsProvider,
  HostExtension {
  /** Read anew at each question, so an edit of the languages applies to a running development IDE. */
  override fun getLanguages(): Array<Language> =
    LanguageKind.STRUCTURE.providers
      .flatMap { it.settings.member(Field.LANGUAGES).stringsOrEmpty() }
      .distinct()
      .mapNotNull(Language::findLanguageByID)
      .toTypedArray()

  override fun acceptElement(element: PsiElement): Boolean = false

  override fun getElementInfo(element: PsiElement): String = ""
}
