package com.avi12.intellijsvelte.bridge.resolve

import com.avi12.intellijsvelte.bridge.BridgeFailure
import org.jetbrains.annotations.ApiStatus
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

@ApiStatus.Internal
class InternalFixture {
  fun anything() = Unit
}

class MixedFixture {
  @ApiStatus.Internal
  fun hidden() = Unit

  @ApiStatus.OverrideOnly
  fun implementOnly() = Unit

  fun open() = Unit
}

@ApiStatus.NonExtendable
interface SealedListener

interface OpenListener

class ApiPolicyTest {
  private val strict = ApiPolicy(isInternalAllowed = false)
  private val lenient = ApiPolicy(isInternalAllowed = true)

  @Test
  fun `the class file tells internal members and classes apart from open ones`() {
    val status = readClassStatus(MixedFixture::class.java)
    assertEquals(true, status?.ofMembers?.get("hidden()V")?.isInternal)
    assertEquals(true, status?.ofMembers?.get("implementOnly()V")?.isOverrideOnly)
    assertEquals(null, status?.ofMembers?.get("open()V"))
    assertEquals(true, readClassStatus(InternalFixture::class.java)?.ofClass?.isInternal)
    assertEquals(true, readClassStatus(SealedListener::class.java)?.ofClass?.isNonExtendable)
  }

  @Test
  fun `an internal member is refused with the way to opt in`() {
    val failure =
      assertThrows(BridgeFailure::class.java) {
        strict.checkCall(MixedFixture::class.java, "hidden()V", "MixedFixture#hidden")
      }
    assertTrue(failure.message.orEmpty().contains("allowInternal"), failure.message)
    assertThrows(BridgeFailure::class.java) { strict.checkCall(MixedFixture::class.java, "implementOnly()V", "x") }
    assertThrows(BridgeFailure::class.java) { strict.checkCall(InternalFixture::class.java, "anything()V", "x") }
    strict.checkCall(MixedFixture::class.java, "open()V", "x")
  }

  @Test
  fun `opting in lets internal members through`() {
    lenient.checkCall(MixedFixture::class.java, "hidden()V", "x")
    lenient.checkCall(InternalFixture::class.java, "anything()V", "x")
  }

  @Test
  fun `only an open interface can be implemented`() {
    strict.checkImplementable(OpenListener::class.java)
    assertThrows(BridgeFailure::class.java) { strict.checkImplementable(SealedListener::class.java) }
    assertThrows(BridgeFailure::class.java) { strict.checkImplementable(String::class.java) }
    assertThrows(BridgeFailure::class.java) { strict.checkImplementable(MixedFixture::class.java) }
  }
}
