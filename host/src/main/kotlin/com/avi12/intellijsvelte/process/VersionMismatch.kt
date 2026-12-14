package com.avi12.intellijsvelte.process

/** Says why the app and the host cannot talk, and what to do: in a development run `dev` swaps the new host in. */
internal fun versionMismatch(
  appVersion: Int?,
  hostVersion: Int,
  isDevelopment: Boolean
): String {
  val cause =
    "The plugin's app speaks protocol version $appVersion, but the host in this IDE speaks version $hostVersion."
  if (isDevelopment) {
    return "$cause `dev` holds the new app back until it has swapped in the host of its version, and starts it then. " +
      "If the host cannot be swapped in, `intellij-svelte problems` names the cause."
  }
  return "$cause Rebuild the plugin with `intellij-svelte build` so both come from the same release."
}
