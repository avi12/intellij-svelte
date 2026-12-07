package com.avi12.intellijsvelte.completion.inline

import com.intellij.codeInsight.inline.completion.InlineCompletionProviderPresentation
import com.intellij.openapi.project.Project
import javax.swing.JComponent
import javax.swing.JLabel

/** The hint over ghost text says [name] beside the keys that accept it. */
internal fun namedPresentation(name: String): InlineCompletionProviderPresentation =
  object : InlineCompletionProviderPresentation {
    override fun getTooltip(project: Project?): JComponent = JLabel(name)
  }
