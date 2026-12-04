package com.avi12.intellijsvelte.banners

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BannerTest {
  private fun parse(json: String) = Banner.parseAll(JsonReader(json).readDocument())

  @Test
  fun `reads a banner, keeping the place of every action`() {
    val json =
      """[{"bannerId":"a","message":"Hi","status":"warning","isDismissible":true,
        "actions":[{"title":"Fix"},{},{"title":"Later"}]}]"""
    val banner = parse(json).single()
    assertEquals(BannerStatus.WARNING, banner.status)
    assertEquals(listOf("Fix", "", "Later"), banner.actions)
    assertEquals(true, banner.isDismissible)
  }

  @Test
  fun `an unknown status is info, and a banner with no message is none`() {
    assertEquals(BannerStatus.INFO, parse("""[{"bannerId":"a","message":"Hi","status":"loud"}]""").single().status)
    assertEquals(emptyList<Banner>(), parse("""[{"bannerId":"a"}]"""))
  }
}
