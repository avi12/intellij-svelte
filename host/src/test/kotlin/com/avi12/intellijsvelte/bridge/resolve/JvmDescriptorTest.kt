package com.avi12.intellijsvelte.bridge.resolve

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class JvmDescriptorTest {
  @Test
  fun `a method descriptor splits into its parameters and result`() {
    val shape = JvmDescriptor.parseMethod("(Lcom/intellij/openapi/project/Project;I[BZ)Ljava/lang/String;")
    assertEquals(
      listOf(
        JvmType.Reference("com.intellij.openapi.project.Project"),
        JvmType.Primitive('I'),
        JvmType.ArrayOf(JvmType.Primitive('B')),
        JvmType.Primitive('Z')
      ),
      shape.parameters
    )
    assertEquals(JvmType.Reference("java.lang.String"), shape.result)
  }

  @Test
  fun `a descriptor read from a method is the one the model carries`() {
    val method = String::class.java.getMethod("substring", Int::class.javaPrimitiveType, Int::class.javaPrimitiveType)
    assertEquals("(II)Ljava/lang/String;", JvmDescriptor.of(method))
    assertEquals(
      "(Ljava/lang/String;)V",
      JvmDescriptor.of(StringBuilder::class.java.getConstructor(String::class.java))
    )
  }

  @Test
  fun `an array of arrays and a nested class name parse`() {
    val shape = JvmDescriptor.parseMethod("([[JLa/B\$C;)V")
    assertEquals(JvmType.ArrayOf(JvmType.ArrayOf(JvmType.Primitive('J'))), shape.parameters[0])
    assertEquals(JvmType.Reference("a.B\$C"), shape.parameters[1])
  }

  @Test
  fun `a malformed descriptor names itself in the error`() {
    val failure = assertThrows(IllegalArgumentException::class.java) { JvmDescriptor.parseMethod("(Q)V") }
    assertEquals(true, failure.message?.contains("(Q)V"))
  }
}
