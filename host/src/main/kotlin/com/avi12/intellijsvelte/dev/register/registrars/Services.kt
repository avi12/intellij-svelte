package com.avi12.intellijsvelte.dev.register.registrars

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.register.descriptorOf
import com.avi12.intellijsvelte.dev.register.loader
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.ComponentManager
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.JDOMUtil

/** The elements of `<extensions>` that declare a service and are no extension point. */
internal enum class ServicePoint(
  val pointName: String,
  val isOfProject: Boolean
) {
  APPLICATION("com.intellij.applicationService", false),
  PROJECT("com.intellij.projectService", true);

  companion object {
    fun of(name: String): ServicePoint? = entries.firstOrNull { it.pointName == name }
  }
}

/**
 * Registers a service while the IDE runs. The platform has no public API for it, so the class that does is compiled into
 * development runs alone (`dev/internal`).
 */
internal interface Services {
  fun register(
    manager: ComponentManager,
    serviceInterface: Class<*>,
    implementation: Class<*>,
    plugin: PluginDescriptor,
    parent: Disposable
  )
}

private val services: Services by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalServices")
    .getDeclaredConstructor()
    .newInstance() as Services
}

/** Registers a `<applicationService>` or `<projectService>` of `java/plugin.xml`. */
internal fun registerService(
  contribution: Contribution,
  plugin: PluginDescriptor,
  parent: Disposable,
  projects: List<Project>
) {
  val point = contribution.point?.let(ServicePoint::of) ?: error("is not a service")
  val element = JDOMUtil.load(contribution.xml)
  val implementation =
    element.getAttributeValue("serviceImplementation") ?: error("names no serviceImplementation=\"...\"")
  val loader = contribution.loader
  val implementationClass = loader.loadClass(implementation)
  val serviceInterface = element.getAttributeValue("serviceInterface")?.let(loader::loadClass) ?: implementationClass
  val managers =
    when {
      point.isOfProject -> projects
      else -> listOf(ApplicationManager.getApplication())
    }
  for (manager in managers) {
    services.register(manager, serviceInterface, implementationClass, contribution.descriptorOf(plugin), parent)
  }
}
