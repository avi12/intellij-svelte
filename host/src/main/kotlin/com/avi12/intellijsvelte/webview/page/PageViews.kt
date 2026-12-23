package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.capabilities.CapabilitySource
import com.avi12.intellijsvelte.capabilities.CapabilityUnavailableException
import com.avi12.intellijsvelte.capabilities.ProjectCapabilities
import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project

/** What an IDE that ships without a browser says instead of a page. */
internal const val NO_BROWSER =
  "This IDE has no built-in browser (JCEF), so web views cannot be shown here. WebStorm and IntelliJ IDEA have one"

/** What an IDE that has a browser and runs with it turned off says. */
internal const val BROWSER_OFF = "This IDE runs with its browser (JCEF) off, so web views cannot be shown here"
private const val NOT_STARTED = "The IDE's browser could not be started"

/** The page view somebody wants: what hears it, what runs in its pages first, and whether anybody sees it. */
internal data class PageViewRequest(
  val onSignal: (PageSignal) -> Unit,
  val pageScript: String = "",
  val isHidden: Boolean = false
)

/**
 * What [failure] of the browser says. A class of it that is not there is a [LinkageError]: the plugin runs in an IDE
 * that lacks the browser it was built against. Anything else failed while starting the browser, which is there.
 */
internal fun browserFailure(failure: Throwable): IllegalStateException {
  val isMissingBrowser = failure is LinkageError
  if (isMissingBrowser) {
    return CapabilityUnavailableException(Capability.BROWSER, NO_BROWSER, failure)
  }
  return IllegalStateException(failure.message?.let { "$NOT_STARTED: $it" } ?: NOT_STARTED, failure)
}

/** The IDE's browser, which is there or not for as long as the IDE runs. */
internal fun browserSource(): CapabilitySource =
  CapabilitySource(
    Capability.BROWSER,
    whyMissing = { runCatching { whyNoBrowser() }.getOrElse { browserFailure(it).message } }
  )

/**
 * A browser for a page: the one way to get one, in an IDE that has none too. It fails naming the browser as what the
 * project lacks, or with why the one that is there did not start.
 */
internal fun openPageView(
  project: Project,
  request: PageViewRequest
): PageView {
  project.service<ProjectCapabilities>().require(Capability.BROWSER)
  return runCatching { startPageView(request) }.getOrElse { throw browserFailure(it) }
}
