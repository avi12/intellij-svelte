package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.openapi.ui.popup.JBPopupListener
import com.intellij.openapi.ui.popup.LightweightWindowEvent
import com.intellij.openapi.wm.CustomStatusBarWidget
import com.intellij.openapi.wm.StatusBar
import com.intellij.ui.awt.RelativePoint
import com.intellij.ui.components.JBLabel
import com.intellij.util.ui.JBUI
import java.awt.Dimension
import java.awt.Point
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.Icon
import javax.swing.JComponent

/** The surface a widget's click opens its component in; `statusBarSurface` in `src/ide/status-bar.ts` spells it too. */
internal fun statusBarSurface(widgetId: String): String = "statusbar:$widgetId"

/**
 * A status bar widget the app fills: an icon, a text and a tooltip it changes whenever it likes (the label is
 * redrawn the moment the app says so, no polling). A click tells the app, or opens the app's component in a popup.
 */
internal class HostStatusBarWidget(
  private val project: Project,
  private val widgetId: String,
  private val hasSurface: Boolean
) : CustomStatusBarWidget {
  private val label = JBLabel()

  init {
    label.border =
      JBUI.CurrentTheme.StatusBar.Widget
        .border()
    label.addMouseListener(
      object : MouseAdapter() {
        override fun mouseReleased(event: MouseEvent) = click()
      }
    )
  }

  override fun ID(): String = widgetId

  override fun getComponent(): JComponent = label

  override fun install(statusBar: StatusBar) {
    val states = project.service<StatusBarWidgetStates>()
    states.show(widgetId, this) { state ->
      ApplicationManager.getApplication().invokeLater({ draw(state) }, project.disposed)
    }
    draw(states.stateOf(widgetId))
  }

  override fun dispose() = Unit

  private fun draw(state: WidgetState) {
    label.text = state.text.orEmpty()
    label.icon = state.icon?.let(::iconOf)
    label.toolTipText = state.tooltip
    label.isVisible = state.isVisible
  }

  private fun iconOf(name: String): Icon? {
    val isIdeIcon = name.startsWith(IDE_ICON_PREFIX)
    return if (isIdeIcon) {
      IconSources.named(name)
    } else {
      IconSources.file(name)
    }
  }

  private fun click() {
    val host = project.service<HostService>()
    host.send(MessageType.STATUS_BAR_WIDGET_CLICKED, jsonObject(Field.WIDGET_ID to widgetId.toJson()))
    if (hasSurface) {
      openPopup(host)
    }
  }

  private fun openPopup(host: HostService) {
    val surface = statusBarSurface(widgetId)
    val content = host.surfaces.open(surface).component
    content.preferredSize = Dimension(JBUI.scale(POPUP_WIDTH), JBUI.scale(POPUP_HEIGHT))
    val popup =
      JBPopupFactory
        .getInstance()
        .createComponentPopupBuilder(content, content)
        .setRequestFocus(true)
        .setResizable(true)
        .setCancelOnClickOutside(true)
        .createPopup()
    popup.addListener(
      object : JBPopupListener {
        override fun onClosed(event: LightweightWindowEvent) = host.surfaces.close(surface)
      }
    )
    popup.show(RelativePoint(label, Point(0, -content.preferredSize.height)))
  }

  private companion object {
    const val IDE_ICON_PREFIX = "AllIcons."
    const val POPUP_WIDTH = 360
    const val POPUP_HEIGHT = 240
  }
}
