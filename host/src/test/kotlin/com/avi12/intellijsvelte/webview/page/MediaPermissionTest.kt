package com.avi12.intellijsvelte.webview.page

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val ORIGIN = "https://plugin.localhost"
private const val MICROPHONE = 1
private const val CAMERA = 2

class MediaPermissionTest {
  private fun granted(
    requested: Int = MICROPHONE,
    isAllowed: Boolean = true,
    url: String = "$ORIGIN/index.html"
  ) = grantedMedia(requested = requested, isMicrophoneAllowed = isAllowed, requestingUrl = url, localOrigin = ORIGIN)

  @Test
  fun `a local page the app allowed gets the microphone`() = assertEquals(MICROPHONE, granted())

  @Test
  fun `anything else is refused`() {
    assertEquals(0, granted(isAllowed = false))
    assertEquals(0, granted(requested = MICROPHONE or CAMERA))
    assertEquals(0, granted(url = "https://plugin.localhost.example.com/"))
  }

  @Test
  fun `a development server on this machine may use the microphone`() {
    assertEquals(MICROPHONE, granted(url = "http://localhost:5199/chat/index.html"))
    assertEquals(0, granted(url = "http://localhost.example.com/"))
  }
}
