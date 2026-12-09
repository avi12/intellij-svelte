package com.avi12.intellijsvelte.dev.register.registrars

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.contributions.OrderRule
import com.avi12.intellijsvelte.dev.contributions.orderRuleOf
import com.avi12.intellijsvelte.dev.register.descriptorOf
import com.avi12.intellijsvelte.dev.register.loader
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.extensions.ExtensionPoint
import com.intellij.openapi.extensions.ExtensionsArea
import com.intellij.openapi.extensions.LoadingOrder
import com.intellij.openapi.extensions.PluginAware
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.JDOMUtil
import com.intellij.util.xmlb.XmlSerializer
import org.jdom.Element

/** The `area` of a point that lives in each project, as the metadata model names it. */
internal const val PROJECT_AREA = "project"
private const val APPLICATION_AREA = "application"

/** Makes an instance of a class the descriptor names, through a no-argument constructor or one taking the project. */
internal fun instantiate(
  type: Class<*>,
  project: Project?
): Any {
  val constructors = type.declaredConstructors
  val forProject =
    project?.let { constructors.firstOrNull { it.parameterTypes.contentEquals(arrayOf(Project::class.java)) } }
  val hasProjectConstructor = forProject != null
  if (hasProjectConstructor) {
    forProject.isAccessible = true
    return forProject.newInstance(project)
  }
  val plain =
    constructors.firstOrNull { it.parameterCount == 0 }
      ?: error("${type.name} needs a constructor that takes nothing, or one that takes the project")
  plain.isAccessible = true
  return plain.newInstance()
}

/**
 * The bean of a descriptor element. A bean of a project's point is made with its project, as the platform makes it:
 * without it a `projectConfigurable` looks for its page's constructor among the application's.
 */
internal fun beanOf(
  type: Class<*>,
  element: Element,
  project: Project?
): Any = instantiate(type, project).also { XmlSerializer.deserializeInto(it, element) }

internal fun areasOf(
  contribution: Contribution,
  projects: List<Project>
): List<Pair<ExtensionsArea, Project?>> =
  when (contribution.area ?: APPLICATION_AREA) {
    APPLICATION_AREA -> listOf(ApplicationManager.getApplication().extensionArea to null)
    PROJECT_AREA -> projects.map { it.extensionArea to it }
    else -> error("an extension of a ${contribution.area} point cannot be registered while the IDE runs")
  }

private fun extensionOf(
  contribution: Contribution,
  element: Element,
  plugin: PluginDescriptor,
  project: Project?
): Any {
  val beanClass = contribution.beanClass
  val isInterfacePoint = beanClass == null
  if (isInterfacePoint) {
    val implementation =
      element.getAttributeValue("implementation") ?: error("names no implementation class (implementation=\"...\")")
    return instantiate(contribution.loader.loadClass(implementation), project)
  }
  val bean = beanOf(contribution.loader.loadClass(beanClass), element, project)
  (bean as? PluginAware)?.setPluginDescriptor(contribution.descriptorOf(plugin))
  return bean
}

/** An interface point's extension with an id: the platform matches such by the id of its registration. */
private fun namedOf(
  contribution: Contribution,
  element: Element
): NamedExtension? {
  val isBeanPoint = contribution.beanClass != null || contribution.userStamp != null
  if (isBeanPoint) {
    return null
  }
  val implementation = element.getAttributeValue("implementation") ?: return null
  val id = element.getAttributeValue("id") ?: return null
  return NamedExtension(implementation, id, element.getAttributeValue("order"))
}

private fun register(
  point: ExtensionPoint<Any>,
  extension: Any,
  order: String?,
  plugin: PluginDescriptor,
  parent: Disposable
) {
  // The platform registers extensions only from descriptors as a plugin loads; at run time it offers this test API,
  // which only a development run reaches
  val rule = order?.let(::orderRuleOf)
  val loadingOrder =
    when (rule) {
      null -> null
      OrderRule.First -> LoadingOrder.FIRST
      OrderRule.Last -> LoadingOrder.LAST
      is OrderRule.Before -> LoadingOrder.before(rule.id)
      is OrderRule.After -> LoadingOrder.after(rule.id)
    }
  val isUnordered = loadingOrder == null
  if (isUnordered) {
    point.registerExtension(extension, plugin, parent)
  } else {
    point.registerExtension(extension, loadingOrder, parent)
  }
}

/**
 * Registers one extension of the descriptor into its point, in each of the projects for a point of a project.
 *
 * @return The extensions registered, one per area.
 */
internal fun registerExtension(
  contribution: Contribution,
  plugin: PluginDescriptor,
  parent: Disposable,
  projects: List<Project>
): List<Any> {
  val name = contribution.point ?: error("names no extension point")
  val isUserService = contribution.userStamp != null && ServicePoint.of(name) != null
  if (isUserService) {
    registerService(contribution, plugin, parent, projects)
    return emptyList()
  }
  val registered = mutableListOf<Any>()
  val element = JDOMUtil.load(contribution.xml)
  for ((area, project) in areasOf(contribution, projects)) {
    val point =
      area.getExtensionPointIfRegistered<Any>(name)
        ?: when {
          contribution.isOptional -> continue
          else -> error("this IDE has no extension point $name: check the name and that its plugin is enabled")
        }
    val named = namedOf(contribution, element)
    val isUnnamed = named == null
    val extension =
      if (isUnnamed) {
        extensionOf(contribution, element, plugin, project)
          .also { register(point, it, element.getAttributeValue("order"), plugin, parent) }
      } else {
        namedExtensions.register(point, named, plugin, parent)
      }
    extension?.let(registered::add)
  }
  return registered
}
