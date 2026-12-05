package com.avi12.javamini

import org.apache.commons.text.WordUtils

/** What TypeScript calls as `Greeter.greet(name)`: `@JvmStatic` makes it a static of the class. */
object Greeter {
  /** A greeting for [name]. */
  @JvmStatic
  fun greet(name: String): String = "Hello, ${WordUtils.capitalizeFully(name)}"
}
