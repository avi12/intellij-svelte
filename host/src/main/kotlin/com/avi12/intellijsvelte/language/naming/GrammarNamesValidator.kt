package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.isIdentifier
import com.avi12.intellijsvelte.language.grammar.isKeyword
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.lang.refactoring.NamesValidator
import com.intellij.openapi.project.Project

/** What Rename accepts as a new name; the build writes a subclass per language. */
open class GrammarNamesValidator(
  private val grammar: HostGrammar
) : NamesValidator {
  override fun isKeyword(
    name: String,
    project: Project?
  ): Boolean = isKeyword(grammar.tables, name)

  override fun isIdentifier(
    name: String,
    project: Project?
  ): Boolean = isIdentifier(grammar.tables, name)
}
