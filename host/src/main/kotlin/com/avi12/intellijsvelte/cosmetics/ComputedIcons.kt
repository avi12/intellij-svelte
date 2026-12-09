package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.process.onUiThread
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.ide.projectView.ProjectView
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.IconDeferrer
import java.util.concurrent.atomic.AtomicBoolean
import javax.swing.Icon

/**
 * The icons the app computes, painted from what has arrived; an answer that changes one has the IDE draw again.
 * Also drops the IDE's own icon cache when the providers or the static tables may have changed.
 */
@Service(Service.Level.PROJECT)
internal class ComputedIcons(
  private val project: Project
) : Disposable {
  private val answers = LatestCache<ProviderKey, Stamp, JsonValue>(REMEMBERED, JsonNull)
  private val isRepaintDue = AtomicBoolean()

  init {
    project.service<ProviderChanges>().listen(this, ::repaint)
  }

  /** Any thread, never waits. */
  fun iconOf(file: VirtualFile): Icon? {
    val stamp = Stamp.of(project, LanguageKind.ICONS, file.modificationStamp)
    return LanguageKind.ICONS.covering(project, file.name).firstNotNullOfOrNull { spec ->
      val key = ProviderKey(file.path, spec.provider)
      IconResolver.fromWire(answers.get(key, stamp, { ask(spec, file) }, ::scheduleRepaint))
    }
  }

  private fun ask(
    spec: ProviderSpec,
    file: VirtualFile
  ) = NodeQuery
    .request(
      project,
      MessageType.FILE_ICON,
      jsonObject(
        Field.PROVIDER to spec.provider.toJson(),
        Field.PATH to file.path.toJson(),
        Field.NAME to file.name.toJson(),
        Field.IS_DIRECTORY to file.isDirectory.toJson()
      )
    ).thenApply { it.member(Field.ICON) }

  /** One repaint for all the answers that arrive before it runs. */
  private fun scheduleRepaint() {
    if (isRepaintDue.compareAndSet(false, true)) {
      onUiThread(project, ::repaint)
    }
  }

  private fun repaint() {
    isRepaintDue.set(false)
    IconDeferrer.getInstance().clearCache()
    val editors = project.service<FileEditorManager>()
    editors.openFiles.forEach(editors::updateFilePresentation)
    ProjectView.getInstance(project).refresh()
  }

  override fun dispose() = Unit

  private companion object {
    const val REMEMBERED = 4096
  }
}
