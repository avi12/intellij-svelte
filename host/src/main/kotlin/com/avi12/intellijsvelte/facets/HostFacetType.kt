package com.avi12.intellijsvelte.facets

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.SettingsEntries
import com.avi12.intellijsvelte.wire.Field
import com.intellij.facet.Facet
import com.intellij.facet.FacetType
import com.intellij.facet.FacetTypeId
import com.intellij.icons.AllIcons
import com.intellij.openapi.module.Module
import com.intellij.openapi.module.ModuleType
import javax.swing.Icon

private val facets = SettingsEntries("facets")

/** A facet type answered from the plugin's `.facet` entrypoint; the build writes a subclass per file that names it. */
open class HostFacetType(
  id: String,
  private val facet: String
) : FacetType<HostFacet, HostFacetConfiguration>(FacetTypeId(id), id, id),
  HostExtension {
  override fun getPresentableName(): String = facets.textOf(facet, Field.TITLE) ?: facet

  override fun getDefaultFacetName(): String = presentableName

  override fun getIcon(): Icon = facets.textOf(facet, Field.ICON)?.let(IconResolver::resolve) ?: AllIcons.Nodes.Module

  override fun createDefaultConfiguration() = HostFacetConfiguration { facets.textOf(facet, Field.SURFACE) }

  override fun createFacet(
    module: Module,
    name: String,
    configuration: HostFacetConfiguration,
    underlyingFacet: Facet<*>?
  ) = HostFacet(this, module, name, configuration, underlyingFacet)

  override fun isSuitableModuleType(moduleType: ModuleType<*>): Boolean = true
}
