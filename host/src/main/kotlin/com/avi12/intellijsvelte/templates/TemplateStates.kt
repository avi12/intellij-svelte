package com.avi12.intellijsvelte.templates

import com.intellij.openapi.components.Service
import java.util.concurrent.ConcurrentHashMap

/** Why each template's step cannot be finished, as the app last said; whoever shows a step is told of a change. */
@Service(Service.Level.PROJECT)
internal class TemplateStates {
  private val errors = ConcurrentHashMap<String, String>()
  private val listeners = ConcurrentHashMap<String, () -> Unit>()

  fun errorOf(template: String): String? = errors[template]

  fun update(
    template: String,
    error: String?
  ) {
    val isCleared = error == null
    if (isCleared) {
      errors.remove(template)
    } else {
      errors[template] = error
    }
    listeners[template]?.invoke()
  }

  fun listen(
    template: String,
    listener: () -> Unit
  ) {
    listeners[template] = listener
  }

  fun forget(template: String) {
    listeners.remove(template)
    errors.remove(template)
  }
}
