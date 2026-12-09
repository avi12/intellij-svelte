package com.avi12.intellijsvelte.facets

import com.avi12.intellijsvelte.settings.HostConfigurable
import com.intellij.facet.Facet
import com.intellij.facet.FacetConfiguration
import com.intellij.facet.FacetType
import com.intellij.facet.ui.FacetEditorContext
import com.intellij.facet.ui.FacetEditorTab
import com.intellij.facet.ui.FacetValidatorsManager
import com.intellij.openapi.module.Module
import javax.swing.JComponent

/** A module's mark that it uses the plugin's framework. */
class HostFacet internal constructor(
  facetType: FacetType<HostFacet, HostFacetConfiguration>,
  module: Module,
  name: String,
  configuration: HostFacetConfiguration,
  underlyingFacet: Facet<*>?
) : Facet<HostFacetConfiguration>(facetType, module, name, configuration, underlyingFacet)

/**
 * The facet keeps nothing of its own: what a plugin needs to remember is in its storage. Its tab, when the entrypoint
 * names a settings page, shows that page.
 */
class HostFacetConfiguration internal constructor(
  private val surface: () -> String?
) : FacetConfiguration {
  override fun createEditorTabs(
    editorContext: FacetEditorContext,
    validatorsManager: FacetValidatorsManager
  ): Array<FacetEditorTab> {
    val shown = surface() ?: return emptyArray()
    return arrayOf(HostFacetTab(HostConfigurable(shown, editorContext.project)))
  }
}

private class HostFacetTab(
  private val page: HostConfigurable
) : FacetEditorTab() {
  override fun getDisplayName(): String = TITLE

  override fun createComponent(): JComponent = page.createComponent()

  override fun isModified(): Boolean = false

  override fun disposeUIResources() = page.disposeUIResources()

  private companion object {
    const val TITLE = "Settings"
  }
}
