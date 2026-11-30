package com.avi12.intellijsvelte.bridge

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

interface Greeter {
  fun greeted(
    name: String,
    times: Int
  )

  fun allowed(name: String): Boolean

  fun counted(): Int

  fun label(): String?

  fun optional() = "default"
}

class ListenerProxyTest {
  private val calls = mutableListOf<Pair<String, List<Any?>>>()
  private val greeter = ListenerProxy.create(Greeter::class.java) { method, args -> calls += method to args } as Greeter

  @Test
  fun `each call is reported with its arguments`() {
    greeter.greeted("a", 2)
    assertEquals(listOf("greeted" to listOf<Any?>("a", 2)), calls)
  }

  @Test
  fun `a method that returns something answers the zero of its type, a default method too`() {
    assertEquals(false, greeter.allowed("a"))
    assertEquals(0, greeter.counted())
    assertEquals(null, greeter.label())
    assertEquals(null, greeter.optional())
    assertEquals(4, calls.size)
  }

  @Test
  fun `the methods of Object are not reported`() {
    assertEquals(true, greeter == greeter)
    assertEquals(true, greeter.toString().startsWith("bridge listener"))
    assertEquals(0, calls.size)
  }
}
