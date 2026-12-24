package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.FrameSide
import com.avi12.intellijsvelte.webview.theme.ThemePalette
import com.avi12.intellijsvelte.webview.theme.VscodeVariables
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color

class PageShimTest {
  private val palette =
    ThemePalette(
      isDark = true,
      background = Color(30, 31, 34),
      foreground = Color(188, 190, 196),
      accent = Color(53, 116, 240),
      selection = Color(33, 66, 131, 128),
      border = Color(57, 59, 64),
      fontFamily = "Inter",
      fontSize = 13
    )

  @Test
  fun `the script is put before anything the page runs`() {
    assertEquals("<head><script>go()</script><title>", PageShim.inject("<head><title>", "go()"))
    assertEquals("<HTML lang=\"en\"><script>go()</script><body>", PageShim.inject("<HTML lang=\"en\"><body>", "go()"))
    assertEquals("<!doctype html><script>go()</script><p>", PageShim.inject("<!doctype html><p>", "go()"))
    assertEquals("<script>go()</script><p>Hi</p>", PageShim.inject("<p>Hi</p>", "go()"))
  }

  @Test
  fun `a script cannot close its own tag`() {
    val injected = PageShim.inject("", "var end = \"</script>\";")
    assertEquals("<script>var end = \"<\\/script>\";</script>", injected)
  }

  @Test
  fun `the script is made for one page, with its way to the host, its theme and its height reports`() {
    val script = PageShim.script("host(payload);", palette.toJson(), PageFit.HEIGHT)
    assertTrue(script.contains("function send(signal) { var payload = JSON.stringify(signal); host(payload); }"))
    assertTrue(script.contains("window.acquireVsCodeApi = function"))
    assertTrue(script.contains("\"--ide-background\":\"#1e1f22\""))
    assertTrue(script.contains("if (true) {"))
    assertTrue(PageShim.script("host(payload);", palette.toJson(), PageFit.NONE).contains("if (false) {"))
    assertFalse(script.contains("/*"), script)
  }

  @Test
  fun `the page reports the one side its view follows, the style's before the attribute's`() {
    fun reports(fit: PageFit) = PageShim.script("host(payload);", palette.toJson(), fit).split("if (true) {").size - 1
    assertEquals(listOf(0, 1, 1), listOf(PageFit.NONE, PageFit.HEIGHT, PageFit.WIDTH).map(::reports))
    assertEquals(PageFit.WIDTH, PageFit.of(FrameSide.WIDTH, isAutoHeight = true))
    assertEquals(PageFit.HEIGHT, PageFit.of(null, isAutoHeight = true))
  }

  @Test
  fun `the theme is the same values under the ide's names and vs code's`() {
    val variables = palette.variables()
    assertEquals("#1e1f22", variables["--ide-background"])
    assertEquals(variables["--ide-background"], variables["--vscode-editor-background"])
    assertEquals(variables["--ide-foreground"], variables["--vscode-editor-foreground"])
    assertEquals("#3574f0", variables["--vscode-focusBorder"])
    assertEquals("#21428380", variables["--ide-selection"])
    assertEquals("#393b40", variables["--ide-border"])
    assertEquals("\"Inter\", system-ui, sans-serif", variables["--vscode-font-family"])
    assertEquals("13px", variables["--ide-font-size"])
  }

  @Test
  fun `the theme carries the vs code variables a webview reads, derived from the ide's colours`() {
    val variables = palette.variables()
    assertEquals("#1e1f22", variables["--vscode-sideBar-background"])
    assertEquals("#393b40", variables["--vscode-widget-border"])
    assertEquals("#3574f0", variables["--vscode-textLink-foreground"])
    assertEquals("transparent", variables["--vscode-contrastBorder"])
    assertTrue(variables.keys.containsAll(listOf("--vscode-charts-red", "--vscode-input-background")))
    assertEquals("vscode-dark", VscodeVariables.bodyClass(true))
    assertEquals("vscode-light", VscodeVariables.bodyClass(false))
  }

  @Test
  fun `a mix is the first colour by a share of it over the second`() {
    assertEquals(Color(128, 128, 128), VscodeVariables.mix(Color.WHITE, Color.BLACK, 50))
    assertEquals(Color.BLACK, VscodeVariables.mix(Color.WHITE, Color.BLACK, 0))
  }

  @Test
  fun `what the page says is a message for the plugin or its height, and anything else is dropped`() {
    val message = PageSignal.parse("""{"kind":"message","data":{"type":"ready"}}""")
    assertEquals("ready", (message as PageSignal.Message).data.member("type").stringOrNull())
    assertEquals(PageSignal.Message(JsonNull), PageSignal.parse("""{"kind":"message"}"""))
    assertEquals(PageSignal.Height(321), PageSignal.parse("""{"kind":"height","height":320.2}"""))
    assertEquals(PageSignal.Width(80), PageSignal.parse("""{"kind":"width","width":79.5}"""))
    assertNull(PageSignal.parse("""{"kind":"height","height":-4}"""))
    assertNull(PageSignal.parse("""{"kind":"height","height":"tall"}"""))
    assertNull(PageSignal.parse("""{"kind":"quit"}"""))
    assertNull(PageSignal.parse("not json"))
  }

  @Test
  fun `data for the page is handed over as a JSON literal`() {
    assertEquals(
      "window.intellijSvelte && window.intellijSvelte.receive(\"a\\\"b\");",
      PageShim.receiveCall(JsonString("a\"b"))
    )
  }
}
