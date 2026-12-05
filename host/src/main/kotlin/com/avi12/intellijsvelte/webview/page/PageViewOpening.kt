package com.avi12.intellijsvelte.webview.page

/** Why a web view shows no page; `wire` is the value of `WebViewUnavailableReason` the app hears. */
internal enum class UnavailableReason(
  val wire: String,
  val description: String
) {
  NO_BROWSER(
    "noBrowser",
    "This IDE has no built-in browser (JCEF), so web views cannot be shown here. WebStorm and IntelliJ IDEA have one"
  ),
  BROWSER_DISABLED("browserDisabled", "This IDE runs with its browser (JCEF) off, so web views cannot be shown here"),
  FAILED("failed", "The IDE's browser could not be started")
}

/** The page view somebody wants: what hears it, what runs in its pages first, and whether anybody sees it. */
internal data class PageViewRequest(
  val onSignal: (PageSignal) -> Unit,
  val pageScript: String = "",
  val isHidden: Boolean = false
)

/** The one way to ask for a browser: it answers in an IDE without one too. */
internal fun requestPageView(request: PageViewRequest): PageViewOpening =
  runCatching { openPageView(request) }.getOrElse(PageViewOpening::refused)

/** What asking for a browser gave: a page, or the reason there is none. */
internal sealed interface PageViewOpening {
  data class Opened(
    val view: PageView
  ) : PageViewOpening

  data class Unavailable(
    val reason: UnavailableReason,
    val message: String = reason.description
  ) : PageViewOpening

  companion object {
    /** A class of the browser that is not there is a [LinkageError]; anything else failed while starting it. */
    fun refused(failure: Throwable): Unavailable {
      val isMissingBrowser = failure is LinkageError
      if (isMissingBrowser) {
        return Unavailable(UnavailableReason.NO_BROWSER)
      }
      val description = UnavailableReason.FAILED.description
      val message = failure.message?.let { "$description: $it" } ?: description
      return Unavailable(UnavailableReason.FAILED, message)
    }
  }
}
