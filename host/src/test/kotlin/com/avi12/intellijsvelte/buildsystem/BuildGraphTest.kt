package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.buildsystem.graph.BuildTask
import com.avi12.intellijsvelte.buildsystem.graph.ContentRoot
import com.avi12.intellijsvelte.buildsystem.graph.Dependency
import com.avi12.intellijsvelte.buildsystem.graph.FolderKind
import com.avi12.intellijsvelte.buildsystem.graph.Scope
import com.avi12.intellijsvelte.buildsystem.graph.readGraph
import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BuildGraphTest {
  @Test
  fun `paths become absolute and a module without content roots owns its folder`() {
    val json =
      """{"name":"n","modules":[{"name":"a","path":".","dependencies":[{"library":"l","scope":"test"}]},""" +
        """{"name":"b","path":"sub","contentRoots":[{"path":"sub","sources":["sub/src"]}],""" +
        """"dependencies":[{"module":"a","scope":"compile"}]}],"libraries":[{"name":"l","classes":["lib/l.jar"]}],""" +
        """"tasks":[{"name":"t","group":"g"}]}"""

    val graph = readGraph(JsonReader(json).readDocument(), "/work/p")

    val (first, second) = graph.modules
    assertEquals(listOf(ContentRoot(first.path, emptyMap())), first.contentRoots)
    assertEquals(listOf(Dependency.OnLibrary("l", Scope.TEST)), first.dependencies)
    assertEquals(listOf(Dependency.OnModule("a", Scope.COMPILE)), second.dependencies)
    assertEquals(listOf("${first.path}/sub/src"), second.contentRoots.single().folders[FolderKind.SOURCES])
    assertEquals(listOf("${first.path}/lib/l.jar"), graph.libraries.single().classes)
    assertEquals(BuildTask("t", null, "g"), graph.tasks.single())
  }
}
