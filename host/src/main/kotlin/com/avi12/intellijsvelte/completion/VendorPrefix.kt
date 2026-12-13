package com.avi12.intellijsvelte.completion

/**
 * The vendor prefixes of a CSS value (`-webkit-grab`). The list is the one of `VENDOR_PREFIXES` in
 * `src/css/previews/drawings/vendor.ts`; `vendor.test.ts` fails when the two differ.
 */
internal object VendorPrefix {
  val all = listOf("-webkit-", "-moz-", "-ms-", "-o-")

  /**
   * The `display` values of old Firefox's XUL layouts, whose prefix is no alias (`-moz-grid` is not `grid`). The list
   * is `XUL_DISPLAYS` in `vendor.ts`; `vendor.test.ts` fails when the two differ.
   */
  val notAliases =
    setOf(
      "-moz-deck",
      "-moz-grid",
      "-moz-grid-group",
      "-moz-grid-line",
      "-moz-groupbox",
      "-moz-inline-grid",
      "-moz-inline-stack",
      "-moz-marker",
      "-moz-popup",
      "-moz-stack"
    )

  /** The unprefixed twin whose picture a prefixed value shares: the value itself when it has none or is no alias. */
  fun twin(value: String): String {
    if (value in notAliases) {
      return value
    }
    return strip(value)
  }

  /** The value without its vendor prefix, or the value itself when it has none. */
  fun strip(value: String): String {
    val prefix = all.firstOrNull { value.startsWith(it) } ?: return value
    return value.removePrefix(prefix)
  }
}
