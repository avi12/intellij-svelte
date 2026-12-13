package com.avi12.intellijsvelte.media

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

// The cases of native/crates/media-sniff/src/tests.rs: the two sniffers read one table and must answer alike
class MediaSnifferTest {
  private fun text(value: String) = value.toByteArray(Charsets.ISO_8859_1)

  private fun bytes(vararg values: Int) = ByteArray(values.size) { values[it].toByte() }

  private fun ftyp(
    brand: String,
    vararg compatible: String
  ): ByteArray {
    val size = 16 + compatible.size * 4
    val brands = compatible.joinToString("")
    return bytes(0, 0, 0, size) + text("ftyp$brand") + ByteArray(4) + text(brands)
  }

  private fun kind(head: ByteArray) = MediaSniffer.sniff(head)

  @Test
  fun `the fixed signatures are recognised`() {
    assertEquals(MediaKind.PNG, kind(bytes(0x89, 'P'.code, 'N'.code, 'G'.code, 13, 10, 26, 10, 0)))
    assertEquals(MediaKind.JPEG, kind(bytes(0xff, 0xd8, 0xff, 0xe0)))
    assertEquals(MediaKind.GIF, kind(text("GIF89a\u0001\u0000")))
    assertEquals(MediaKind.TIFF, kind(text("II*\u0000\u0008\u0000\u0000\u0000")))
    assertEquals(MediaKind.OGG, kind(text("OggS\u0000\u0002")))
    assertEquals(MediaKind.ICO, kind(bytes(0, 0, 1, 0, 1, 0, 16, 16)))
    assertEquals(MediaKind.ICO, kind(bytes(0, 0, 2, 0, 1, 0, 16, 16)))
    assertEquals(null, kind(bytes(0, 0, 3, 0, 1, 0, 16, 16)))
    assertEquals(MediaKind.BMP, kind(text("BM6") + ByteArray(7) + bytes(0x36, 0, 0, 0) + ByteArray(8)))
  }

  @Test
  fun `the form of a riff file decides`() {
    assertEquals(MediaKind.WEBP, kind(text("RIFF\u0010\u0000\u0000\u0000WEBPVP8 ")))
    assertEquals(MediaKind.AVI, kind(text("RIFF\u0010\u0000\u0000\u0000AVI LIST")))
    assertEquals(null, kind(text("RIFF\u0010\u0000\u0000\u0000WAVEfmt ")))
  }

  @Test
  fun `the brand of an iso file decides`() {
    assertEquals(MediaKind.MP4, kind(ftyp("isom", "mp42")))
    assertEquals(MediaKind.MOV, kind(ftyp("qt  ")))
    assertEquals(MediaKind.M4V, kind(ftyp("M4V ")))
    assertEquals(MediaKind.AVIF, kind(ftyp("avif")))
    assertEquals(MediaKind.AVIF, kind(ftyp("mif1", "miaf", "avif")))
    assertEquals(MediaKind.HEIC, kind(ftyp("mif1", "heic")))
    assertEquals(null, kind(ftyp("M4A ")))
  }

  @Test
  fun `webm is told from matroska by its doc type`() {
    assertEquals(MediaKind.WEBM, kind(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84) + text("webm")))
    assertEquals(MediaKind.MATROSKA, kind(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x88) + text("matroska")))
  }

  @Test
  fun `an svg is found after its prolog`() {
    assertEquals(MediaKind.SVG, kind(text("<svg xmlns=\"x\"></svg>")))
    val prolog = bytes(0xef, 0xbb, 0xbf) + text("\n<?xml version=\"1.0\"?>\n<!-- a <svg> -->\n<!DOCTYPE svg>\n  <svg>")
    assertEquals(MediaKind.SVG, kind(prolog))
    assertEquals(null, kind(text("<svgfoo>")))
    assertEquals(null, kind(text("<html><svg></svg></html>")))
    assertEquals(null, kind(text("<!-- never closed")))
  }

  @Test
  fun `empty, truncated and other files are nothing`() {
    assertEquals(null, kind(ByteArray(0)))
    assertEquals(null, kind(bytes(0x89, 'P'.code)))
    assertEquals(null, kind(text("BM")))
    assertEquals(null, kind(text("ftyp")))
    assertEquals(null, kind(text("just some text, not a movie")))
  }

  @Test
  fun `a kind accepts the extensions of its content in any case`() {
    assertTrue(MediaKind.JPEG.accepts("JPEG"))
    assertTrue(MediaKind.MP4.accepts("mov"))
    assertFalse(MediaKind.PNG.accepts("webm"))
    assertEquals("webm", MediaKind.WEBM.extension)
  }
}
