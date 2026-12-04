package com.avi12.intellijsvelte.licensing

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionUiKind
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.actionSystem.Presentation
import com.intellij.openapi.actionSystem.ex.ActionUtil
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.asContextElement
import com.intellij.ui.LicensingFacade
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private const val PRODUCT_CODE_KEY = "productCode"
private const val LICENSED = "licensed"
private const val UNLICENSED = "unlicensed"
private const val UNKNOWN = "unknown"

// The data keys and actions of the IDE's license dialog, as JetBrains' Marketplace sample names them
private const val PRODUCT_CODE_DATA = "register.product-descriptor.code"
private const val MESSAGE_DATA = "register.message"
private val REGISTER_ACTIONS = listOf("RegisterPlugins", "Register")

private fun productCode(): String =
  HostSettings.valueOf(PRODUCT_CODE_KEY)
    ?: error("The plugin has no product code: set declarative.productDescriptor in intellij-svelte.config.ts")

private fun licenseAnswer(): JsonValue {
  val code = productCode()
  val facade = LicensingFacade.getInstance()
  val state =
    when {
      facade == null -> UNKNOWN
      facade.getConfirmationStamp(code)?.let(LicenseStamp(JetBrainsAuthority)::isValid) == true -> LICENSED
      else -> UNLICENSED
    }
  val expiresAt = facade?.getExpirationDate(code)?.time
  return jsonObject(
    Field.STATE to state.toJson(),
    Field.EXPIRES_AT to (expiresAt?.let { JsonNumber(it.toDouble()) } ?: JsonNull)
  )
}

private fun showRegistration(message: String?) {
  val code = productCode()
  val actions = ActionManager.getInstance()
  val register =
    REGISTER_ACTIONS.firstNotNullOfOrNull(actions::getAction) ?: error("This IDE has no license dialog")
  val data =
    DataContext { key ->
      when (key) {
        PRODUCT_CODE_DATA -> code
        MESSAGE_DATA -> message
        else -> null
      }
    }
  val event = AnActionEvent.createEvent(data, Presentation(), "", ActionUiKind.NONE, null)
  ActionUtil.performAction(register, event)
}

/** The Marketplace license of the plugin. */
internal fun licensingHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.GET_LICENSE to { _ -> licenseAnswer() },
    MessageType.REQUEST_LICENSE to { data ->
      val message = data.member(Field.MESSAGE).stringOrNull()
      withContext(Dispatchers.EDT + ModalityState.nonModal().asContextElement()) { showRegistration(message) }
      JsonNull
    }
  )
