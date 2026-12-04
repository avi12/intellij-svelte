package com.avi12.intellijsvelte.licensing

import java.security.PublicKey
import java.security.Signature
import java.util.Base64
import java.util.concurrent.TimeUnit

private const val KEY_PREFIX = "key:"
private const val STAMP_PREFIX = "stamp:"
private const val KEY_PARTS = 4
private const val STAMP_PARTS = 6
private const val KEY_ALGORITHM = "SHA1withRSA"
private val STAMP_FRESHNESS_MS = TimeUnit.HOURS.toMillis(1)

/**
 * Whether a certificate chains to JetBrains, as the public key to check a signature with; null when it does not.
 * [isCurrent] also asks that it has not expired.
 */
internal fun interface CertificateAuthority {
  fun keyOf(
    certificate: ByteArray,
    intermediates: List<ByteArray>,
    isCurrent: Boolean
  ): PublicKey?
}

/**
 * The confirmation stamp the IDE holds for a product, checked as JetBrains' Marketplace sample does: a key from a
 * JetBrains Account or activation code, or a ticket of a license server. Anything else, or anything that fails to
 * verify, is no license.
 */
internal class LicenseStamp(
  private val authority: CertificateAuthority,
  private val now: () -> Long = System::currentTimeMillis
) {
  fun isValid(stamp: String): Boolean =
    runCatching {
      when {
        stamp.startsWith(KEY_PREFIX) -> isKeyValid(stamp.removePrefix(KEY_PREFIX))
        stamp.startsWith(STAMP_PREFIX) -> isTicketValid(stamp.removePrefix(STAMP_PREFIX))
        else -> false
      }
    }.getOrDefault(false)

  private fun isKeyValid(key: String): Boolean {
    val parts = key.split("-")
    val isMalformed = parts.size != KEY_PARTS
    if (isMalformed) {
      return false
    }
    val fields = ArrayDeque(parts)
    val licenseId = fields.removeFirst()
    val licenseData = fields.removeFirst()
    val signature = fields.removeFirst()
    val certificate = fields.removeFirst()
    // A key may be a perpetual fallback for an older IDE, so its certificate need not be current
    val publicKey = authority.keyOf(decode(certificate), emptyList(), isCurrent = false) ?: return false
    val signed = decode(licenseData)
    val isSigned = verify(KEY_ALGORITHM, publicKey, signed, decode(signature))
    return isSigned && "\"licenseId\":\"$licenseId\"" in signed.decodeToString()
  }

  private fun isTicketValid(ticket: String): Boolean {
    val parts = ticket.split(":")
    val isMalformed = parts.size < STAMP_PARTS
    if (isMalformed) {
      return false
    }
    val fields = ArrayDeque(parts)
    val expectedMachine = fields.removeFirst()
    val timeStamp = fields.removeFirst()
    val machine = fields.removeFirst()
    val algorithm = fields.removeFirst()
    val signature = fields.removeFirst()
    val certificate = decode(fields.removeFirst())
    val intermediates = fields.map(::decode)
    val publicKey = authority.keyOf(certificate, intermediates, isCurrent = true) ?: return false
    val issuedAt = timeStamp.toLong()
    val signed = "$issuedAt:$machine".encodeToByteArray()
    val isSigned = verify(algorithm, publicKey, signed, decode(signature))
    val isForThisMachine = expectedMachine == machine
    val isFresh = kotlin.math.abs(now() - issuedAt) < STAMP_FRESHNESS_MS
    return isSigned && isForThisMachine && isFresh
  }

  private fun verify(
    algorithm: String,
    publicKey: PublicKey,
    signed: ByteArray,
    signature: ByteArray
  ): Boolean {
    val verifier = Signature.getInstance(algorithm)
    verifier.initVerify(publicKey)
    verifier.update(signed)
    return verifier.verify(signature)
  }

  private fun decode(text: String): ByteArray = Base64.getMimeDecoder().decode(text)
}
