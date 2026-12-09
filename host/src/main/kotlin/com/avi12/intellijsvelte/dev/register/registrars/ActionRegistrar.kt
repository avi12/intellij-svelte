package com.avi12.intellijsvelte.dev.register.registrars

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.register.loader
import com.intellij.openapi.Disposable
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.Anchor
import com.intellij.openapi.actionSystem.Constraints
import com.intellij.openapi.actionSystem.DefaultActionGroup
import com.intellij.openapi.actionSystem.KeyboardShortcut
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.keymap.KeymapManager
import com.intellij.openapi.keymap.KeymapUtil
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.util.JDOMUtil
import org.jdom.Element

/** The `anchor` of `<add-to-group>`, as the descriptor writes it. */
private enum class GroupAnchor(
  val xmlName: String,
  val anchor: Anchor
) {
  FIRST("first", Anchor.FIRST),
  LAST("last", Anchor.LAST),
  BEFORE("before", Anchor.BEFORE),
  AFTER("after", Anchor.AFTER);

  companion object {
    fun of(name: String?): GroupAnchor = entries.firstOrNull { it.xmlName == name } ?: LAST
  }
}

private fun newAction(
  element: Element,
  loader: ClassLoader
): AnAction {
  val className = element.getAttributeValue("class") ?: error("names no class (class=\"...\")")
  val action = instantiate(loader.loadClass(className), null) as? AnAction ?: error("$className is not an AnAction")
  val presentation = action.templatePresentation
  element.getAttributeValue("text")?.let { presentation.text = it }
  element.getAttributeValue("description")?.let { presentation.description = it }
  element.getAttributeValue("icon")?.let { presentation.icon = IconResolver.resolve(it) }
  return action
}

private fun newGroup(
  element: Element,
  loader: ClassLoader
): AnAction {
  val className = element.getAttributeValue("class")
  val hasClass = className != null
  if (hasClass) {
    val group = instantiate(loader.loadClass(className), null)
    return group as? AnAction ?: error("$className is not an AnAction")
  }
  val isPopup = element.getAttributeValue("popup") == "true"
  return DefaultActionGroup(element.getAttributeValue("text"), isPopup)
}

private fun addToGroup(
  action: AnAction,
  child: Element,
  parent: Disposable
) {
  val manager = ActionManager.getInstance()
  val groupId = child.getAttributeValue("group-id") ?: error("<add-to-group> names no group-id")
  val group =
    manager.getAction(groupId) as? DefaultActionGroup
      ?: error("the IDE has no group $groupId to add to: check its id in the IDE's actions")
  val constraints =
    Constraints(GroupAnchor.of(child.getAttributeValue("anchor")).anchor, child.getAttributeValue("relative-to-action"))
  group.add(action, constraints, manager)
  Disposer.register(parent) { group.remove(action, manager) }
}

private fun addShortcut(
  id: String,
  child: Element,
  parent: Disposable
) {
  val keymapName = child.getAttributeValue("keymap") ?: KeymapManager.DEFAULT_IDEA_KEYMAP
  val keymap = KeymapManager.getInstance().getKeymap(keymapName) ?: error("the IDE has no keymap $keymapName")
  val first = child.getAttributeValue("first-keystroke")
  val stroke =
    first?.let(KeymapUtil::getKeyStroke) ?: error("\"$first\" is not a keystroke, write it as \"control alt T\"")
  val second = child.getAttributeValue("second-keystroke")?.let(KeymapUtil::getKeyStroke)
  val shortcut = KeyboardShortcut(stroke, second)
  keymap.addShortcut(id, shortcut)
  Disposer.register(parent) { keymap.removeShortcut(id, shortcut) }
}

/** Registers an `<action>` or `<group>` of the descriptor, with its groups and shortcuts; the parent takes all back. */
internal fun registerAction(
  contribution: Contribution,
  plugin: PluginDescriptor,
  parent: Disposable
) {
  val element = JDOMUtil.load(contribution.xml)
  val id = element.getAttributeValue("id") ?: error("<${element.name}> has no id")
  val action =
    when (element.name) {
      "action" -> newAction(element, contribution.loader)
      "group" -> newGroup(element, contribution.loader)
      else -> error("<${element.name}> is neither an <action> nor a <group>")
    }
  val manager = ActionManager.getInstance()
  manager.registerAction(id, action, plugin.pluginId)
  Disposer.register(parent) { manager.unregisterAction(id) }
  for (child in element.children) {
    when (child.name) {
      "add-to-group" -> addToGroup(action, child, parent)
      "keyboard-shortcut" -> addShortcut(id, child, parent)
    }
  }
}
