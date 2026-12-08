package com.avi12.intellijsvelte.secrets

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.credentialStore.CredentialAttributes
import com.intellij.credentialStore.generateServiceName
import com.intellij.ide.passwordSafe.PasswordSafe
import com.intellij.ide.plugins.cl.PluginAwareClassLoader

private const val SUBSYSTEM = PRODUCT_NAME

/** The id of the plugin this host was built into, from the class loader the IDE gave it. */
internal val hostPluginId: String by lazy {
  val loader = SecretStore::class.java.classLoader as? PluginAwareClassLoader
  loader?.pluginId?.idString ?: error("The host is not running as a plugin")
}

/** The plugin's name as the user reads it; read each time, since a development run may rename the plugin. */
internal val hostPluginName: String
  get() {
    val loader = SecretStore::class.java.classLoader as? PluginAwareClassLoader
    return loader?.pluginDescriptor?.name ?: hostPluginId
  }

/**
 * The name a secret has in the IDE's password store: the plugin's id is part of it, so two plugins built on this
 * host never read each other's secrets under the same key.
 */
internal fun secretServiceName(
  pluginId: String,
  key: String
): String = generateServiceName("$SUBSYSTEM $pluginId", key)

/** Reads and writes the password store. It may ask the system keychain, so it is never called on the UI thread. */
private object SecretStore {
  private fun attributesOf(key: String): CredentialAttributes =
    CredentialAttributes(secretServiceName(hostPluginId, key))

  suspend fun read(key: String): String? = blocking { PasswordSafe.instance.getPassword(attributesOf(key)) }

  suspend fun write(
    key: String,
    value: String?
  ) = blocking { PasswordSafe.instance.setPassword(attributesOf(key), value) }
}

/**
 * Secrets in the IDE's password store. A value is only ever handed to the store or back to the app: no message
 * here, failure included, repeats it, so it reaches no log.
 */
internal fun secretHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.READ_SECRET to { data -> SecretStore.read(data.requireString(Field.KEY)).toJson() },
    MessageType.WRITE_SECRET to { data ->
      val value: JsonValue = data.member(Field.VALUE)
      SecretStore.write(data.requireString(Field.KEY), value.stringOrNull())
      JsonNull
    }
  )
