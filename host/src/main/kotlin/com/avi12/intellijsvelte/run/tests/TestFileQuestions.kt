package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.FileGlobs
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import java.nio.file.Path
import java.util.concurrent.CompletableFuture

/** What the IDE asks the `<name>.tests.ts` providers of a file, and how long it waits for them. */
internal object TestFileQuestions {
  private const val TIMEOUT_MS = 3000L

  /** The providers that cover the file and can answer [capability] (`canFindTests`...); cheap, no app needed. */
  fun covering(
    project: Project,
    file: VirtualFile,
    capability: String
  ): List<ProviderSpec> =
    LanguageKind.TESTS.covering(project, file.path).filter { it.settings.member(capability).booleanOrNull() == true }

  /** Whether one of the providers that cover the file calls it a test, by its `testPatterns`. */
  fun isTest(
    project: Project,
    file: VirtualFile
  ): Boolean =
    LanguageKind.TESTS.covering(project, file.path).any {
      FileGlobs.of(it.settings.member(Field.TEST_PATTERNS).stringsOrEmpty()).matches(file.path)
    }

  /** The tests of the file, or its subjects when it is a test. Off the UI thread it waits; on it, it finds none. */
  fun related(
    project: Project,
    file: VirtualFile,
    isTest: Boolean
  ): List<Path> {
    val capability =
      if (isTest) {
        Field.CAN_FIND_SUBJECT
      } else {
        Field.CAN_FIND_TESTS
      }
    val asked = Path.of(file.path)
    val related =
      covering(project, file, capability).flatMap { spec ->
        val answer =
          NodeQuery.request(
            project,
            MessageType.RELATED_TEST_FILES,
            jsonObject(
              Field.PROVIDER to spec.provider.toJson(),
              Field.PATH to file.path.toJson(),
              Field.IS_TEST to isTest.toJson()
            )
          )
        wait(answer)?.let { TestFileLinks.related(asked, it) }.orEmpty()
      }
    return related.distinct()
  }

  /** The test the first provider that writes one gives for the file, or null. Waits: not on the UI thread. */
  fun created(
    project: Project,
    file: VirtualFile
  ): CreatedTestFile? {
    val asked = Path.of(file.path)
    return covering(project, file, Field.CAN_CREATE_TEST).firstNotNullOfOrNull { spec ->
      val answer =
        NodeQuery.request(
          project,
          MessageType.CREATE_TEST,
          jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.PATH to file.path.toJson())
        )
      NodeQuery.await(answer, TIMEOUT_MS)?.let { TestFileLinks.created(asked, it) }
    }
  }

  private fun wait(answer: CompletableFuture<JsonValue>): JsonValue? =
    NodeQuery.arrived(answer, ApplicationManager.getApplication().isDispatchThread, TIMEOUT_MS)
}
