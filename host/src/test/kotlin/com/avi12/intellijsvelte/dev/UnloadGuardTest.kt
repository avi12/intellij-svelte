package com.avi12.intellijsvelte.dev

import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.openapi.extensions.PluginId
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy

class UnloadGuardTest {
  private val own = PluginId.getId("com.example.own")

  private fun descriptor(id: PluginId): IdeaPluginDescriptor =
    Proxy.newProxyInstance(javaClass.classLoader, arrayOf(IdeaPluginDescriptor::class.java)) { _, method, _ ->
      check(method.name == "getPluginId") { "the guard reads only the id, not ${method.name}" }
      id
    } as IdeaPluginDescriptor

  @Test
  fun `the contributions are taken back when the own plugin is about to unload`() {
    val calls = mutableListOf<String>()
    UnloadGuard(own) { calls += "taken back" }.beforePluginUnload(descriptor(own), isUpdate = true)
    assertEquals(listOf("taken back"), calls)
  }

  @Test
  fun `another plugin unloading leaves them alone`() {
    val calls = mutableListOf<String>()
    val other = descriptor(PluginId.getId("com.example.other"))
    UnloadGuard(own) { calls += "taken back" }.beforePluginUnload(other, isUpdate = false)
    assertEquals(emptyList<String>(), calls)
  }
}
