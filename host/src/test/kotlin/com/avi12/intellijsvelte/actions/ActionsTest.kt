package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class ActionsTest {
  @Test
  fun `an action nobody set has no state to apply`() {
    assertEquals(ActionState(), ActionStateCache().stateOf("com.example.greet"))
  }

  @Test
  fun `a change keeps the parts it does not name`() {
    val cache = ActionStateCache()
    cache.merge("com.example.greet", ActionState(isEnabled = false, text = "Greeting"))
    cache.merge("com.example.greet", ActionState(isSelected = true))
    cache.merge("com.example.greet", ActionState(isEnabled = true))
    assertEquals(
      ActionState(isEnabled = true, isVisible = null, isSelected = true, text = "Greeting"),
      cache.stateOf("com.example.greet")
    )
  }

  @Test
  fun `each action has its own state`() {
    val cache = ActionStateCache()
    cache.merge("com.example.first", ActionState(isVisible = false))
    cache.merge("com.example.second", ActionState(isSelected = true))
    assertEquals(ActionState(isVisible = false), cache.stateOf("com.example.first"))
    assertEquals(ActionState(isSelected = true), cache.stateOf("com.example.second"))
  }

  @Test
  fun `a state is read from the parts a message carries and no others`() {
    val message = """{"actionId":"com.example.greet","isEnabled":false,"text":"Hi","isVisible":"yes"}"""
    val data = JsonReader(message).readDocument()
    assertEquals(ActionState(isEnabled = false, text = "Hi"), stateIn(data))
  }

  @Test
  fun `a context says null or empty for what the place does not have`() {
    val empty = ActionContext(null, emptyList(), null, null, null, null)
    assertEquals(
      """{"path":null,"selectedPaths":[],"selectionStart":null,"selectionEnd":null,"place":null,"isSelected":null}""",
      JsonWriter.write(empty.toJson())
    )
    val full = ActionContext("/app/a.ts", listOf("/app/a.ts", "/app/b.ts"), 2, 5, "EditorPopup", true)
    assertEquals(
      """{"path":"/app/a.ts","selectedPaths":["/app/a.ts","/app/b.ts"],"selectionStart":2,"selectionEnd":5,""" +
        """"place":"EditorPopup","isSelected":true}""",
      JsonWriter.write(full.toJson())
    )
  }

  @Test
  fun `the groups the build lists are read one by one, each once`() {
    assertEquals(listOf("ToolsMenu", "EditorPopupMenu"), ActionGroups.parse("ToolsMenu, EditorPopupMenu,,ToolsMenu"))
    assertEquals(emptyList<String>(), ActionGroups.parse(null))
    assertEquals(emptyList<String>(), ActionGroups.parse(""))
  }

  @Test
  fun `a group the IDE does not have is named, in the order the build listed it`() {
    val known = setOf("ToolsMenu", "EditorPopupMenu")
    assertEquals(emptyList<String>(), ActionGroups.missing(listOf("ToolsMenu"), known::contains))
    val missing = ActionGroups.missing(listOf("VcsGroupz", "ToolsMenu", "Nowhere"), known::contains)
    assertEquals(listOf("VcsGroupz", "Nowhere"), missing)
    val message = ActionGroups.describe(missing)
    assertTrue(message.contains("\"VcsGroupz\", \"Nowhere\""), message)
    assertTrue(message.contains("externalActionGroups"), message)
  }
}
