package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.web.runtime.ProxyModeName
import com.avi12.intellijsvelte.wire.web.runtime.ProxySchemeName
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.util.net.ProxyConfiguration
import com.intellij.util.net.ProxySettings

/** The proxy of the IDE's HTTP settings, without its credentials. */
internal fun readProxy(): JsonValue =
  when (val configuration = ProxySettings.getInstance().getProxyConfiguration()) {
    is ProxyConfiguration.AutoDetectProxy -> {
      proxyAnswer(ProxyModeName.AUTO_DETECT)
    }

    is ProxyConfiguration.ProxyAutoConfiguration -> {
      proxyAnswer(ProxyModeName.PAC_SCRIPT, pacUrl = configuration.pacUrl.toString())
    }

    is ProxyConfiguration.StaticProxyConfiguration -> {
      proxyAnswer(ProxyModeName.FIXED_SERVERS, server = serverOf(configuration))
    }

    else -> {
      proxyAnswer(ProxyModeName.DIRECT)
    }
  }

private fun proxyAnswer(
  mode: ProxyModeName,
  pacUrl: String? = null,
  server: JsonValue = JsonNull
): JsonValue =
  jsonObject(
    RuntimeField.MODE to mode.wireName.toJson(),
    RuntimeField.PAC_URL to pacUrl.toJson(),
    RuntimeField.SERVER to server
  )

private fun serverOf(configuration: ProxyConfiguration.StaticProxyConfiguration): JsonValue {
  val isSocks = configuration.protocol == ProxyConfiguration.ProxyProtocol.SOCKS
  val scheme =
    if (isSocks) {
      ProxySchemeName.SOCKS5
    } else {
      ProxySchemeName.HTTP
    }
  return jsonObject(
    RuntimeField.SCHEME to scheme.wireName.toJson(),
    RuntimeField.HOST to configuration.host.toJson(),
    RuntimeField.PORT to configuration.port.toJson(),
    RuntimeField.BYPASS_LIST to JsonArray(bypassList(configuration.exceptions).map { it.toJson() })
  )
}
