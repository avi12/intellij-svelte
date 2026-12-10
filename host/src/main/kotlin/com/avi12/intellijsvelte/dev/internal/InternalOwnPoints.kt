package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.register.OwnPoints
import com.avi12.intellijsvelte.dev.register.onWithdraw
import com.avi12.intellijsvelte.dev.register.registrars.PROJECT_AREA
import com.intellij.ide.plugins.IdeaPluginDescriptorImpl
import com.intellij.ide.plugins.PluginDependencyImpl
import com.intellij.ide.plugins.PluginManager
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.extensions.ExtensionPointDescriptor
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.extensions.impl.ExtensionsAreaImpl
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.JDOMUtil

/** Compiled only into a development run: it calls what the platform calls as it loads a plugin. */
internal class InternalOwnPoints : OwnPoints {
  override fun register(
    contribution: Contribution,
    plugin: PluginDescriptor,
    parent: Disposable,
    projects: List<Project>
  ) {
    val element = JDOMUtil.load(contribution.xml)
    val name = element.getAttributeValue("name") ?: error("names no extension point (name=\"...\")")
    val beanClass = element.getAttributeValue("beanClass")
    val className =
      beanClass ?: element.getAttributeValue("interface") ?: error("needs interface=\"...\" or beanClass=\"...\"")
    val descriptor =
      ExtensionPointDescriptor(
        name,
        false,
        className,
        beanClass != null,
        false,
        element.getAttributeValue("dynamic") == "true"
      )
    val isOfProject = contribution.area == PROJECT_AREA
    val areas =
      if (isOfProject) {
        projects.map { it.extensionArea }
      } else {
        listOf(ApplicationManager.getApplication().extensionArea)
      }
    for (area in areas.filterIsInstance<ExtensionsAreaImpl>()) {
      area.registerExtensionPoints(listOf(descriptor), plugin)
      onWithdraw(parent) { area.unregisterExtensionPoints(listOf(descriptor), plugin) }
      registerWaiting(area, descriptor.getQualifiedName(plugin))
    }
  }

  /**
   * The extensions loaded plugins declare for a point that was not there when they loaded: the platform skipped them,
   * and keeps them on each descriptor.
   */
  private fun registerWaiting(
    area: ExtensionsAreaImpl,
    point: String
  ) {
    for (loaded in PluginManager.getLoadedPlugins().filterIsInstance<IdeaPluginDescriptorImpl>()) {
      val optional = loaded.dependencies.filterIsInstance<PluginDependencyImpl>().mapNotNull { it.subDescriptor }
      for (source in listOf(loaded) + optional) {
        val waiting = source.extensions[point] ?: continue
        area.registerExtensions(mapOf(point to waiting), source, null)
      }
    }
  }
}
