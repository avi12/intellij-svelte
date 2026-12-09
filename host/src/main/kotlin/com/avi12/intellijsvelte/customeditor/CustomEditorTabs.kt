package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.extensions.ExtensionPointName
import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.FileEditorProvider
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.fileEditor.TextEditorWithPreview
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

// By name: the constant on `FileEditorProvider` is deprecated
private val providerPoint by lazy { ExtensionPointName.create<FileEditorProvider>("com.intellij.fileEditorProvider") }

private fun reopen(
  project: Project,
  file: VirtualFile
) = OpenFileDescriptor(project, file).navigate(false)

private fun later(
  project: Project,
  action: () -> Unit
) = ApplicationManager.getApplication().invokeLater(action, ModalityState.nonModal(), project.disposed)

private fun providers(): List<HostFileEditorProvider> =
  providerPoint.extensionList.filterIsInstance<HostFileEditorProvider>()

private fun customEditorIn(editor: FileEditor): HostCustomEditor? =
  when (editor) {
    is HostCustomEditor -> editor
    is TextEditorWithPreview -> editor.previewEditor as? HostCustomEditor
    else -> null
  }

/**
 * The IDE builds a tab's editors as the file opens, so an editor added or changed while a development run has the
 * file open shows only once the file is opened again: this does that, for the files whose editors are not what the
 * providers would now build, handing each surface to its new editor. Anywhere else the two always agree and nothing
 * happens.
 */
@Service(Service.Level.PROJECT)
internal class CustomEditorTabs(
  private val project: Project
) : Disposable {
  private val ledger = TabLedger<TabSurface>()
  private var rebuilt: VirtualFile? = null

  init {
    project.service<ProviderChanges>().listen(this, ::reopenStale)
  }

  fun surfaceFor(
    file: VirtualFile,
    name: String
  ): TabSurface = ledger.take(file, name) ?: TabSurface(project, file, name, this).also(ledger::add)

  /** An editor was disposed. In a development run the IDE also does that to a file whose provider it takes away. */
  fun release(tab: TabSurface) {
    val file = tab.file
    val isDevelopmentRun = DevResources.folder != null
    val registered = providers().map { it.name }.toSet()
    val isWithdrawal = isDevelopmentRun && ledger.isWithdrawing(file, registered)
    val isRebuilt = isWithdrawal || file == rebuilt
    ledger.release(tab, isRebuilt)
    if (!isRebuilt) {
      tab.close()
    }
    if (isWithdrawal) {
      later(project) { reopenWithdrawn(file) }
    }
  }

  /** On the UI thread. */
  fun reopenStale() {
    val manager = project.service<FileEditorManager>()
    val selected = manager.selectedFiles.firstOrNull()
    val stale = manager.openFiles.filter { isStale(manager, it) }
    for (file in stale) {
      rebuilt = file
      manager.closeFile(file)
      rebuilt = null
      closeUnwanted(file)
      reopen(project, file)
    }
    // Each file opened again came to the front
    if (stale.isNotEmpty()) {
      selected?.let { reopen(project, it) }
    }
  }

  private fun isStale(
    manager: FileEditorManager,
    file: VirtualFile
  ): Boolean {
    val wanted = wantedBy(file).mapNotNull { it.shape }.toSet()
    val shown = manager.getAllEditors(file).mapNotNull { customEditorIn(it)?.shape }.toSet()
    return isRebuildNeeded(wanted, shown, isTitleCopied = manager.getEditors(file).size > 1)
  }

  private fun wantedBy(file: VirtualFile) = providers().filter { it.accept(project, file) }

  private fun closeUnwanted(file: VirtualFile) {
    val wanted = wantedBy(file).map { it.name }.toSet()
    ledger.drop(file) { it in wanted }.forEach(TabSurface::close)
  }

  private fun reopenWithdrawn(file: VirtualFile) {
    closeUnwanted(file)
    if (file.isValid) {
      reopen(project, file)
    }
  }

  override fun dispose() = Unit
}

internal fun reopenStaleTabs(project: Project) {
  later(project) { project.service<CustomEditorTabs>().reopenStale() }
}
