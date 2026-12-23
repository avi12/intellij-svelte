package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.cosmetics.CosmeticTables
import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.cosmetics.appendBadge
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.projectView.PresentationData
import com.intellij.ide.projectView.ProjectViewNode
import com.intellij.ide.projectView.ProjectViewNodeDecorator
import com.intellij.openapi.components.service

/** The badges, icon and tooltip the app's `<name>.tree.ts` decorators give a node of the project view. */
class HostTreeDecorator :
  ProjectViewNodeDecorator,
  HostExtension {
  override fun decorate(
    node: ProjectViewNode<*>,
    data: PresentationData
  ) {
    val project = node.project ?: return
    val file = node.virtualFile ?: return
    val decoration = project.service<TreeDecorations>().of(file)
    decoration.badges.forEach { data.appendBadge(it.text, it.color?.let(CosmeticTables::themedColor)) }
    decoration.icon?.let(IconResolver::fromWire)?.let { data.setIcon(it) }
    decoration.tooltip?.let { data.tooltip = it }
  }
}
