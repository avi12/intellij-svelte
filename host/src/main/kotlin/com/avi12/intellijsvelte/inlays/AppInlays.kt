package com.avi12.intellijsvelte.inlays

private val PACKAGE_PREFIX = "${AppInlays::class.java.packageName}."

/** Which editor inlays are the app's. */
internal object AppInlays {
  /**
   * Whether [renderer] draws one of the app's inlays. A development run gives a reshaped class a new name, so an
   * inlay drawn before a swap implements an older interface and `is` misses it; its package says whose it is.
   */
  fun isOwn(renderer: Any?): Boolean = renderer != null && renderer.javaClass.name.startsWith(PACKAGE_PREFIX)
}
