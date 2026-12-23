package com.avi12.intellijsvelte.projects

import com.intellij.openapi.project.Project
import java.lang.reflect.Proxy

/** A project that only has a name and may be closed, for code that carries one around. */
internal fun projectNamed(
  name: String,
  isDisposed: Boolean = false
): Project {
  val type = Project::class.java
  val project =
    Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { proxy, method, arguments ->
      when (method.name) {
        "isDisposed" -> isDisposed
        "equals" -> proxy === arguments.first()
        "hashCode" -> System.identityHashCode(proxy)
        "toString" -> name
        else -> null
      }
    }
  return type.cast(project)
}
