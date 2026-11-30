package com.avi12.intellijsvelte.webview.page

/** CEF's bit for the microphone in a media access request. */
private const val AUDIO_CAPTURE = 1

/** A page served from this machine, as a development server serves it. */
private val LOOPBACK = Regex("""^http://(localhost|127\.0\.0\.1)(:\d+)?(/.*)?$""")

/**
 * Which of the [requested] media a page is given: the microphone alone, only when the app allowed it, and only to a
 * page served from [localOrigin] or from a server on this machine. Zero means the request is refused.
 */
internal fun grantedMedia(
  requested: Int,
  isMicrophoneAllowed: Boolean,
  requestingUrl: String?,
  localOrigin: String
): Int {
  val isLocalPage = requestingUrl == localOrigin || requestingUrl?.startsWith("$localOrigin/") == true
  val isAudioOnly = requested == AUDIO_CAPTURE
  val isLoopbackPage = requestingUrl != null && LOOPBACK.matches(requestingUrl)
  val isTrustedPage = isLocalPage || isLoopbackPage
  val isGranted = isMicrophoneAllowed && isTrustedPage && isAudioOnly
  return AUDIO_CAPTURE.takeIf { isGranted } ?: 0
}
