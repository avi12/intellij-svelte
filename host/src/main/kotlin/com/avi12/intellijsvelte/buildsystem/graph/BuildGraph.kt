package com.avi12.intellijsvelte.buildsystem.graph

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import java.nio.file.Path

/** Where a dependency is used, by the names `src/protocol/areas/project/build-system.ts` writes. */
internal enum class Scope(
  val wireName: String
) {
  COMPILE("compile"),
  TEST("test"),
  RUNTIME("runtime"),
  PROVIDED("provided");

  companion object {
    fun of(name: String?): Scope = entries.firstOrNull { it.wireName == name } ?: COMPILE
  }
}

/** What a folder of a content root holds. */
internal enum class FolderKind(
  val field: String
) {
  SOURCES(Field.SOURCES),
  TESTS(Field.TESTS),
  RESOURCES(Field.RESOURCES),
  TEST_RESOURCES(Field.TEST_RESOURCES),
  EXCLUDED(Field.EXCLUDED)
}

internal data class ContentRoot(
  val path: String,
  val folders: Map<FolderKind, List<String>>
)

internal sealed interface Dependency {
  val name: String
  val scope: Scope

  data class OnModule(
    override val name: String,
    override val scope: Scope
  ) : Dependency

  data class OnLibrary(
    override val name: String,
    override val scope: Scope
  ) : Dependency
}

internal data class BuildModule(
  val name: String,
  val path: String,
  val contentRoots: List<ContentRoot>,
  val dependencies: List<Dependency>
)

internal data class BuildLibrary(
  val name: String,
  val classes: List<String>,
  val sources: List<String>
)

internal data class BuildTask(
  val name: String,
  val description: String?,
  val group: String?
)

/** The project the app resolved, with every path absolute and with forward slashes. */
internal data class BuildGraph(
  val name: String,
  val modules: List<BuildModule>,
  val libraries: List<BuildLibrary>,
  val tasks: List<BuildTask>
)

/** Reads what the app's `resolve` returned for the project in [folder]; the app has validated its shape. */
internal fun readGraph(
  project: JsonValue,
  folder: String
): BuildGraph {
  val base = Path.of(folder)

  fun absolute(path: String): String =
    base
      .resolve(path)
      .normalize()
      .toString()
      .replace('\\', '/')

  fun contentRoot(root: JsonValue): ContentRoot {
    val folders = FolderKind.entries.associateWith { root.member(it.field).stringsOrEmpty().map(::absolute) }
    return ContentRoot(absolute(root.requireString(Field.PATH)), folders)
  }

  fun dependency(item: JsonValue): Dependency {
    val scope = Scope.of(item.member(Field.SCOPE).stringOrNull())
    val module = item.member(Field.MODULE).stringOrNull()
    return module?.let { Dependency.OnModule(it, scope) }
      ?: Dependency.OnLibrary(item.requireString(Field.LIBRARY), scope)
  }

  fun module(item: JsonValue): BuildModule {
    val path = absolute(item.member(Field.PATH).stringOrNull() ?: ".")
    val declared = item.member(Field.CONTENT_ROOTS).itemsOrEmpty().map(::contentRoot)
    val roots = declared.ifEmpty { listOf(ContentRoot(path, emptyMap())) }
    val dependencies = item.member(Field.DEPENDENCIES).itemsOrEmpty().map(::dependency)
    return BuildModule(item.requireString(Field.NAME), path, roots, dependencies)
  }

  return BuildGraph(
    name = project.requireString(Field.NAME),
    modules = project.member(Field.MODULES).itemsOrEmpty().map(::module),
    libraries =
      project.member(Field.LIBRARIES).itemsOrEmpty().map { library ->
        BuildLibrary(
          library.requireString(Field.NAME),
          library.member(Field.CLASSES).stringsOrEmpty().map(::absolute),
          library.member(Field.SOURCES).stringsOrEmpty().map(::absolute)
        )
      },
    tasks =
      project.member(Field.TASKS).itemsOrEmpty().map { task ->
        BuildTask(
          task.requireString(Field.NAME),
          task.member(Field.DESCRIPTION).stringOrNull(),
          task.member(Field.GROUP).stringOrNull()
        )
      }
  )
}
