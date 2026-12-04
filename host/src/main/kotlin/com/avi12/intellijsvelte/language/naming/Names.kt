package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.scanToken

/** The tokens that are names: those a declaration or a use names. */
internal fun nameTokens(tables: GrammarTables): Set<Int> {
  val names = (tables.naming.declarations + tables.naming.references).map { it.name }.toSet()
  return tables.tokens.indices
    .filter { !tables.tokens[it].isLiteral && tables.tokens[it].name in names }
    .toSet()
}

/** Whether [name] is a word the grammar's rules write out. */
internal fun isKeyword(
  tables: GrammarTables,
  name: String
): Boolean = tables.tokens.any { it.isLiteral && it.name == name }

/** Whether [name] lexes as one name token, so a rename to it keeps the file's meaning. */
internal fun isIdentifier(
  tables: GrammarTables,
  name: String
): Boolean {
  if (name.isEmpty()) {
    return false
  }
  val scanned = scanToken(tables.lexer, name, 0, name.length)
  return scanned.end == name.length && scanned.token in nameTokens(tables)
}
