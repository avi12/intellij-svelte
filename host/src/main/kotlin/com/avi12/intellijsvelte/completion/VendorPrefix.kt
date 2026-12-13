package com.avi12.intellijsvelte.completion

/**
 * The vendor prefixes of a CSS value (`-webkit-grab`). The list is the one of `VENDOR_PREFIXES` in
 * `src/css/previews/drawings/vendor.ts`; `vendor.test.ts` fails when the two differ.
 */
internal object VendorPrefix {
  val all = listOf("-webkit-", "-moz-", "-ms-", "-o-")

  /** The value without its vendor prefix, or the value itself when it has none. */
  fun strip(value: String): String {
    val prefix = all.firstOrNull { value.startsWith(it) } ?: return value
    return value.removePrefix(prefix)
  }
}
