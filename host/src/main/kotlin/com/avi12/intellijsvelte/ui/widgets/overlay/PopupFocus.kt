package com.avi12.intellijsvelte.ui.widgets.overlay

import com.intellij.openapi.actionSystem.CustomShortcutSet
import com.intellij.openapi.project.DumbAwareAction
import com.intellij.openapi.wm.IdeFocusManager
import com.intellij.util.ui.UIUtil
import javax.swing.JComponent
import javax.swing.JTree
import javax.swing.LayoutFocusTraversalPolicy
import javax.swing.text.JTextComponent

private const val INTO_THE_TREE = "DOWN"

/** Gives the keyboard to the first control of a popup that opened, and lets Down in its search field go on to its tree. */
internal fun focusFirstControl(content: JComponent) {
  val field = UIUtil.findComponentOfType(content, JTextComponent::class.java)
  val first = field ?: LayoutFocusTraversalPolicy().getFirstComponent(content) ?: return
  val focus = IdeFocusManager.getGlobalInstance()
  focus.requestFocus(first, true)
  val searchField = field ?: return
  val tree = UIUtil.findComponentOfType(content, JTree::class.java) ?: return
  DumbAwareAction
    .create { focus.requestFocus(tree, true) }
    .registerCustomShortcutSet(CustomShortcutSet.fromString(INTO_THE_TREE), searchField)
}
