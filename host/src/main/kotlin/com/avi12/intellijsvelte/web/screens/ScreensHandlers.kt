package com.avi12.intellijsvelte.web.screens

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.ScreensMessage
import com.avi12.intellijsvelte.wire.web.windows.ScreensField
import com.intellij.openapi.application.EDT
import com.intellij.openapi.wm.WindowManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.awt.GraphicsDevice
import java.awt.GraphicsEnvironment
import java.awt.Toolkit

private fun describe(
  device: GraphicsDevice,
  isPrimary: Boolean
): JsonValue {
  val configuration = device.defaultConfiguration
  val bounds = configuration.bounds
  val insets = Toolkit.getDefaultToolkit().getScreenInsets(configuration)
  return jsonObject(
    Field.LABEL to device.iDstring.toJson(),
    ScreensField.LEFT to bounds.x.toJson(),
    ScreensField.TOP to bounds.y.toJson(),
    Field.WIDTH to bounds.width.toJson(),
    Field.HEIGHT to bounds.height.toJson(),
    ScreensField.AVAIL_LEFT to (bounds.x + insets.left).toJson(),
    ScreensField.AVAIL_TOP to (bounds.y + insets.top).toJson(),
    ScreensField.AVAIL_WIDTH to (bounds.width - insets.left - insets.right).toJson(),
    ScreensField.AVAIL_HEIGHT to (bounds.height - insets.top - insets.bottom).toJson(),
    ScreensField.COLOR_DEPTH to configuration.colorModel.pixelSize.toJson(),
    ScreensField.DEVICE_PIXEL_RATIO to JsonNumber(configuration.defaultTransform.scaleX),
    ScreensField.IS_PRIMARY to isPrimary.toJson()
  )
}

/** The message of getScreenDetails. Nothing is held between calls, so there is nothing to release. */
internal fun IdeContext.screensHandlers(): Map<String, IdeHandler> =
  mapOf(
    ScreensMessage.READ_SCREENS to {
      withContext(Dispatchers.EDT) {
        val environment = GraphicsEnvironment.getLocalGraphicsEnvironment()
        val devices = environment.screenDevices
        val primary = environment.defaultScreenDevice
        val window = WindowManager.getInstance().getFrame(project)
        val current = window?.graphicsConfiguration?.device ?: primary
        jsonObject(
          ScreensField.SCREENS to JsonArray(devices.map { describe(it, it == primary) }),
          ScreensField.CURRENT_INDEX to devices.indexOf(current).coerceAtLeast(0).toJson()
        )
      }
    }
  )
