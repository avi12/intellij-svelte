package com.avi12.intellijsvelte.services

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.execution.services.ServiceViewContributor
import com.intellij.execution.services.ServiceViewDescriptor
import com.intellij.execution.services.SimpleServiceViewDescriptor
import com.intellij.icons.AllIcons
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project

/**
 * A group of the Services tool window from one `<name>.services.ts`; each has a generated subclass, since the view
 * takes one group per class. The title and items are the app's, read on every look.
 */
open class HostServiceViewContributor(
  private val provider: String
) : ServiceViewContributor<ServiceEntry>,
  HostExtension {
  override fun getViewDescriptor(project: Project): ServiceViewDescriptor {
    val title = project.service<ServiceGroups>().title(provider)
    return SimpleServiceViewDescriptor(title, AllIcons.Toolwindows.ToolWindowServices)
  }

  override fun getServices(project: Project): List<ServiceEntry> =
    project.service<ServiceGroups>().items(provider, javaClass).map { ServiceEntry(provider, it) }

  override fun getServiceDescriptor(
    project: Project,
    service: ServiceEntry
  ): ServiceViewDescriptor = service.descriptor(project)
}
