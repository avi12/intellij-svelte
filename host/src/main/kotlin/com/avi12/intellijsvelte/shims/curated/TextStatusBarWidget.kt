package com.avi12.intellijsvelte.shims.curated

import com.avi12.intellijsvelte.shims.ExtensionCall
import com.avi12.intellijsvelte.shims.ValueKind
import com.avi12.intellijsvelte.shims.Waiting
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.StatusBar
import com.intellij.openapi.wm.StatusBarWidget
import com.intellij.util.Consumer
import com.intellij.util.concurrency.AppExecutorUtil
import java.awt.Component
import java.awt.event.MouseEvent
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * A status bar widget whose text and tooltip come from the extension's `widgetText` and `widgetTooltip`. The bar
 * reads them on the UI thread, so they are answered from the last answer of the app, which is asked again every
 * [REFRESH_SECONDS] seconds while the widget is installed.
 */
internal class TextStatusBarWidget(
  private val project: Project,
  private val widgetId: String,
  private val extensionId: String
) : StatusBarWidget,
  StatusBarWidget.TextPresentation {
  private var refresh: ScheduledFuture<*>? = null

  override fun ID(): String = widgetId

  override fun getPresentation(): StatusBarWidget.WidgetPresentation = this

  override fun install(statusBar: StatusBar) {
    val scheduler = AppExecutorUtil.getAppScheduledExecutorService()
    refresh =
      scheduler.scheduleWithFixedDelay(
        { ApplicationManager.getApplication().invokeLater({ statusBar.updateWidget(widgetId) }, project.disposed) },
        REFRESH_SECONDS,
        REFRESH_SECONDS,
        TimeUnit.SECONDS
      )
  }

  override fun dispose() {
    refresh?.cancel(false)
  }

  override fun getText(): String = ask("widgetText").orEmpty()

  override fun getTooltipText(): String? = ask("widgetTooltip")

  override fun getAlignment(): Float = Component.CENTER_ALIGNMENT

  override fun getClickConsumer(): Consumer<MouseEvent>? = null

  private fun ask(method: String): String? =
    ExtensionCall.ask(extensionId, method, listOf(project), Waiting.cached(), ValueKind.TEXT)

  private companion object {
    const val REFRESH_SECONDS = 2L
  }
}
