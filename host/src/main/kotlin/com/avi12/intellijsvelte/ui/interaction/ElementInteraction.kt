package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.access.Accessibility
import com.avi12.intellijsvelte.ui.interaction.keyboard.InputMethods
import com.avi12.intellijsvelte.ui.interaction.pointer.Inertness
import com.avi12.intellijsvelte.ui.interaction.pointer.PointerReach
import com.avi12.intellijsvelte.ui.interaction.pointer.WindowDrag
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollItems
import com.avi12.intellijsvelte.ui.interaction.selection.TextSelection
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter

/** What any element takes from its style for the pointer, the keyboard and scrolling, whatever its widget. */
internal object ElementInteraction {
  fun apply(node: UiNode) {
    val interaction = node.style.interaction
    val component = node.component
    PointerReach.set(component, PointerReach.of(interaction))
    Inertness.apply(component, interaction.isInert)
    WindowDrag.apply(component, interaction.isWindowDragged)
    ScrollItems.set(component, interaction.scroll)
    if (component is ScrollArea) {
      component.scrollBy(interaction.scroll)
      ScrollbarPainter.apply(component, ScrollbarLook.from(node.style))
    }
    TextSelection.apply(node.widget.control, interaction.userSelect)
    InputMethods.apply(node.widget.control, interaction.imeMode)
    Accessibility.speakAs(node, interaction.speakAs)
  }
}
