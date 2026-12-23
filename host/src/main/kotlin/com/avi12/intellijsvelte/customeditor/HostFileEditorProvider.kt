package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorPolicy
import com.intellij.openapi.fileEditor.FileEditorProvider
import com.intellij.openapi.fileEditor.TextEditor
import com.intellij.openapi.fileEditor.TextEditorWithPreview
import com.intellij.openapi.fileEditor.impl.text.TextEditorProvider
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

private const val SETTINGS_KEY = "customEditor"

private val specs by HostSettings.derived { CustomEditorSpec.parseAll(HostSettings.valueOf(SETTINGS_KEY)) }

/**
 * The editor tabs of one editor of the app. `plugin.xml` cannot tell one shared class which editor it is, so the
 * build writes a subclass per editor that only names it; what it opens and how is read from the settings each time,
 * so an edit of the options keeps this registration (and the platform keeps the tabs it would close with it).
 *
 * @param name The entrypoint's name.
 * @param typeId What the IDE remembers the chosen tab by.
 */
open class HostFileEditorProvider(
  internal val name: String,
  private val typeId: String
) : FileEditorProvider,
  HostExtension,
  StartsWithProject {
  internal val shape: CustomEditorShape? get() = specs[name]?.shape

  override fun accept(
    project: Project,
    file: VirtualFile
  ): Boolean {
    val isLocalFile = file.isInLocalFileSystem && !file.isDirectory
    val isCovered = isLocalFile && specs[name]?.covers(file.path) == true
    return isCovered && project.service<ProjectGateService>().isActive
  }

  override fun acceptRequiresReadAction(): Boolean = false

  override fun createEditor(
    project: Project,
    file: VirtualFile
  ): FileEditor {
    val built = checkNotNull(shape) { "intellij-svelte.properties describes no editor named $name: build again" }
    val tabs = project.service<CustomEditorTabs>()
    val component = HostCustomEditor(tabs, tabs.surfaceFor(file, name), built) { shape?.title ?: built.title }
    val textEditors = TextEditorProvider.getInstance()
    val isBeside = built.placement == EditorPlacement.BESIDE && textEditors.accept(project, file)
    if (!isBeside) {
      return component
    }
    val text = textEditors.createEditor(project, file) as TextEditor
    return TextEditorWithPreview(text, component, built.title)
  }

  override fun getEditorTypeId(): String = typeId

  override fun getPolicy(): FileEditorPolicy = FileEditorPolicy.HIDE_DEFAULT_EDITOR

  // A development run registered this provider while files were open: they get its tab now
  override fun startWith(project: Project) = reopenStaleTabs(project)
}
