package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.runtime.InstallTypeName
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.ide.plugins.PluginManagerCore
import com.intellij.openapi.util.text.StringUtil

/** One plugin in `chrome.management.ExtensionInfo`'s shape. */
internal fun pluginJson(plugin: IdeaPluginDescriptor): JsonObject {
  val installType =
    when {
      plugin.isBundled -> InstallTypeName.OTHER
      else -> InstallTypeName.NORMAL
    }
  return jsonObject(
    Field.ID to plugin.pluginId.idString.toJson(),
    Field.NAME to plugin.name.orEmpty().toJson(),
    Field.VERSION to plugin.version.orEmpty().toJson(),
    Field.DESCRIPTION to StringUtil.removeHtmlTags(plugin.description.orEmpty()).trim().toJson(),
    RuntimeField.VENDOR to plugin.vendor.orEmpty().toJson(),
    RuntimeField.ENABLED to (!PluginManagerCore.isDisabled(plugin.pluginId)).toJson(),
    RuntimeField.INSTALL_TYPE to installType.wireName.toJson()
  )
}
