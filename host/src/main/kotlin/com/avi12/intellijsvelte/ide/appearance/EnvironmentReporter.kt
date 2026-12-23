package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.DynamicBundle
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationActivationListener
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.IdeFrame
import com.intellij.ui.scale.JBUIScale
import java.awt.Dimension
import java.awt.GraphicsEnvironment
import java.awt.MouseInfo
import java.awt.Toolkit
import java.beans.PropertyChangeListener
import kotlin.math.roundToInt

private const val HIGH_CONTRAST_PROPERTY = "win.highContrast.on"
private const val HIGH_CONTRAST_THEME = "high contrast"

/** Asks the platform what a stylesheet's `@media` can know. Each probe that fails is a fact the platform cannot give. */
private fun probePlatform(): EnvironmentFeatures {
  val toolkit = Toolkit.getDefaultToolkit()
  return EnvironmentFeatures.of(
    PlatformFacts(
      isSystemHighContrast = toolkit.getDesktopProperty(HIGH_CONTRAST_PROPERTY) as? Boolean,
      isHighContrastTheme = IdeAppearance.themeName.contains(HIGH_CONTRAST_THEME, ignoreCase = true),
      isMotionReduced = isSystemMotionReduced(),
      mouseButtons = runCatching { MouseInfo.getNumberOfButtons() }.getOrNull(),
      scale = JBUIScale.sysScale().toDouble(),
      displayBitDepth = displayBitDepth(),
      locale = DynamicBundle.getLocale().toLanguageTag(),
      systemColors = SystemColor.inTheme(),
      fonts = FontMeasures.ofIde(),
      isColorInverted = isSystemColorInverted(),
      isTransparencyReduced = isSystemTransparencyReduced(),
      screen = screenSize()
    )
  )
}

private fun displayBitDepth(): Int? =
  runCatching {
    val device = GraphicsEnvironment.getLocalGraphicsEnvironment().defaultScreenDevice
    device.displayMode.bitDepth
  }.getOrNull()

// In CSS pixels, as the sizes of the surfaces are reported
private fun screenSize(): Dimension? =
  runCatching {
    val bounds =
      GraphicsEnvironment
        .getLocalGraphicsEnvironment()
        .defaultScreenDevice.defaultConfiguration.bounds
    val scale = JBUIScale.scale(1f)
    Dimension((bounds.width / scale).roundToInt(), (bounds.height / scale).roundToInt())
  }.getOrNull()

/** Tells the app the media features of the IDE on connect and whenever what the system asks for changes. */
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
    // Windows' animation switch raises no Java event, and is flipped while the IDE is in the background
    ApplicationManager.getApplication().messageBus.connect(parent).subscribe(
      ApplicationActivationListener.TOPIC,
      object : ApplicationActivationListener {
        override fun applicationActivated(ideFrame: IdeFrame) = report()
      }
    )
  }

  /** Sends the features unless the app already has them; a new run of the app has none, so it passes [isForced]. */
  fun report(isForced: Boolean = false) {
    val current = probePlatform()
    val isAlreadySent = !isForced && current == last
    if (isAlreadySent) {
      return
    }
    last = current
    send(MessageType.ENVIRONMENT_CHANGED, current.toJson())
  }
}
