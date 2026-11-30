package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.dev.resources.DevResources
import java.util.Properties
import kotlin.reflect.KProperty

/**
 * What the build of a plugin sets for this host, read from `intellij-svelte.properties` beside the classes; in a
 * development run from the host project on disk, read again when `dev` applies an edit of it.
 */
internal object HostSettings {
  private const val RESOURCE = "/intellij-svelte.properties"
  private const val NOTIFICATION_GROUP = "notificationGroup"
  private const val STICKY_NOTIFICATION_GROUP = "notificationGroupSticky"

  private val bundled: Properties by lazy {
    val loaded = Properties()
    HostSettings::class.java.getResourceAsStream(RESOURCE)?.use(loaded::load)
    loaded
  }

  private val properties: Properties get() = DevResources.settings() ?: bundled

  /** The value an entrypoint kind wrote under its own key, or null for a plugin with no entrypoint of that kind. */
  fun valueOf(key: String): String? = properties.getProperty(key)

  val notificationGroup: String
    get() = properties.getProperty(NOTIFICATION_GROUP) ?: error("$RESOURCE does not set $NOTIFICATION_GROUP")

  /** The group whose balloons stay until the user dismisses them. */
  val stickyNotificationGroup: String
    get() =
      properties.getProperty(STICKY_NOTIFICATION_GROUP)
        ?: error("$RESOURCE does not set $STICKY_NOTIFICATION_GROUP")

  /** A value parsed from the settings: computed once, and again after a development run reads them anew. */
  fun <Value> derived(compute: () -> Value): DerivedSetting<Value> = DerivedSetting(compute)
}

/** The delegate of `HostSettings.derived`, to use in place of `by lazy` for anything read from the settings. */
internal class DerivedSetting<Value>(
  private val compute: () -> Value
) {
  @Volatile private var cached: Pair<Int, Value>? = null

  operator fun getValue(
    owner: Any?,
    property: KProperty<*>
  ): Value {
    val generation = DevResources.settingsGeneration()
    cached?.takeIf { it.first == generation }?.let { return it.second }
    return compute().also { cached = generation to it }
  }
}
