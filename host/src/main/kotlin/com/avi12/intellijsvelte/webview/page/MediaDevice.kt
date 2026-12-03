package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty

/** The devices a web view's `allow` may name, each with CEF's bit for it in a media access request. */
internal enum class MediaDevice(
  val wireName: String,
  val bit: Int
) {
  MICROPHONE("microphone", 1),
  CAMERA("camera", 2);

  companion object {
    private val ALL = entries.fold(0) { mask, device -> mask or device.bit }

    /** Whether a request asks for these devices and nothing else (a screen or a tab is never given). */
    fun isDeviceCapture(requested: Int): Boolean = requested != 0 && requested and ALL.inv() == 0

    /** The bits of the devices an `allow` value names: `"camera"`, `"microphone camera"` or a list of them. */
    fun maskOf(allow: JsonValue): Int {
      val names = allow.stringOrNull()?.split(' ') ?: allow.stringsOrEmpty()
      return entries.filter { it.wireName in names }.fold(0) { mask, device -> mask or device.bit }
    }
  }
}
