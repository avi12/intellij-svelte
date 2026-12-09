package com.avi12.intellijsvelte.themes

import com.avi12.intellijsvelte.dev.exchange.pollEvery
import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.json.JsonReader
import com.intellij.ide.ui.LafManager
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.colors.ColorKey
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.editor.markup.TextAttributes
import java.awt.Window
import java.nio.file.Files
import java.nio.file.Path
import javax.swing.SwingUtilities
import javax.swing.UIManager
import kotlin.io.path.extension
import kotlin.io.path.getLastModifiedTime
import kotlin.io.path.isDirectory
import kotlin.io.path.listDirectoryEntries
import kotlin.io.path.readText

/**
 * In a development run, applies an edit of the plugin's themes as it is written: the IDE reads a theme only when the
 * plugin loads, so the build writes the theme files into the host project and this puts what they say into the look
 * and feel and the editor scheme on screen, with no rebuild and no reload.
 */
internal object DevThemeApplier {
  private const val INTERVAL_MILLISECONDS = 500L
  private val log = logger<DevThemeApplier>()

  fun start(parent: Disposable) {
    val resources = DevResources.folder ?: return
    var seen = stamps(resources)
    pollEvery(parent, INTERVAL_MILLISECONDS) {
      val now = stamps(resources)
      val isEdited = now != seen
      if (isEdited) {
        seen = now
        ApplicationManager.getApplication().invokeLater { apply(resources) }
      }
    }
  }

  private fun filesIn(folder: Path): List<Path> {
    if (!folder.isDirectory()) {
      return emptyList()
    }
    return folder.listDirectoryEntries()
  }

  private fun themeFiles(resources: Path) =
    filesIn(resources.resolve("themes")).filter {
      it.fileName.toString().endsWith(".theme.json")
    }

  private fun schemeFiles(resources: Path) = filesIn(resources.resolve("colorSchemes")).filter { it.extension == "xml" }

  private fun stamps(resources: Path): Map<Path, Long> =
    (themeFiles(resources) + schemeFiles(resources))
      .filter { Files.isRegularFile(it) }
      .associateWith { runCatching { it.getLastModifiedTime().toMillis() }.getOrDefault(0L) }

  private fun apply(resources: Path) {
    val current = LafManager.getInstance().currentUIThemeLookAndFeel?.name
    val theme =
      themeFiles(resources)
        .mapNotNull { file -> runCatching { themeDefaults(JsonReader(file.readText()).readDocument()) }.getOrNull() }
        .firstOrNull { it.name == current }
    theme?.let { applyDefaults(it) }
    val scheme = EditorColorsManager.getInstance().globalScheme
    schemeFiles(resources)
      .mapNotNull { runCatching { schemeFile(it.readText()) }.getOrNull() }
      .firstOrNull { it.name == scheme.name || scheme.name.endsWith(it.name) }
      ?.let { applyScheme(it) }
    log.info("Applied the edited theme ${theme?.name ?: "(none of the plugin's themes is on screen)"}")
  }

  private fun applyDefaults(theme: ThemeDefaults) {
    val defaults = UIManager.getDefaults()
    theme.values.forEach { (key, value) -> defaults[key] = value }
    val keys = defaults.keys.filterIsInstance<String>()
    for ((property, color) in theme.everywhere) {
      keys.filter { it.endsWith(".$property") }.forEach { defaults[it] = color }
    }
    for (window in Window.getWindows()) {
      SwingUtilities.updateComponentTreeUI(window)
    }
    LafManager.getInstance().repaintUI()
  }

  private fun applyScheme(file: SchemeFile) {
    val scheme = EditorColorsManager.getInstance().globalScheme
    for ((name, color) in file.colors) {
      scheme.setColor(ColorKey.find(name), color)
    }
    for ((name, attribute) in file.attributes) {
      val attributes = TextAttributes(attribute.foreground, attribute.background, null, null, attribute.fontType ?: 0)
      scheme.setAttributes(TextAttributesKey.find(name), attributes)
    }
    EditorFactory.getInstance().refreshAllEditors()
  }
}
