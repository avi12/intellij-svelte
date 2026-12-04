package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class MenuModelTest {
  private val model =
    MenuModel.parse(
      JsonReader(
        """{"items":[
          {"id":"top","parentId":null,"type":"normal","title":"Top","contexts":["file"]},
          {"id":"pick","parentId":null,"type":"checkbox","title":"Pick","contexts":["selection"],"isSelected":true},
          {"id":"in","parentId":"top","type":"separator","title":"","contexts":["all"]}]}"""
      ).readDocument()
    )

  private fun idsIn(
    place: MenuPlace,
    hasSelection: Boolean = false,
    parentId: String? = null
  ) = model.childrenOf(parentId, place, hasSelection).map { it.id }

  @Test
  fun `an item shows only in the places of its contexts`() {
    assertEquals(listOf("top"), idsIn(MenuPlace.FILE))
    assertEquals(emptyList<String>(), idsIn(MenuPlace.EDITOR))
    assertEquals(listOf("pick"), idsIn(MenuPlace.EDITOR, hasSelection = true))
    assertEquals(listOf("in"), idsIn(MenuPlace.TAB, parentId = "top"))
  }

  @Test
  fun `a parent has children`() {
    assertEquals(true, model.hasChildren("top"))
    assertEquals(false, model.hasChildren("pick"))
  }
}
