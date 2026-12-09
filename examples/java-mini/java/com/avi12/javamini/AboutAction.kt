package com.avi12.javamini

import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.ui.Messages

/** An action in Kotlin, registered by `java/plugin.xml`. */
class AboutAction : AnAction() {
  override fun actionPerformed(event: AnActionEvent) {
    Messages.showInfoMessage(event.project, "Written in Kotlin", "Java Mini")
  }
}
