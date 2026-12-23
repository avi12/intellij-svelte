package com.avi12.intellijsvelte.capabilities

/**
 * The project does not have [capability] (a name of `Capability`), which what was asked takes. Whatever the host runs
 * for the app may throw it: the reply names the capability, and the app's call rejects with its typed error. The
 * [message] is for the plugin's author, so it says what to do.
 */
internal class CapabilityUnavailableException(
  val capability: String,
  override val message: String,
  cause: Throwable? = null
) : IllegalStateException(message, cause)
