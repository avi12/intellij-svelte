package com.avi12.intellijsvelte.dev.register

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

// Fields of their own, as the platform's classes have them, which the development rewrite leaves where they are
private open class Base {
  @JvmField
  val version = "1"
}

private open class Middle : Base() {
  @JvmField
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
