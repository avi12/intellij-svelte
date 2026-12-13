package com.avi12.intellijsvelte.language.providers

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.askProvidersAgain
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service

/**
 * `refreshProviders`: the app says something its providers read has changed. Every answer kept for the kind (for the
 * one provider, when it names one) is stale from now on (the stamp of a cached answer carries the count), and the
 * editors ask again.
 */
internal fun providerHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.REFRESH_PROVIDERS to { data ->
      val named = data.member(Field.KIND).stringOrNull()?.let(LanguageKind::named)
      val provider = data.member(Field.PROVIDER).stringOrNull()
      askProvidersAgain(context.project, named?.let(::listOf) ?: LanguageKind.entries, provider)
      context.project.service<ProviderChanges>().changed()
      JsonNull
    }
  )
