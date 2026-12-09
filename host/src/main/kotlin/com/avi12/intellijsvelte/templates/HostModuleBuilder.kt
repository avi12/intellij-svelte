package com.avi12.intellijsvelte.templates

import com.intellij.ide.util.projectWizard.ModuleBuilder
import com.intellij.ide.util.projectWizard.ModuleWizardStep
import com.intellij.ide.util.projectWizard.WizardContext
import com.intellij.openapi.Disposable
import com.intellij.openapi.module.ModuleType
import com.intellij.openapi.options.ConfigurationException
import com.intellij.openapi.roots.ModifiableRootModel
import javax.swing.Icon
import javax.swing.JComponent

/** A template in IntelliJ IDEA's New Project wizard: the same step and the same files as in the small IDEs. */
class HostModuleBuilder internal constructor(
  private val type: HostModuleType,
  private val template: String
) : ModuleBuilder() {
  override fun getModuleType(): ModuleType<*> = type

  override fun getPresentableName(): String = ProjectTemplates.titleOf(template)

  override fun getDescription(): String = ProjectTemplates.descriptionOf(template).orEmpty()

  override fun getNodeIcon(): Icon = ProjectTemplates.iconOf(template)

  override fun getCustomOptionsStep(
    context: WizardContext,
    parentDisposable: Disposable
  ): ModuleWizardStep = TemplateStep(HostProjectPeer(template))

  override fun setupRootModel(modifiableRootModel: ModifiableRootModel) {
    val folder = doAddContentEntry(modifiableRootModel)?.file ?: return
    generateTemplate(modifiableRootModel.project, template, folder.toNioPath())
  }
}

private class TemplateStep(
  private val peer: HostProjectPeer
) : ModuleWizardStep() {
  override fun getComponent(): JComponent = peer.panel

  override fun updateDataModel() = Unit

  override fun validate(): Boolean {
    val error = peer.validate() ?: return true
    throw ConfigurationException(error.message)
  }
}
