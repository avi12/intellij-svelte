package com.avi12.intellijsvelte.facets

import com.intellij.facet.Facet
import com.intellij.facet.FacetConfiguration
import com.intellij.facet.FacetType
import com.intellij.facet.ui.FacetEditorContext
import com.intellij.facet.ui.FacetEditorTab
import com.intellij.facet.ui.FacetValidatorsManager
import com.intellij.openapi.module.Module

/** A module's mark that it uses the plugin's framework. */
class HostFacet internal constructor(
  facetType: FacetType<HostFacet, HostFacetConfiguration>,
  module: Module,
  name: String,
  configuration: HostFacetConfiguration,
  underlyingFacet: Facet<*>?
) : Facet<HostFacetConfiguration>(facetType, module, name, configuration, underlyingFacet)

/** The facet keeps nothing of its own: what a plugin needs to remember is in its storage. */
class HostFacetConfiguration : FacetConfiguration {
  override fun createEditorTabs(
    editorContext: FacetEditorContext,
    validatorsManager: FacetValidatorsManager
  ): Array<FacetEditorTab> = emptyArray()
}
