package com.avi12.intellijsvelte.webview.assets

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path

class AssetServerTest {
  @TempDir
  lateinit var folder: Path

  private val root: Path
    get() = folder.resolve("site")

  private val secret: Path
    get() = folder.resolve("secret.txt")

  @BeforeEach
  fun writeSite() {
    Files.createDirectories(root.resolve("assets"))
    Files.writeString(root.resolve("index.html"), "<!doctype html><html><head><title>Page</title></head></html>")
    Files.writeString(root.resolve("assets/app one.js"), "run()")
    Files.writeString(secret, "secret")
  }

  private fun server(source: WebViewSource): AssetServer = AssetServer(source as WebViewSource.Local) { "shim()" }

  private fun text(response: AssetResponse): String = response.body.toString(Charsets.UTF_8)

  @Test
  fun `a url path names the file under the root, decoded`() {
    assertEquals(root.resolve("assets/app one.js"), AssetPaths.resolve(root, "/assets/app%20one.js"))
    assertEquals(root.resolve("a+b.js"), AssetPaths.resolve(root, "/a+b.js"))
    assertEquals("/assets/app%20one.js", AssetPaths.urlPath(root, root.resolve("assets/app one.js")))
  }

  @Test
  fun `a path that leaves the root is refused, however it is spelled`() {
    val escapes =
      listOf(
        "/../secret.txt",
        "/assets/../../secret.txt",
        "/%2e%2e/secret.txt",
        "/..%2fsecret.txt",
        "/..%5csecret.txt",
        "/${secret.toString().replace('\\', '/')}",
        "//${secret.toString().replace('\\', '/')}",
        "/assets/%00.js"
      )
    for (escape in escapes) {
      val resolved = AssetPaths.resolve(root, escape)
      val isHarmless = resolved == null || (resolved.startsWith(root) && !Files.exists(resolved))
      assertTrue(isHarmless, "$escape resolved to $resolved")
    }
    assertNull(AssetPaths.resolve(root, "/../secret.txt"))
    assertNull(AssetPaths.urlPath(root, secret))
  }

  @Test
  fun `a file page is served from its own folder, a folder from its index`() {
    val page = root.resolve("index.html").toString()
    val expected = WebViewSource.Local(root, "/index.html", null)
    assertEquals(expected, WebViewSource.resolve(page, null, null))
    assertEquals(expected, WebViewSource.resolve(root.toString(), null, null))
    val nested = WebViewSource.resolve(root.resolve("assets/app one.js").toString(), null, root.toString())
    assertEquals(WebViewSource.Local(root, "/assets/app%20one.js", null), nested)
  }

  @Test
  fun `a url is remote, and anything that is no page says why`() {
    for (url in listOf("https://example.com/a", "HTTP://localhost:5173")) {
      assertEquals(WebViewSource.Remote(url), WebViewSource.resolve(url, null, null))
    }
    assertEquals(WebViewSource.Empty, WebViewSource.resolve(null, null, null))
    assertTrue(WebViewSource.resolve("index.html", null, null) is WebViewSource.Invalid)
    assertTrue(WebViewSource.resolve(root.resolve("missing.html").toString(), null, null) is WebViewSource.Invalid)
    val outside = WebViewSource.resolve(secret.toString(), null, root.toString())
    assertTrue(outside is WebViewSource.Invalid, "$outside")
  }

  @Test
  fun `html answers carry the page script first, other files are served as they are`() {
    val server = server(WebViewSource.resolve(root.toString(), null, null))
    val page = server.respond("/index.html")
    assertEquals(200, page.status)
    assertEquals("text/html", page.mimeType)
    assertTrue(text(page).contains("<head><script>shim()</script><title>"), text(page))
    val script = server.respond("/assets/app%20one.js")
    assertEquals("text/javascript", script.mimeType)
    assertEquals("run()", text(script))
  }

  @Test
  fun `a missing file is 404 and a file outside the root is 403`() {
    val server = server(WebViewSource.resolve(root.toString(), null, null))
    assertEquals(404, server.respond("/missing.js").status)
    assertEquals(403, server.respond("/../secret.txt").status)
    assertEquals(403, server.respond("/%2e%2e/secret.txt").status)
  }

  @Test
  fun `inline html is the page, with files from the assets root when there is one`() {
    val alone = server(WebViewSource.resolve(null, "<p>Hi</p>", null))
    assertEquals("<script>shim()</script><p>Hi</p>", text(alone.respond("/index.html")))
    assertEquals(404, alone.respond("/assets/app%20one.js").status)
    val rooted = server(WebViewSource.resolve(null, "<p>Hi</p>", root.toString()))
    assertEquals("<script>shim()</script><p>Hi</p>", text(rooted.respond("/index.html")))
    assertEquals("run()", text(rooted.respond("/assets/app%20one.js")))
  }
}
