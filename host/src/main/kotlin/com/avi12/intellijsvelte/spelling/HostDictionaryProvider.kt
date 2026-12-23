package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.intellij.spellchecker.dictionary.Dictionary
import com.intellij.spellchecker.dictionary.RuntimeDictionaryProvider

/** The words of the plugin's spelling entrypoints; read again when `dev` applies an edit. */
private object PluginWords {
  private const val WORDS_KEY = "spellingWords"

  val words: Set<String> by HostSettings.derived { parse(HostSettings.valueOf(WORDS_KEY)) }

  fun parse(json: String?): Set<String> {
    val value = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptySet()
    return value.stringsOrEmpty().map { it.lowercase() }.toSet()
  }
}

/** The words the spellchecker accepts in every file, as one dictionary whose words follow the plugin's settings. */
internal class PluginDictionary : Dictionary {
  override fun getName(): String = NAME

  override fun getWords(): Set<String> = PluginWords.words

  override fun contains(word: String): Boolean? = true.takeIf { word.lowercase() in PluginWords.words }

  private companion object {
    const val NAME = "intellij-svelte plugin words"
  }
}

/** Gives the spellchecker the plugin's dictionary. */
class HostDictionaryProvider :
  RuntimeDictionaryProvider,
  HostExtension {
  override fun getDictionaries(): Array<Dictionary> = arrayOf(PluginDictionary())
}
