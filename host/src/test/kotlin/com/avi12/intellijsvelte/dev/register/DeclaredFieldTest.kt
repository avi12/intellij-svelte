package com.avi12.intellijsvelte.dev.register

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private open class Base {
  val version = "1"
}

private open class Middle : Base() {
  val name = "plugin"
}

private class Leaf : Middle()

class DeclaredFieldTest {
  @Test
  fun `finds a field a superclass declares, at any depth`() {
    assertEquals(Middle::class.java, declaredFieldOf(Leaf::class.java, "name")?.declaringClass)
    assertEquals(Base::class.java, declaredFieldOf(Leaf::class.java, "version")?.declaringClass)
  }

  @Test
  fun `says nothing for a field no class declares`() {
    assertNull(declaredFieldOf(Leaf::class.java, "vendor"))
  }
}
