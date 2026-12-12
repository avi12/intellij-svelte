package com.avi12.intellijsvelte.gate

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ProjectGateTest {
  private class Facts(
    override val dependencies: Set<String> = emptySet(),
    private val files: Set<String> = emptySet(),
    override val isTrusted: Boolean = false
  ) : ProjectFacts {
    override fun hasFile(relativePath: String) = relativePath in files
  }

  private fun gate(json: String) = checkNotNull(ProjectGate.parse(json))

  @Test
  fun `a project that depends on any listed name is active`() {
    val gate = gate("""{"dependsOn":["winui-svelte","other"],"fileExists":[]}""")
    assertEquals(true, gate.isActive(Facts(dependencies = setOf("other"))))
    assertEquals(false, gate.isActive(Facts(dependencies = setOf("svelte"))))
  }

  @Test
  fun `every part given must hold`() {
    val gate = gate("""{"dependsOn":["winui-svelte"],"fileExists":["svelte.config.js"]}""")
    assertEquals(true, gate.isActive(Facts(setOf("winui-svelte"), setOf("svelte.config.js"))))
    assertEquals(false, gate.isActive(Facts(setOf("winui-svelte"))))
    assertEquals(false, gate.isActive(Facts(files = setOf("svelte.config.js"))))
  }

  @Test
  fun `a gate that asks for trust holds only in a trusted project`() {
    val gate = gate("""{"dependsOn":[],"fileExists":[],"isTrusted":true}""")
    assertEquals(true, gate.isTrustRequired)
    assertEquals(true, gate.isActive(Facts(isTrusted = true)))
    assertEquals(false, gate.isActive(Facts()))
  }

  @Test
  fun `no gate, or an unreadable one, is no gate`() {
    assertEquals(null, ProjectGate.parse(null))
    assertEquals(null, ProjectGate.parse("not json"))
  }

  @Test
  fun `a package json lists dependencies of every kind and nothing else`() {
    val text =
      """{"name":"app","dependencies":{"a":"1"},"devDependencies":{"b":"1"},
        "peerDependencies":{"c":"1"},"optionalDependencies":{"d":"1"},"scripts":{"e":"x"}}"""
    assertEquals(setOf("a", "b", "c", "d"), ProjectGate.dependencyNames(text))
    assertEquals(emptySet<String>(), ProjectGate.dependencyNames("{"))
  }

  @Test
  fun `the files that can change the answer are the ones named and the package json`() {
    assertEquals(listOf("x.json", "package.json"), gate("""{"dependsOn":[],"fileExists":["x.json"]}""").watchedPaths)
  }

  @Test
  fun `workspace members are read from either workspaces shape`() {
    val listed = WorkspacePackages.patterns("""{"workspaces":["app/panel","libs/*"]}""")
    assertEquals(listOf("app/panel", "libs/*"), listed)
    assertEquals(listOf("a"), WorkspacePackages.patterns("""{"workspaces":{"packages":["a"]}}"""))
    assertEquals(emptyList<String>(), WorkspacePackages.patterns("{}"))
  }
}
