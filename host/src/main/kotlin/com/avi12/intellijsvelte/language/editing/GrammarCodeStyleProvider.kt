package com.avi12.intellijsvelte.language.editing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.application.options.CodeStyleAbstractConfigurable
import com.intellij.application.options.CodeStyleAbstractPanel
import com.intellij.application.options.IndentOptionsEditor
import com.intellij.application.options.SmartIndentOptionsEditor
import com.intellij.application.options.TabbedLanguageCodeStylePanel
import com.intellij.lang.Language
import com.intellij.psi.codeStyle.CodeStyleConfigurable
import com.intellij.psi.codeStyle.CodeStyleSettings
import com.intellij.psi.codeStyle.CodeStyleSettingsCustomizable
import com.intellij.psi.codeStyle.LanguageCodeStyleSettingsProvider

private class GrammarCodeStylePanel(
  language: Language,
  current: CodeStyleSettings,
  settings: CodeStyleSettings
) : TabbedLanguageCodeStylePanel(language, current, settings) {
  override fun initTabs(settings: CodeStyleSettings) {
    addIndentOptionsTab(settings)
    addWrappingAndBracesTab(settings)
  }
}

/**
 * The language's page under Editor | Code Style: tabs, indents and the right margin, which the IDE keeps itself. The
 * build writes a subclass per `grammar` language; the sample is the grammar's.
 */
open class GrammarCodeStyleProvider(
  private val grammar: HostGrammar
) : LanguageCodeStyleSettingsProvider(),
  HostExtension {
  override fun getLanguage(): Language = grammar.language

  override fun getCodeSample(settingsType: SettingsType): String =
    grammar.tables.editing.sample ?: grammar.language.displayName

  override fun getIndentOptionsEditor(): IndentOptionsEditor = SmartIndentOptionsEditor()

  override fun customizeSettings(
    consumer: CodeStyleSettingsCustomizable,
    settingsType: SettingsType
  ) {
    val isWrapping = settingsType == SettingsType.WRAPPING_AND_BRACES_SETTINGS
    if (isWrapping) {
      consumer.showStandardOptions(CodeStyleSettingsCustomizable.WrappingOrBraceOption.RIGHT_MARGIN.name)
    }
  }

  override fun createConfigurable(
    settings: CodeStyleSettings,
    modelSettings: CodeStyleSettings
  ): CodeStyleConfigurable =
    object : CodeStyleAbstractConfigurable(settings, modelSettings, grammar.language.displayName) {
      override fun createPanel(settings: CodeStyleSettings): CodeStyleAbstractPanel =
        GrammarCodeStylePanel(grammar.language, currentSettings, settings)
    }
}
