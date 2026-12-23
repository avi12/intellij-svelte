package com.avi12.intellijsvelte.banners

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.EditorNotificationPanel
import com.intellij.ui.EditorNotificationProvider
import com.intellij.ui.components.panels.VerticalLayout
import java.util.function.Function
import javax.swing.JComponent
import javax.swing.JPanel

/** The banners of the app's providers over a file's editors, one under the other. */
class HostBannerProvider :
  EditorNotificationProvider,
  HostExtension {
  override fun collectNotificationData(
    project: Project,
    file: VirtualFile
  ): Function<in FileEditor, out JComponent?>? {
    if (LanguageKind.BANNER.covering(project, file.path).isEmpty()) {
      return null
    }
    val document = FileDocumentManager.getInstance().getDocument(file) ?: return null
    val banners = project.service<BannerController>().bannersOf(file, document)
    if (banners.isEmpty()) {
      return null
    }
    return Function { editor ->
      JPanel(VerticalLayout(0)).apply {
        banners.forEach { add(panelOf(project, file, editor, it)) }
      }
    }
  }

  private fun panelOf(
    project: Project,
    file: VirtualFile,
    editor: FileEditor,
    shown: ShownBanner
  ): EditorNotificationPanel {
    val banner = shown.banner
    val panel = EditorNotificationPanel(editor, statusOf(banner.status))
    panel.text = banner.message
    IconResolver.fromWire(banner.icon)?.let { panel.icon(it) }
    banner.actions.forEachIndexed { index, title ->
      panel.createActionLabel(title) { click(project, banner.id, index) }
    }
    if (banner.isDismissible) {
      panel.setCloseAction { project.service<BannerController>().dismiss(file, shown) }
    }
    return panel
  }

  private fun click(
    project: Project,
    bannerId: String,
    actionIndex: Int
  ) {
    val data = JsonObject(linkedMapOf(Field.BANNER_ID to bannerId.toJson(), Field.ACTION_INDEX to actionIndex.toJson()))
    project.service<HostService>().send(MessageType.BANNER_ACTION_CLICKED, data)
  }

  private fun statusOf(status: BannerStatus): EditorNotificationPanel.Status =
    when (status) {
      BannerStatus.INFO -> EditorNotificationPanel.Status.Info
      BannerStatus.SUCCESS -> EditorNotificationPanel.Status.Success
      BannerStatus.WARNING -> EditorNotificationPanel.Status.Warning
      BannerStatus.ERROR -> EditorNotificationPanel.Status.Error
      BannerStatus.PROMO -> EditorNotificationPanel.Status.Promo
    }
}
