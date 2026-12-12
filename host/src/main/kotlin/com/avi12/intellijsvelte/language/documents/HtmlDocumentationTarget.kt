package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.language.images.DocumentationImages
import com.intellij.model.Pointer
import com.intellij.platform.backend.documentation.DocumentationResult
import com.intellij.platform.backend.documentation.DocumentationTarget
import com.intellij.platform.backend.presentation.TargetPresentation

/** Documentation the app wrote as HTML, for the popup of a hover or of a completion row. */
internal class HtmlDocumentationTarget(
  private val title: String,
  private val html: String
) : DocumentationTarget {
  override fun createPointer(): Pointer<out DocumentationTarget> = Pointer.hardPointer(this)

  override fun computePresentation(): TargetPresentation = TargetPresentation.builder(title).presentation()

  override fun computeDocumentation(): DocumentationResult =
    DocumentationResult.documentation(DocumentationImages.inline(html))
}
