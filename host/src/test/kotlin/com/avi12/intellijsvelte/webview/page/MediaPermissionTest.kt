package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val ORIGIN = "https://plugin.localhost"
private const val MICROPHONE = 1
private const val CAMERA = 2
private const val SCREEN = 8

class MediaPermissionTest {
  private fun granted(
    requested: Int = MICROPHONE,
    allowed: Int = MICROPHONE,
    url: String = "$ORIGIN/index.html"
  ) = grantedMedia(requested = requested, allowed = allowed, requestingUrl = url, localOrigin = ORIGIN)

  private fun mask(allow: String) = MediaDevice.maskOf(JsonReader(allow).readDocument())

  @Test
  fun `a local page the app allowed gets the microphone`() = assertEquals(MICROPHONE, granted())

  @Test
  fun `a local page the app allowed gets the camera, and both when it asks for both`() {
    assertEquals(CAMERA, granted(requested = CAMERA, allowed = CAMERA))
    assertEquals(MICROPHONE or CAMERA, granted(requested = MICROPHONE or CAMERA, allowed = MICROPHONE or CAMERA))
  }

  @Test
  fun `anything else is refused`() {
    assertEquals(0, granted(allowed = 0))
    assertEquals(0, granted(requested = CAMERA, allowed = MICROPHONE))
    assertEquals(0, granted(requested = MICROPHONE or CAMERA, allowed = MICROPHONE))
    assertEquals(0, granted(requested = SCREEN, allowed = SCREEN or MICROPHONE or CAMERA))
    assertEquals(0, granted(requested = 0, allowed = MICROPHONE))
    assertEquals(0, granted(url = "https://plugin.localhost.example.com/"))
  }

  @Test
  fun `a development server on this machine may use the devices`() {
    assertEquals(MICROPHONE, granted(url = "http://localhost:5199/chat/index.html"))
    assertEquals(0, granted(url = "http://localhost.example.com/"))
  }

  @Test
  fun `allow reads one name, several in one text, or a list`() {
    assertEquals(MICROPHONE, mask("\"microphone\""))
    assertEquals(MICROPHONE or CAMERA, mask("\"camera microphone\""))
    assertEquals(CAMERA, mask("[\"camera\"]"))
    assertEquals(0, mask("\"geolocation\""))
    assertEquals(0, mask("null"))
  }
}
