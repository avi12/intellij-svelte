package com.avi12.intellijsvelte.language.grammar

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty

// The parts of the tables that say what the editor does with the tree

private fun JsonValue.namedRules(name: String): List<NamedRule> =
  member(name).itemsOrEmpty().map { NamedRule(it.requireString("rule"), it.requireString("name")) }

private fun readBraces(pair: JsonValue): BracePairTokens? {
  val tokens = pair.itemsOrEmpty().mapNotNull { it.intOrNull() }
  return tokens.takeIf { it.size == 2 }?.let { (open, close) -> BracePairTokens(open, close) }
}

internal fun readOutline(document: JsonValue): OutlineRules =
  OutlineRules(
    folds = document.member("folds").stringsOrEmpty().toSet(),
    structure = document.namedRules("structure"),
    braces = document.member("braces").itemsOrEmpty().mapNotNull(::readBraces)
  )

internal fun readNaming(document: JsonValue): NamingRules =
  NamingRules(
    declarations = document.namedRules("declarations"),
    references = document.namedRules("references"),
    scopes = document.member("scopes").stringsOrEmpty().toSet(),
    exports = document.member("exports").stringsOrEmpty().toSet()
  )

private fun readFormat(value: JsonValue): FormatRules? {
  val format = value as? JsonObject ?: return null
  return FormatRules(
    indent = format.member("indent").stringsOrEmpty().toSet(),
    spaceBefore = format.ints("spaceBefore").toSet(),
    spaceAfter = format.ints("spaceAfter").toSet(),
    noSpaceBefore = format.ints("noSpaceBefore").toSet(),
    noSpaceAfter = format.ints("noSpaceAfter").toSet(),
    wrap = readWraps(format.member("wrap")),
    align = format.member("align").stringsOrEmpty().toSet()
  )
}

private fun readWraps(value: JsonValue): Map<String, WrapStyle> {
  val entries = (value as? JsonObject)?.members.orEmpty()
  return entries.entries
    .mapNotNull { (rule, style) ->
      WrapStyle.entries.firstOrNull { it.wireName == style.stringOrNull() }?.let { rule to it }
    }.toMap()
}

private fun readTemplate(value: JsonValue): TemplateRules? {
  val content = value.member("content").intOrNull() ?: return null
  val language = value.member("language").stringOrNull() ?: return null
  return TemplateRules(content, language)
}

internal fun readEditing(document: JsonValue): EditingRules =
  EditingRules(
    format = readFormat(document.member("format")),
    quotes =
      document
        .member("quotes")
        .stringsOrEmpty()
        .map { it.single() }
        .toSet(),
    sample = document.member("sample").stringOrNull(),
    template = readTemplate(document.member("template"))
  )
