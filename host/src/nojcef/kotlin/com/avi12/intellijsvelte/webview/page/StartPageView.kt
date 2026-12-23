package com.avi12.intellijsvelte.webview.page

/**
 * The host built against an IDE with no browser (JCEF), such as Android Studio; `src/jcef` holds the other build's.
 * Values rather than functions, so what they never read needs no name.
 */
internal val whyNoBrowser: () -> String? = { NO_BROWSER }

/** Never reached: [openPageView] asks whether there is a browser first. */
internal val startPageView: (PageViewRequest) -> PageView = { _ -> error(NO_BROWSER) }
