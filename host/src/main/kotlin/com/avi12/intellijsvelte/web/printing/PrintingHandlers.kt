package com.avi12.intellijsvelte.web.printing

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.PrintingMessage
import com.avi12.intellijsvelte.wire.web.windows.PrintingField
import com.avi12.intellijsvelte.wire.web.windows.PrintingValue
import com.intellij.openapi.application.EDT
import com.intellij.openapi.ui.Messages
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Base64
import java.util.UUID
import javax.print.PrintService
import javax.print.PrintServiceLookup
import javax.print.SimpleDoc

private const val DIALOG_TITLE = "Print"

/** The messages of chrome.printing. Nothing is held between them, so there is nothing to release. */
internal fun IdeContext.printingHandlers(): Map<String, IdeHandler> =
  mapOf(
    PrintingMessage.LIST_PRINTERS to { _ -> blocking { listPrinters() } },
    PrintingMessage.SUBMIT_PRINT_JOB to { data -> submit(data) }
  )

private fun printServices(): List<PrintService> = PrintServiceLookup.lookupPrintServices(null, null).toList()

private fun listPrinters(): JsonValue {
  val defaultName = PrintServiceLookup.lookupDefaultPrintService()?.name
  return JsonArray(
    printServices().map { service ->
      jsonObject(
        Field.ID to service.name.toJson(),
        Field.NAME to service.name.toJson(),
        PrintingField.DESCRIPTION to "".toJson(),
        PrintingField.URI to "".toJson(),
        PrintingField.SOURCE to PrintingValue.USER_SOURCE.toJson(),
        PrintingField.IS_DEFAULT to (service.name == defaultName).toJson(),
        PrintingField.RECENTLY_USED_RANK to JsonNull
      )
    }
  )
}

private fun answer(
  status: String,
  jobId: String? = null,
  failure: String? = null
): JsonValue =
  jsonObject(
    Field.STATUS to status.toJson(),
    PrintingField.JOB_ID to jobId.toJson(),
    Field.FAILURE to failure.toJson()
  )

private fun refused(reason: String): JsonValue = answer(PrintingValue.USER_REJECTED, failure = reason)

/** Sends one job to a printer, once the user agrees: a page of paper cannot be taken back. */
private suspend fun IdeContext.submit(data: JsonValue): JsonValue {
  val printerId = data.requireString(PrintingField.PRINTER_ID)
  val contentType = data.requireString(PrintingField.CONTENT_TYPE)
  val service =
    blocking { printServices().firstOrNull { it.name == printerId } }
      ?: return refused("No printer has the id '$printerId'")
  val content =
    PrintContent.entries
      .firstOrNull { it.contentType == contentType }
      ?.takeIf { blocking { service.isDocFlavorSupported(it.flavor) } }
      ?: return refused("The driver of '$printerId' does not print $contentType; send image/png or image/jpeg")
  val copies = data.requireInt(PrintingField.COPIES)
  val title = data.requireString(Field.TITLE)
  val question = "Print \"$title\" on $printerId ($copies copies)?"
  val isAgreed =
    withContext(Dispatchers.EDT) {
      Messages.showYesNoDialog(project, question, DIALOG_TITLE, Messages.getQuestionIcon()) == Messages.YES
    }
  if (!isAgreed) {
    return answer(PrintingValue.USER_REJECTED)
  }
  return blocking {
    val bytes = Base64.getDecoder().decode(data.requireString(PrintingField.DOCUMENT))
    runCatching {
      service.createPrintJob().print(SimpleDoc(bytes, content.flavor, null), printAttributes(data, copies))
    }.fold(
      onSuccess = { answer(PrintingValue.OK, jobId = UUID.randomUUID().toString()) },
      onFailure = { refused("The printer refused the job: ${it.message}") }
    )
  }
}
