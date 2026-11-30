package com.avi12.intellijsvelte.language

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.inlays.InlayController
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.components.service

/**
 * `refreshProviders`: the app says something its providers read has changed. Every answer kept for the kind is
 * stale from now on (the stamp of a cached answer carries the count), and the editors ask again.
 */
internal fun providerHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.REFRESH_PROVIDERS to { data ->
      val named = data.member(Field.KIND).stringOrNull()?.let(LanguageKind::named)
      (named?.let(::listOf) ?: LanguageKind.entries).forEach(LanguageKind::refresh)
      context.project.service<InlayController>().refreshAll()
      DaemonCodeAnalyzer.getInstance(context.project).restart("the app refreshed its providers")
      JsonNull
    }
  )
