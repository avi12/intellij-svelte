package com.avi12.intellijsvelte.webview.page

/**
 * The host built against an IDE with no browser (JCEF), such as Android Studio; `src/jcef` holds the other build's. A
 * value rather than a function, so what it never reads needs no name.
 */
internal val openPageView: (PageViewRequest) -> PageViewOpening =
  { _ -> PageViewOpening.Unavailable(UnavailableReason.NO_BROWSER) }
