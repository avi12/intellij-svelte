package com.avi12.intellijsvelte.ui.widgets.dialog

import com.avi12.intellijsvelte.ui.layout.position.surface.SurfacePanel
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.DialogWrapper
import com.intellij.openapi.ui.ValidationInfo
import javax.swing.JComponent

/** How the user ended a dialog; the app closing it is not reported. */
internal enum class DialogResult { OK, CANCEL }

/** The IDE's modal dialog around the app's content: OK and Cancel, and an error the app says blocks OK. */
internal class HostDialog(
  project: Project?,
  private val content: JComponent,
  private val onResult: (DialogResult) -> Unit,
  private val onGone: () -> Unit
) : DialogWrapper(project, true) {
  var error: String? = null
    set(value) {
      field = value
      initValidation()
    }

  init {
    init()
  }

  fun setTexts(
    title: String,
    okText: String?,
    cancelText: String?
  ) {
    setTitle(title)
    okText?.let(::setOKButtonText)
    cancelText?.let(::setCancelButtonText)
  }

  /** Ends the dialog without reporting a result: the app asked for it. */
  fun closeByApp() = close(CANCEL_EXIT_CODE)

  override fun createCenterPanel(): JComponent = SurfacePanel().also { it.content = content }

  override fun doValidate(): ValidationInfo? = error?.let { ValidationInfo(it) }

  override fun doOKAction() {
    super.doOKAction()
    if (isOK) {
      onResult(DialogResult.OK)
    }
  }

  override fun doCancelAction() {
    super.doCancelAction()
    onResult(DialogResult.CANCEL)
  }

  override fun dispose() {
    super.dispose()
    onGone()
  }
}
