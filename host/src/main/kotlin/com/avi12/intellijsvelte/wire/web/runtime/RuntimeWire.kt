package com.avi12.intellijsvelte.wire.web.runtime

/** The member names of those messages that `Field` does not already have. */
internal object RuntimeField {
  const val IS_DEVELOPMENT = "isDevelopment"
  const val VENDOR = "vendor"
  const val IDE_SESSION = "ideSession"
  const val DATA_PATH = "dataPath"
  const val WATCH_ID = "watchId"
  const val THRESHOLD = "threshold"
  const val MODE = "mode"
  const val PAC_URL = "pacUrl"
  const val SERVER = "server"
  const val SCHEME = "scheme"
  const val HOST = "host"
  const val PORT = "port"
  const val BYPASS_LIST = "bypassList"
  const val ENABLED = "enabled"
  const val INSTALL_TYPE = "installType"
  const val CHANGE = "change"
  const val PLUGIN = "plugin"
}

/** Mirrors `ExtensionInstallType`, as far as the IDE's other plugins go. */
internal enum class InstallTypeName(
  val wireName: String
) {
  NORMAL("normal"),
  OTHER("other")
}

/** Mirrors `PluginChange`. */
internal enum class PluginChangeName(
  val wireName: String
) {
  INSTALLED("installed"),
  UNINSTALLED("uninstalled"),
  ENABLED("enabled"),
  DISABLED("disabled")
}

/** Mirrors `UserIdleState`. */
internal enum class IdleStateName(
  val wireName: String
) {
  ACTIVE("active"),
  IDLE("idle")
}

/** Mirrors `ProxyMode`. */
internal enum class ProxyModeName(
  val wireName: String
) {
  DIRECT("direct"),
  AUTO_DETECT("auto_detect"),
  PAC_SCRIPT("pac_script"),
  FIXED_SERVERS("fixed_servers")
}

/** Mirrors `ProxyScheme`. */
internal enum class ProxySchemeName(
  val wireName: String
) {
  HTTP("http"),
  SOCKS5("socks5")
}
