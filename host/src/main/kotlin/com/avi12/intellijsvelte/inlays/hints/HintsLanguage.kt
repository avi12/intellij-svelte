package com.avi12.intellijsvelte.inlays.hints

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.secrets.hostPluginName
import com.intellij.lang.Language
import com.intellij.lang.MetaLanguage
import com.intellij.lang.MetaLanguageProvider

/** The suffix of the plugin's id that names its hints' language and click handler, as `inlays.ts` writes them. */
internal const val HINTS_ID_SUFFIX = ".hints"

/**
 * Every language at once, under the plugin's name: the IDE's inlay hints settings list a declarative provider by
 * language, and the plugin's text hints apply to any file one of its inlays providers covers, whatever its language.
 */
internal object HintsLanguage : MetaLanguage("$hostPluginId$HINTS_ID_SUFFIX") {
  override fun matchesLanguage(language: Language): Boolean = language !is MetaLanguage

  override fun getDisplayName(): String = hostPluginName
}

/** Hands the IDE [HintsLanguage]. */
class HintsLanguageProvider :
  MetaLanguageProvider,
  HostExtension {
  override fun getLanguage(): MetaLanguage = HintsLanguage
}
