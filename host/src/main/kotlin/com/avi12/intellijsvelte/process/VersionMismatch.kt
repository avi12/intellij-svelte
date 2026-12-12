package com.avi12.intellijsvelte.process

/** Says why the app and the host cannot talk, and what to do: in a development run the IDE holds an older host. */
internal fun versionMismatch(
  appVersion: Int?,
  hostVersion: Int,
  isDevelopment: Boolean
): String {
  val cause =
    "The plugin's app speaks protocol version $appVersion, but the host in this IDE speaks version $hostVersion."
  if (isDevelopment) {
    return "$cause The IDE could not swap the host you just edited in live, so it still runs the old one. " +
      "Restart the IDE to run the app and the host from the same build."
  }
  return "$cause Rebuild the plugin with `intellij-svelte build` so both come from the same release."
}
