package com.avi12.intellijsvelte.workspace

import com.avi12.intellijsvelte.capabilities.waitLimitOf
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.ide.BrowserUtil
import com.intellij.openapi.util.SystemInfo
import java.awt.GraphicsEnvironment
import java.awt.Robot

private const val KEY_DELAY_MILLISECONDS = 15
private val WEB_ADDRESS = Regex("^https?://.+", RegexOption.IGNORE_CASE)

private fun strings(values: List<String>): JsonValue = JsonArray(values.map { it.toJson() })

/** Asking the system for its fonts can take a second the first time, so it is done off the UI thread. */
private suspend fun listFonts(): JsonValue =
  blocking {
    val fonts = GraphicsEnvironment.getLocalGraphicsEnvironment().allFonts
    JsonArray(
      fonts.map {
        jsonObject(
          Field.FAMILY to it.family.toJson(),
          Field.FULL_NAME to it.fontName.toJson(),
          Field.POSTSCRIPT_NAME to it.psName.toJson()
        )
      }
    )
  }

/**
 * Read off the UI thread: completion holds the UI thread while its providers run, and a provider that asks for the
 * colours (the previews' drawings) would wait for it until its budget ran out.
 */
private suspend fun readThemeColors(): JsonValue =
  blocking {
    val scheme = IdeAppearance.scheme
    themeColorsPayload(scheme.defaultForeground) { currentColor(it, scheme) }
  }

/**
 * Types keystrokes as the operating system's own input, into whatever has the keyboard focus, which is another
 * application when the IDE is not in front. Every keystroke is read before the first is typed, so a mistake in the
 * list types nothing.
 */
private suspend fun sendKeys(data: JsonValue): JsonValue {
  val chords =
    data.member(Field.KEYS).stringsOrEmpty().map {
      KeyChords.parse(keys = it, isWindows = SystemInfo.isWindows)
    }
  val presses = chords.flatMap { it.presses() }
  blocking {
    val robot = Robot()
    robot.autoDelay = KEY_DELAY_MILLISECONDS
    for (press in presses) {
      if (press.isDown) {
        robot.keyPress(press.keyCode)
      } else {
        robot.keyRelease(press.keyCode)
      }
    }
  }
  return JsonNull
}

private fun openInBrowser(data: JsonValue): JsonValue {
  val url = data.requireString(Field.URL)
  require(WEB_ADDRESS.matches(url)) { "Only http and https addresses are opened in the browser" }
  BrowserUtil.browse(url)
  return JsonNull
}

/** The files a file refers to, which takes an index to find. */
internal fun referenceHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.RESOLVE_REFERENCES to { data ->
      strings(resolveReferences(context.project, data.requireString(Field.PATH), waitLimitOf(data)))
    }
  )

/** What the workspace has: fonts, the theme's colours, the keyboard, the browser. */
internal fun workspaceHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.LIST_FONTS to { listFonts() },
    MessageType.READ_THEME_COLORS to { readThemeColors() },
    MessageType.SEND_KEYS to { data -> sendKeys(data) },
    MessageType.OPEN_IN_BROWSER to { data -> openInBrowser(data) }
  )
