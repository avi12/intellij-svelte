package com.avi12.intellijsvelte.web.downloads

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.DownloadsField
import com.avi12.intellijsvelte.wire.web.DownloadsMessage
import com.intellij.ide.BrowserUtil
import com.intellij.ide.actions.RevealFileAction
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import com.intellij.openapi.fileChooser.FileChooserFactory
import com.intellij.openapi.fileChooser.FileSaverDescriptor
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.progress.Task
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.awt.Desktop
import java.nio.file.Files
import java.nio.file.Path
import java.util.concurrent.ConcurrentHashMap

private const val SAVE_TITLE = "Save As"

/**
 * The messages of chrome.downloads: transfers as background tasks of the IDE, its save dialog, and the system's
 * file manager. The app keeps the list of downloads; every transfer is abandoned when the app ends.
 */
internal fun IdeContext.downloadsHandlers(): Map<String, IdeHandler> {
  val transfers = ConcurrentHashMap<Int, Transfer>()
  project.service<SessionResources>().onEnd {
    transfers.values.forEach(Transfer::abandon)
    transfers.clear()
  }
  return mapOf(
    DownloadsMessage.START_TRANSFER to { data -> startTransfer(transfers, TransferRequest.from(data)) },
    DownloadsMessage.STOP_TRANSFER to { data ->
      transfers[data.requireInt(DownloadsField.TRANSFER_ID)]?.stop()
      JsonNull
    },
    DownloadsMessage.CHOOSE_DOWNLOAD_PATH to { data -> choosePath(Path.of(data.requireString(Field.PATH))) },
    DownloadsMessage.OPEN_DOWNLOAD to { data ->
      blocking { openWithSystem(Path.of(data.requireString(Field.PATH))) }
      JsonNull
    },
    DownloadsMessage.SHOW_DOWNLOAD to { data ->
      blocking { reveal(Path.of(data.requireString(Field.PATH))) }
      JsonNull
    }
  )
}

private fun IdeContext.startTransfer(
  transfers: ConcurrentHashMap<Int, Transfer>,
  request: TransferRequest
): JsonValue {
  val transfer = Transfer(request, send)
  transfers[request.transferId] = transfer
  val task =
    object : Task.Backgroundable(project, request.title, true) {
      override fun run(indicator: ProgressIndicator) {
        transfer.run(indicator)
        transfers.remove(request.transferId, transfer)
      }
    }
  ApplicationManager.getApplication().invokeLater({ ProgressManager.getInstance().run(task) }, project.disposed)
  return JsonNull
}

private suspend fun IdeContext.choosePath(suggested: Path): JsonValue =
  withContext(Dispatchers.EDT) {
    val descriptor = FileSaverDescriptor(SAVE_TITLE, "")
    val dialog = FileChooserFactory.getInstance().createSaveFileDialog(descriptor, project)
    dialog.save(suggested.parent, suggested.fileName.toString())?.file?.absolutePath
  }.toJson()

private fun openWithSystem(file: Path) {
  val canOpen = Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.OPEN)
  if (canOpen) {
    Desktop.getDesktop().open(file.toFile())
  } else {
    BrowserUtil.browse(file)
  }
}

private fun reveal(path: Path) {
  if (Files.isDirectory(path)) {
    RevealFileAction.openDirectory(path)
  } else {
    RevealFileAction.openFile(path)
  }
}
