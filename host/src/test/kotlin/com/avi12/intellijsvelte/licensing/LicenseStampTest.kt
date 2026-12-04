package com.avi12.intellijsvelte.licensing

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.security.KeyPairGenerator
import java.security.Signature
import java.util.Base64

class LicenseStampTest {
  private val pair = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()
  private val stamps = LicenseStamp({ _, _, _ -> pair.public }, now = { NOW })

  private fun encode(bytes: ByteArray) = Base64.getEncoder().encodeToString(bytes)

  private fun sign(text: String): String {
    val signature = Signature.getInstance("SHA1withRSA")
    signature.initSign(pair.private)
    signature.update(text.encodeToByteArray())
    return encode(signature.sign())
  }

  private fun key(
    id: String,
    data: String
  ) = "key:$id-${encode(data.encodeToByteArray())}-${sign(data)}-${encode(byteArrayOf(1))}"

  private fun ticket(
    issuedAt: Long,
    machine: String
  ) = "stamp:m1:$issuedAt:$machine:SHA1withRSA:${sign("$issuedAt:$machine")}:${encode(byteArrayOf(1))}"

  @Test
  fun `a signed key naming its license is a license`() {
    assertTrue(stamps.isValid(key("AB12", """{"licenseId":"AB12"}""")))
    assertFalse(stamps.isValid(key("ZZ99", """{"licenseId":"AB12"}""")))
  }

  @Test
  fun `a license server ticket is fresh and for this machine`() {
    assertTrue(stamps.isValid(ticket(NOW, "m1")))
    assertFalse(stamps.isValid(ticket(NOW, "m2")))
    assertFalse(stamps.isValid(ticket(0, "m1")))
  }

  @Test
  fun `anything else is no license`() {
    assertFalse(stamps.isValid("eval:99999999999999"))
    assertFalse(stamps.isValid("key:broken"))
  }

  @Test
  fun `a certificate that does not chain to JetBrains is refused`() {
    assertNull(JetBrainsAuthority.keyOf(byteArrayOf(1, 2, 3), emptyList(), isCurrent = true))
  }

  private companion object {
    const val NOW = 1_800_000_000_000L
  }
}
