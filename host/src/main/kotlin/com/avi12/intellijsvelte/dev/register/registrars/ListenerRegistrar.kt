package com.avi12.intellijsvelte.dev.register.registrars

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.contributions.ContributionKind
import com.avi12.intellijsvelte.dev.register.loader
import com.avi12.intellijsvelte.ide.subscribeUntyped
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.JDOMUtil
import com.intellij.util.messages.MessageBus
import com.intellij.util.messages.Topic

private fun topicOf(contribution: Contribution): Topic<*> {
  val holder = contribution.topicClass ?: error("its topic is unknown to the IDE's metadata")
  val field = contribution.topicField ?: error("its topic is unknown to the IDE's metadata")
  return contribution.loader
    .loadClass(holder)
    .getField(field)
    .get(null) as? Topic<*>
    ?: error("$holder.$field is not a message bus topic")
}

/** Subscribes a `<listener>` of the descriptor to its topic: the application's bus, or each of the projects'. */
internal fun subscribeListener(
  contribution: Contribution,
  parent: Disposable,
  projects: List<Project>
) {
  val element = JDOMUtil.load(contribution.xml)
  val className = element.getAttributeValue("class") ?: error("names no class (class=\"...\")")
  val type = contribution.loader.loadClass(className)
  val topic = topicOf(contribution)
  val isProjectListener = contribution.kind == ContributionKind.PROJECT_LISTENER
  val buses: List<Pair<MessageBus, Project?>> =
    if (isProjectListener) {
      projects.map { it.messageBus to it }
    } else {
      listOf(ApplicationManager.getApplication().messageBus to null)
    }
  for ((bus, project) in buses) {
    subscribeUntyped(bus.connect(parent), topic, instantiate(type, project))
  }
}
