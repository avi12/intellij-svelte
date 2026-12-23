package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.projects.ProjectOrder
import com.avi12.intellijsvelte.projects.projectNamed
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy

private const val FILE = "api/server.ts"

class ProjectChoiceTest {
  private val web = projectNamed("web")
  private val api = projectNamed("api")
  private val closed = projectNamed("closed", isDisposed = true)
  private val holders = mapOf<Any?, List<Project>>(FILE to listOf(api))

  @Test
  fun `a call that names one of two open projects goes to it`() {
    assertSame(api, chosen(listOf("argument", null, api), lastWorkedIn = web))
  }

  @Test
  fun `the project a call is marked with wins over one among its arguments`() {
    assertSame(api, chosen(listOf(web, OfProject(api)), lastWorkedIn = web))
  }

  @Test
  fun `a module names its project`() {
    assertSame(api, chosen(listOf(moduleOf(api)), lastWorkedIn = web))
  }

  @Test
  fun `a call about a file goes to the project that owns it, however the file is handed over`() {
    for (argument in listOf(FILE, ByHandle(FILE), listOf(FILE, "web/page.ts"), arrayOf(FILE))) {
      assertSame(api, chosen(listOf(argument), lastWorkedIn = web))
    }
  }

  @Test
  fun `a call that names none goes to the project last worked in, and to none when nothing tells them apart`() {
    val arguments = listOf("argument", emptyList<String>(), emptyArray<String>())
    assertSame(api, chosen(arguments, lastWorkedIn = api))
    assertNull(chosen(arguments))
  }

  @Test
  fun `the only open project answers whatever the call says`() {
    for (arguments in listOf(emptyList(), listOf("argument"), listOf(web))) {
      assertSame(web, chosen(arguments, open = listOf(web)))
    }
  }

  @Test
  fun `a disposed project is skipped`() {
    assertSame(api, chosen(listOf(OfProject(closed), closed, api), lastWorkedIn = web))
    assertSame(web, chosen(listOf(moduleOf(closed)), lastWorkedIn = web))
    assertSame(web, chosen(listOf(closed), lastWorkedIn = closed, open = listOf(closed, web)))
  }

  @Test
  fun `a list the method fills is not read, only what it is`() {
    val filled = mutableListOf(FILE)
    assertEquals(listOf(filled), ProjectChoice.subjectsOf(listOf(ByHandle(filled))))
  }

  private fun chosen(
    arguments: List<Any?>,
    lastWorkedIn: Project? = null,
    open: List<Project> = listOf(web, api)
  ): Project? {
    val subjects = ProjectChoice.subjectsOf(arguments).asSequence()
    val order =
      ProjectOrder<Project>(
        isUsable = { !it.isDisposed },
        findLastWorkedIn = { lastWorkedIn },
        findOpen = { open }
      )
    return order.choose(subjects.filterIsInstance<Project>(), subjects.map { holders[it].orEmpty() })
  }

  private fun moduleOf(project: Project) =
    Proxy.newProxyInstance(javaClass.classLoader, arrayOf(Module::class.java)) { _, method, _ ->
      project.takeIf { method.name == "getProject" }
    } as Module
}
