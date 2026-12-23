package com.avi12.intellijsvelte.run.gutter

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.FileGlobs
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.documents.coveredFileOf
import com.avi12.intellijsvelte.run.HostConfigurationType
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.TestField
import com.intellij.execution.Executor
import com.intellij.execution.ProgramRunnerUtil
import com.intellij.execution.RunManager
import com.intellij.execution.configurations.ConfigurationType
import com.intellij.execution.executors.DefaultDebugExecutor
import com.intellij.execution.executors.DefaultRunExecutor
import com.intellij.execution.lineMarker.RunLineMarkerContributor
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement

/** One run icon of a file: where it is, and the configuration a click runs. */
internal data class GutterItem(
  val type: HostConfigurationType,
  val offset: Int,
  val name: String,
  val options: JsonObject,
  val testUrl: String?
)

private const val TIMEOUT_MS = 2000L
private const val REMEMBERED = 64

/** The run icons of the project's files, asked once per file, type and document version. */
@Service(Service.Level.PROJECT)
internal class RunGutterAnswers(
  private val project: Project
) {
  private val cache = VersionCache<ProviderKey, Stamp, JsonValue>(REMEMBERED)

  fun of(
    file: VirtualFile,
    document: Document
  ): List<GutterItem> {
    val types =
      ConfigurationType.CONFIGURATION_TYPE_EP.extensionList
        .filterIsInstance<HostConfigurationType>()
        .filter { type -> FileGlobs.of(type.spec.gutterFilePatterns).matches(file.path) }
    return types.flatMap { itemsOf(it, file, document) }
  }

  private fun itemsOf(
    type: HostConfigurationType,
    file: VirtualFile,
    document: Document
  ): List<GutterItem> {
    val answer =
      // The refresh count of the line markers: an edited run definition asks the IDE to read its gutters again
      cache.get(ProviderKey(file.path, type.type), Stamp.of(project, LanguageKind.MARKERS, document)) {
        NodeQuery.request(
          project,
          MessageType.RUN_GUTTER,
          jsonObject(
            Field.TYPE to type.type.toJson(),
            Field.PATH to file.path.toJson(),
            Field.TEXT to document.immutableCharSequence.toString().toJson(),
            Field.PROJECT_PATH to project.basePath.toJson()
          )
        )
      }
    val value = NodeQuery.await(answer, TIMEOUT_MS) ?: return emptyList()
    return value.member(Field.ITEMS).itemsOrEmpty().mapNotNull { item ->
      val offset = item.member(Field.OFFSET).intOrNull() ?: return@mapNotNull null
      val name = item.member(Field.NAME).stringOrNull() ?: return@mapNotNull null
      val options = item.member(Field.OPTIONS) as? JsonObject ?: return@mapNotNull null
      GutterItem(type, offset, name, options, item.member(TestField.TEST_URL).stringOrNull())
    }
  }
}

/** Runs or debugs the configuration of an icon, reusing the one of the same name. */
internal class RunGutterAction(
  private val item: GutterItem,
  private val executor: Executor
) : AnAction("${executor.actionName} '${item.name}'", null, executor.icon),
  HostExtension {
  override fun actionPerformed(e: AnActionEvent) {
    val project = e.project ?: return
    val manager = RunManager.getInstance(project)
    val existing =
      manager.allSettings.firstOrNull { it.name == item.name && it.type.id == item.type.id }
    val factory = item.type.configurationFactories.single()
    val settings = existing ?: manager.createConfiguration(item.name, factory)
    val configuration = settings.configuration as? HostRunConfiguration ?: return
    configuration.storedOptions = JsonWriter.write(item.options)
    val isNew = existing == null
    if (isNew) {
      manager.setTemporaryConfiguration(settings)
    }
    manager.selectedConfiguration = settings
    ProgramRunnerUtil.executeConfiguration(settings, executor)
  }
}

/** The run icons the app's run configurations put beside lines, in files of any language. */
class HostRunGutter :
  RunLineMarkerContributor(),
  HostExtension {
  override fun getInfo(element: PsiElement): Info? = null

  override fun getSlowInfo(element: PsiElement): Info? {
    val isLeaf = element.firstChild == null
    if (!isLeaf) {
      return null
    }
    val file = coveredFileOf(element) ?: return null
    val document = element.containingFile.viewProvider.document ?: return null
    val range = element.textRange
    val items =
      element.project
        .service<RunGutterAnswers>()
        .of(file, document)
        .filter { it.offset >= range.startOffset && it.offset < range.endOffset }
    if (items.isEmpty()) {
      return null
    }
    val actions =
      items.flatMap { item ->
        val patterns = item.type.spec.debugFilePatterns
        val isDebuggable = patterns.isNotEmpty()
        val executors =
          listOfNotNull(
            DefaultRunExecutor.getRunExecutorInstance(),
            DefaultDebugExecutor.getDebugExecutorInstance().takeIf { isDebuggable }
          )
        executors.map { RunGutterAction(item, it) }
      }
    // A test's icon is its last result, as the IDE draws it beside its own tests
    val testIcon = items.firstNotNullOfOrNull { it.testUrl }?.let { getTestStateIcon(it, element.project, false) }
    return Info(testIcon ?: actions.first().templatePresentation.icon, actions.toTypedArray<AnAction>())
  }
}
