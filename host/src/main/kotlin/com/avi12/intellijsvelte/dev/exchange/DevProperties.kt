package com.avi12.intellijsvelte.dev.exchange

import java.util.Properties

/**
 * What `intellij-svelte dev` says about its run: a file in the plugin's jar, else a system property of the IDE
 * (`src/pipeline/host/host-contract.ts`). The jar wins: an IDE started for one plugin holds that plugin's properties,
 * and another that joins it must not read them.
 */
internal object DevProperties {
  private const val ATTACH_FILE = "/intellij-svelte-attach.properties"

  private val attached by lazy {
    Properties().apply {
      val file = DevProperties::class.java.getResourceAsStream(ATTACH_FILE)
      file?.reader()?.use(::load)
    }
  }

  fun valueOf(name: String): String? = attached.getProperty(name) ?: System.getProperty(name)
}
