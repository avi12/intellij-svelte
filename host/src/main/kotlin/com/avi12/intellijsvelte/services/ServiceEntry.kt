package com.avi12.intellijsvelte.services

import com.avi12.intellijsvelte.cosmetics.CosmeticTables
import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.cosmetics.appendBadge
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.execution.services.ServiceViewContributor
import com.intellij.execution.services.ServiceViewDescriptor
import com.intellij.ide.projectView.PresentationData
import com.intellij.navigation.ItemPresentation
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.pom.Navigatable
import java.awt.event.MouseEvent
import java.nio.file.Path

/** An item of a group; one with children is a group of its own to the view, which asks it for them. */
class ServiceEntry internal constructor(
  private val provider: String,
  private val node: ServiceNode
) : ServiceViewContributor<ServiceEntry>,
  HostExtension {
  override fun getViewDescriptor(project: Project): ServiceViewDescriptor = descriptor(project)

  override fun getServices(project: Project): List<ServiceEntry> = node.children.map { ServiceEntry(provider, it) }

  override fun getServiceDescriptor(
    project: Project,
    service: ServiceEntry
  ): ServiceViewDescriptor = service.descriptor(project)

  internal fun descriptor(project: Project): ServiceViewDescriptor =
    object : ServiceViewDescriptor {
      override fun getPresentation(): ItemPresentation = presentation()

      override fun getId(): String = node.label

      override fun getUniqueId(): String = "$provider/${node.id}"

      override fun getNavigatable(): Navigatable? = navigatable(project)

      override fun handleDoubleClick(event: MouseEvent): Boolean {
        val target = navigatable(project) ?: return false
        target.navigate(true)
        return true
      }
    }

  // Equal entries keep the view's selection and expansion across a refresh
  override fun equals(other: Any?): Boolean = other is ServiceEntry && other.provider == provider && other.node == node

  override fun hashCode(): Int = 31 * provider.hashCode() + node.hashCode()

  private fun presentation(): PresentationData {
    val presentation = PresentationData(node.label, null, node.icon?.let(IconResolver::fromWire), null)
    node.badge?.let { presentation.appendBadge(it.text, it.color?.let(CosmeticTables::themedColor)) }
    node.tooltip?.let { presentation.tooltip = it }
    return presentation
  }

  private fun navigatable(project: Project): Navigatable? {
    node.path?.let { path ->
      val resolved = project.basePath?.let { Path.of(it).resolve(path) } ?: Path.of(path)
      val file = LocalFileSystem.getInstance().findFileByNioFile(resolved) ?: return null
      return OpenFileDescriptor(project, file)
    }
    val groups = project.service<ServiceGroups>()
    if (!groups.canOpen(provider)) {
      return null
    }
    return object : Navigatable {
      override fun navigate(requestFocus: Boolean) = groups.open(provider, node.id)

      override fun canNavigate(): Boolean = true

      override fun canNavigateToSource(): Boolean = true
    }
  }
}
