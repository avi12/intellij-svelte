package com.avi12.intellijsvelte.dev

import java.util.Properties

/**
 * What `intellij-svelte dev` says about its run: system properties of a sandbox it started, or a file in the jar it
 * installed into an IDE already running (`src/pipeline/host/host-contract.ts`).
 */
internal object DevProperties {
  private const val ATTACH_FILE = "/intellij-svelte-attach.properties"

  private val attached by lazy {
    Properties().apply {
      val file = DevProperties::class.java.getResourceAsStream(ATTACH_FILE)
      file?.reader()?.use(::load)
    }
  }

  fun valueOf(name: String): String? = System.getProperty(name) ?: attached.getProperty(name)
}
