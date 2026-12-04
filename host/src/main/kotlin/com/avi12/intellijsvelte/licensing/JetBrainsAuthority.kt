package com.avi12.intellijsvelte.licensing

import java.io.ByteArrayInputStream
import java.security.PublicKey
import java.security.cert.CertPathBuilder
import java.security.cert.CertStore
import java.security.cert.CertificateFactory
import java.security.cert.CollectionCertStoreParameters
import java.security.cert.PKIXBuilderParameters
import java.security.cert.TrustAnchor
import java.security.cert.X509CertSelector
import java.security.cert.X509Certificate

private const val ROOTS = "/license/jetbrains-roots.pem"
private const val X509 = "X.509"

/** The certificates of JetBrains' two license roots, which every license and ticket chains to. */
internal object JetBrainsAuthority : CertificateAuthority {
  private val factory by lazy { CertificateFactory.getInstance(X509) }

  private val anchors by lazy {
    val roots = checkNotNull(JetBrainsAuthority::class.java.getResourceAsStream(ROOTS)) { "$ROOTS is missing" }
    roots.use { stream ->
      factory.generateCertificates(stream).map { TrustAnchor(it as X509Certificate, null) }.toSet()
    }
  }

  override fun keyOf(
    certificate: ByteArray,
    intermediates: List<ByteArray>,
    isCurrent: Boolean
  ): PublicKey? =
    runCatching {
      val leaf = read(certificate)
      val selector = X509CertSelector().apply { this.certificate = leaf }
      val parameters = PKIXBuilderParameters(anchors, selector)
      parameters.isRevocationEnabled = false
      if (!isCurrent) {
        // Checked as of the day it was issued, so an old key stays one
        parameters.date = leaf.notBefore
      }
      val chain = listOf(leaf) + intermediates.map(::read)
      parameters.addCertStore(CertStore.getInstance("Collection", CollectionCertStoreParameters(chain)))
      CertPathBuilder.getInstance("PKIX").build(parameters)
      leaf.publicKey
    }.getOrNull()

  private fun read(bytes: ByteArray): X509Certificate =
    factory.generateCertificate(ByteArrayInputStream(bytes)) as X509Certificate
}
