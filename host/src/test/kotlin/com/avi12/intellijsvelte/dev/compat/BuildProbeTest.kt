package com.avi12.intellijsvelte.dev.compat

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BuildProbeTest {
  @Test
  fun `a build that has every member lets the apply go on`() {
    assertEquals(null, probe(Capability.entries.toSet()) { true })
  }

  @Test
  fun `each missing member stops the apply and is named`() {
    for (capability in Capability.entries) {
      for (member in capability.members) {
        val failure = probe(setOf(capability)) { it != member }
        assertEquals(SwapFailure(SwapFailureReason.API_MISSING, member.toString()), failure)
      }
    }
  }

  @Test
  fun `a member of a capability the apply does not use stops nothing`() {
    assertEquals(null, probe(setOf(Capability.REGISTRATION)) { it in Capability.REGISTRATION.members })
  }

  @Test
  fun `a linkage or reflection error anywhere in the causes is a change of the build`() {
    assertEquals(true, isBuildChange(RuntimeException(NoSuchMethodError("gone"))))
    assertEquals(true, isBuildChange(IllegalAccessException()))
    assertEquals(false, isBuildChange(IllegalStateException("names no implementation class")))
    assertEquals(false, isBuildChange(ClassNotFoundException("a.Typo")))
  }

  @Test
  fun `a class the loader lacks counts as missing`() {
    assertEquals(false, isPresent(Member("no.such.Type", "run", 0), javaClass.classLoader))
    assertEquals(true, isPresent(Member("java.lang.String", "length", 0), javaClass.classLoader))
  }
}
