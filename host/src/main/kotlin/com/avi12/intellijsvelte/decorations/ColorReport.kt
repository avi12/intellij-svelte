package com.avi12.intellijsvelte.decorations

import com.avi12.intellijsvelte.workspace.hexOf
import com.intellij.openapi.diagnostic.Logger
import java.awt.Color
import java.util.concurrent.ConcurrentHashMap

/** What a colour expression came to under one look of the IDE, for the log line that tells a wrong colour from a stale one. */
internal data class ColorOutcome(
  val expression: String,
  val color: Color?,
  val isDark: Boolean,
  val schemeName: String,
  val background: Color?,
  val accent: Color?
) {
  /** Which look this outcome is for: the same expression is reported again only when this changes. */
  val key: String get() = "$expression|$isDark|$schemeName"

  fun line(): String {
    fun hex(color: Color?) = color?.let(::hexOf) ?: "none"
    return "highlight colour $expression -> ${hex(color)} " +
      "(dark=$isDark, scheme=$schemeName, background=${hex(background)}, accent=${hex(accent)})"
  }
}

/** Writes one INFO line to idea.log the first time an expression is worked out under a look of the IDE. */
internal object ColorReport {
  private val log = Logger.getInstance(ColorReport::class.java)
  private val reported = ConcurrentHashMap.newKeySet<String>()

  fun resolved(outcome: ColorOutcome) {
    val isUnresolved = outcome.color == null
    if (isUnresolved) {
      log.warn(outcome.line())
    } else if (reported.add(outcome.key)) {
      log.info(outcome.line())
    }
  }

  fun failed(
    expression: String,
    reason: String
  ) {
    log.warn("highlight colour $expression is not usable: $reason")
  }
}
