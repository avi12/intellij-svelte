package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.contributions.ContributionKind
import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.dev.register.Withdrawals
import com.avi12.intellijsvelte.dev.register.registrars.areasOf
import com.avi12.intellijsvelte.dev.register.registrars.instantiate
import com.intellij.ide.plugins.cl.PluginAwareClassLoader
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.ComponentManager
import com.intellij.openapi.extensions.impl.ExtensionComponentAdapter
import com.intellij.openapi.extensions.impl.ExtensionPointImpl
import com.intellij.openapi.extensions.impl.ExtensionsAreaImpl
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.JDOMUtil
import com.intellij.util.xmlb.XmlSerializer
import org.jdom.Element

private val ownPluginId get() = (pluginLoader as PluginAwareClassLoader).pluginId

/** What a bean says, as text: two beans read from the same attributes say the same. */
private fun contentOf(bean: Any): String? = XmlSerializer.serialize(bean)?.let { JDOMUtil.write(it) }

/** Whether an extension this plugin registered is the one the element describes. */
private fun matcherOf(
  contribution: Contribution,
  element: Element
): (ExtensionComponentAdapter, ComponentManager) -> Boolean {
  val beanClass = contribution.beanClass
  val isInterfacePoint = beanClass == null
  if (isInterfacePoint) {
    val implementation = element.getAttributeValue("implementation")
    return { adapter, _ -> adapter.assignableToClassName == implementation }
  }
  val type = pluginLoader.loadClass(beanClass)
  val wanted = instantiate(type, null).also { XmlSerializer.deserializeInto(it, element) }
  val content = contentOf(wanted)
  return { adapter, container ->
    val bean = adapter.createInstance<Any>(container)
    bean?.javaClass === type && contentOf(bean) == content
  }
}

/**
 * Compiled only into a development run: removing the jar's extension has its point tell whoever read it, as when a
 * plugin unloads, so removing or changing it applies while the IDE runs.
 */
internal class InternalWithdrawals : Withdrawals {
  override fun withdraw(
    contribution: Contribution,
    projects: List<Project>
  ) {
    val isOwnPoint = contribution.kind == ContributionKind.EXTENSION_POINT
    if (isOwnPoint) {
      withdrawPoint(contribution, projects)
      return
    }
    val name = contribution.point ?: error("names no extension point")
    val isMatch = matcherOf(contribution, JDOMUtil.load(contribution.xml))
    for ((area, project) in areasOf(contribution, projects)) {
      val point = area.getExtensionPointIfRegistered<Any>(name) ?: continue
      val container = project ?: ApplicationManager.getApplication()
      // The predicate keeps what it answers true for. It goes by what an extension declares: the point's own list makes
      // the extensions of every plugin, and the IDE reports each startup activity of an older shape as an error
      (point as ExtensionPointImpl<Any>).unregisterExtensions(
        { _, adapter -> !(adapter.pluginDescriptor.pluginId == ownPluginId && isMatch(adapter, container)) },
        true
      )
    }
  }

  private fun withdrawPoint(
    contribution: Contribution,
    projects: List<Project>
  ) {
    val declared = JDOMUtil.load(contribution.xml).getAttributeValue("name") ?: error("names no extension point")
    for ((area, _) in areasOf(contribution, projects)) {
      (area as ExtensionsAreaImpl).unregisterExtensionPoint("${ownPluginId.idString}.$declared")
    }
  }
}
