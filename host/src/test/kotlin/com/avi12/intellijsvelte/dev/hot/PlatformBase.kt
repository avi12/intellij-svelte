package com.avi12.intellijsvelte.dev.hot

/** Stands for a class of the platform: outside the plugin, called by name from inside the IDE. */
open class PlatformBase {
  open fun label(): String = "base"

  open fun shout(times: Int): String = label().repeat(times)

  open fun call(): String = "${label()}!"

  override fun toString(): String = "platform"
}
