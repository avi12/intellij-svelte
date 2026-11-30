package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.Contribution
import com.avi12.intellijsvelte.dev.register.OwnPoints
import com.avi12.intellijsvelte.dev.register.PROJECT_AREA
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.extensions.ExtensionPointDescriptor
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.extensions.impl.ExtensionsAreaImpl
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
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
      Disposer.register(parent) { area.unregisterExtensionPoints(listOf(descriptor), plugin) }
    }
  }
}
