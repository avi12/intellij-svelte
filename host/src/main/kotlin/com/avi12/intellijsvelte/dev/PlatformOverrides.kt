package com.avi12.intellijsvelte.dev

import java.lang.reflect.Method
import java.nio.file.Path

private const val RUNTIME = "com.avi12.intellijsvelte.dev.hot.HotOverrides"
private const val SYNC = "sync"

/**
 * The methods the platform calls that a class of the plugin gained: `dev` lists them in the exchange folder and the
 * development runtime (`dev/hot`, compiled into development runs alone) makes the platform ask for them.
 */
internal class PlatformOverrides private constructor(
  private val sync: Method
) {
  /** Reads what `dev` wrote since the last time. */
  fun invoke(exchange: Path) {
    runCatching { sync.invoke(null, exchange) }
  }

  companion object {
    /** The reader, in a development run; none in a built plugin, which has no runtime to ask. */
    fun find(loader: ClassLoader): PlatformOverrides? {
      val type = runCatching { Class.forName(RUNTIME, false, loader) }.getOrNull() ?: return null
      return PlatformOverrides(type.getMethod(SYNC, Path::class.java))
    }
  }
}
