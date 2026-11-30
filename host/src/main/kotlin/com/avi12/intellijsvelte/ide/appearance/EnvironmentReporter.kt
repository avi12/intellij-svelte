package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import com.intellij.ui.scale.JBUIScale
import java.awt.GraphicsEnvironment
import java.awt.MouseInfo
import java.awt.Toolkit
import java.beans.PropertyChangeListener

private const val HIGH_CONTRAST_PROPERTY = "win.highContrast.on"
private const val HIGH_CONTRAST_THEME = "high contrast"

/** Asks the platform what a stylesheet's `@media` can know. Each probe that fails is a fact the platform cannot give. */
private fun probePlatform(): EnvironmentFeatures {
  val toolkit = Toolkit.getDefaultToolkit()
  return EnvironmentFeatures.of(
    PlatformFacts(
      isSystemHighContrast = toolkit.getDesktopProperty(HIGH_CONTRAST_PROPERTY) as? Boolean,
      isHighContrastTheme = IdeAppearance.themeName.contains(HIGH_CONTRAST_THEME, ignoreCase = true),
      mouseButtons = runCatching { MouseInfo.getNumberOfButtons() }.getOrNull(),
      scale = JBUIScale.sysScale().toDouble(),
      displayBitDepth = displayBitDepth()
    )
  )
}

private fun displayBitDepth(): Int? =
  runCatching {
    val device = GraphicsEnvironment.getLocalGraphicsEnvironment().defaultScreenDevice
    device.displayMode.bitDepth
  }.getOrNull()

/** Tells the app the media features of the IDE on connect and whenever the system's contrast changes. */
internal class EnvironmentReporter(
  private val send: (type: String, data: JsonValue) -> Unit,
  parent: Disposable
) {
  @Volatile
  private var last: EnvironmentFeatures? = null

  init {
    val toolkit = Toolkit.getDefaultToolkit()
    val listener = PropertyChangeListener { report() }
    toolkit.addPropertyChangeListener(HIGH_CONTRAST_PROPERTY, listener)
    Disposer.register(parent) { toolkit.removePropertyChangeListener(HIGH_CONTRAST_PROPERTY, listener) }
  }

  /** Sends the features unless the app already has them; a new run of the app has none, so it passes [isForced]. */
  fun report(isForced: Boolean = false) {
    val current = probePlatform()
    if (!isForced && current == last) {
      return
    }
    last = current
    send(MessageType.ENVIRONMENT_CHANGED, current.toJson())
  }
}
