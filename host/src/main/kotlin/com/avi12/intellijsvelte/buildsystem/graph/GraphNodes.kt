package com.avi12.intellijsvelte.buildsystem.graph

import com.intellij.openapi.externalSystem.model.DataNode
import com.intellij.openapi.externalSystem.model.ProjectKeys
import com.intellij.openapi.externalSystem.model.ProjectSystemId
import com.intellij.openapi.externalSystem.model.project.ContentRootData
import com.intellij.openapi.externalSystem.model.project.ExternalSystemSourceType
import com.intellij.openapi.externalSystem.model.project.LibraryData
import com.intellij.openapi.externalSystem.model.project.LibraryDependencyData
import com.intellij.openapi.externalSystem.model.project.LibraryLevel
import com.intellij.openapi.externalSystem.model.project.LibraryPathType
import com.intellij.openapi.externalSystem.model.project.ModuleData
import com.intellij.openapi.externalSystem.model.project.ModuleDependencyData
import com.intellij.openapi.externalSystem.model.project.ProjectData
import com.intellij.openapi.externalSystem.model.task.TaskData
import com.intellij.openapi.module.ModuleTypeManager
import com.intellij.openapi.roots.DependencyScope

private val Scope.ofIde: DependencyScope
  get() =
    when (this) {
      Scope.COMPILE -> DependencyScope.COMPILE
      Scope.TEST -> DependencyScope.TEST
      Scope.RUNTIME -> DependencyScope.RUNTIME
      Scope.PROVIDED -> DependencyScope.PROVIDED
    }

private val FolderKind.ofIde: ExternalSystemSourceType
  get() =
    when (this) {
      FolderKind.SOURCES -> ExternalSystemSourceType.SOURCE
      FolderKind.TESTS -> ExternalSystemSourceType.TEST
      FolderKind.RESOURCES -> ExternalSystemSourceType.RESOURCE
      FolderKind.TEST_RESOURCES -> ExternalSystemSourceType.TEST_RESOURCE
      FolderKind.EXCLUDED -> ExternalSystemSourceType.EXCLUDED
    }

/** The graph as the IDE's external system imports it, for the project in [folder]. */
internal fun projectNode(
  graph: BuildGraph,
  system: ProjectSystemId,
  folder: String
): DataNode<ProjectData> {
  val root = DataNode(ProjectKeys.PROJECT, ProjectData(system, graph.name, folder, folder), null)
  val libraries =
    graph.libraries.associate { library ->
      val data = LibraryData(system, library.name)
      library.classes.forEach { data.addPath(LibraryPathType.BINARY, it) }
      library.sources.forEach { data.addPath(LibraryPathType.SOURCE, it) }
      root.createChild(ProjectKeys.LIBRARY, data)
      library.name to data
    }
  val moduleType = ModuleTypeManager.getInstance().defaultModuleType.id
  val modules =
    graph.modules.associate { module ->
      val data = ModuleData(module.name, system, moduleType, module.name, "$folder/.idea/modules", module.path)
      module.name to root.createChild(ProjectKeys.MODULE, data)
    }
  graph.modules.forEach { addContents(it, system, modules, libraries) }
  for (task in graph.tasks) {
    val data = TaskData(system, task.name, folder, task.description)
    data.group = task.group
    root.createChild(ProjectKeys.TASK, data)
  }
  return root
}

/** The content roots and dependencies of one module, whose node and those it depends on are in [modules]. */
private fun addContents(
  module: BuildModule,
  system: ProjectSystemId,
  modules: Map<String, DataNode<ModuleData>>,
  libraries: Map<String, LibraryData>
) {
  val node = modules.getValue(module.name)
  for (contentRoot in module.contentRoots) {
    val data = ContentRootData(system, contentRoot.path)
    contentRoot.folders.forEach { (kind, paths) -> paths.forEach { data.storePath(kind.ofIde, it) } }
    node.createChild(ProjectKeys.CONTENT_ROOT, data)
  }
  module.dependencies.forEach { addDependency(node, it, modules, libraries) }
}

private fun addDependency(
  node: DataNode<ModuleData>,
  dependency: Dependency,
  modules: Map<String, DataNode<ModuleData>>,
  libraries: Map<String, LibraryData>
) {
  when (dependency) {
    is Dependency.OnModule -> {
      val data = ModuleDependencyData(node.data, modules.getValue(dependency.name).data)
      data.scope = dependency.scope.ofIde
      node.createChild(ProjectKeys.MODULE_DEPENDENCY, data)
    }

    is Dependency.OnLibrary -> {
      val data = LibraryDependencyData(node.data, libraries.getValue(dependency.name), LibraryLevel.PROJECT)
      data.scope = dependency.scope.ofIde
      node.createChild(ProjectKeys.LIBRARY_DEPENDENCY, data)
    }
  }
}
