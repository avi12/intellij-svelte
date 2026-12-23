package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lang.Language
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity
import com.intellij.spellchecker.tokenizer.LanguageSpellchecking
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Puts [HostSpellcheckingStrategy] ahead of every language's own strategy, once, until the plugin unloads. The point
 * takes a language per entry and a language-less entry is never asked, so it is added for each language the IDE
 * knows; its [HostSpellcheckingStrategy.isMyContext] hands every file no provider covers to the next strategy.
 */
@Service(Service.Level.APP)
internal class SpellingRegistration : Disposable {
  private val isRegistered = AtomicBoolean()

  fun ensure() {
    if (!isRegistered.compareAndSet(false, true)) {
      return
    }
    val strategy = HostSpellcheckingStrategy()
    Language.getRegisteredLanguages().forEach {
      LanguageSpellchecking.INSTANCE.addExplicitExtension(it, strategy, this)
    }
  }

  override fun dispose() = Unit
}

/** Registers the spellchecking strategy as the project opens, or at once when a development run adds the first provider. */
class SpellingStartupActivity :
  ProjectActivity,
  StartsWithProject,
  HostExtension {
  override suspend fun execute(project: Project) {
    startWith(project)
  }

  override fun startWith(project: Project) {
    service<SpellingRegistration>().ensure()
  }
}
