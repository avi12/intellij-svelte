package com.avi12.intellijsvelte.webview.page

/** A page served from this machine, as a development server serves it. */
private val LOOPBACK = Regex("""^http://(localhost|127\.0\.0\.1)(:\d+)?(/.*)?$""")

/**
 * Which of the [requested] media a page is given: the devices the app allowed ([allowed], as [MediaDevice.maskOf]
 * reads it), all of them or none, and only to a page served from [localOrigin] or from a server on this machine.
 * Zero means the request is refused.
 */
internal fun grantedMedia(
  requested: Int,
  allowed: Int,
  requestingUrl: String?,
  localOrigin: String
): Int {
  val isLocalPage = requestingUrl == localOrigin || requestingUrl?.startsWith("$localOrigin/") == true
  val isLoopbackPage = requestingUrl != null && LOOPBACK.matches(requestingUrl)
  val isTrustedPage = isLocalPage || isLoopbackPage
  val isAllowed = MediaDevice.isDeviceCapture(requested) && requested and allowed.inv() == 0
  return requested.takeIf { isAllowed && isTrustedPage } ?: 0
}
