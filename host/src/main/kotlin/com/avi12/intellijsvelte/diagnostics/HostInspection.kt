package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.DocumentSnapshot
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInspection.GlobalInspectionContext
import com.intellij.codeInspection.InspectionManager
import com.intellij.codeInspection.LocalInspectionTool
import com.intellij.codeInspection.LocalQuickFix
import com.intellij.codeInspection.ProblemDescriptor
import com.intellij.codeInspection.ProblemDescriptorBase
import com.intellij.codeInspection.ProblemHighlightType
import com.intellij.codeInspection.ex.ExternalAnnotatorBatchInspection
import com.intellij.openapi.application.ReadAction
import com.intellij.openapi.components.service
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiFile

/**
 * The inspection of one diagnostics provider. `plugin.xml` declares this one class once per provider, each time
 * under that provider's short name, display name and default level, which is what lists it in Settings > Editor >
 * Inspections. In the editor it does nothing itself: [HostExternalAnnotator] reads its state from the profile. In a
 * batch run (Code > Inspect Code) the platform calls [checkFile] outside a read action, and it asks the app there.
 */
class HostInspection :
  LocalInspectionTool(),
  ExternalAnnotatorBatchInspection {
  private val spec
    get() = LanguageKind.DIAGNOSTICS.providers.firstOrNull { it.shortName == shortName }

  override fun getStaticDescription(): String? = spec?.settings?.member(Field.DESCRIPTION)?.stringOrNull()

  override fun checkFile(
    file: PsiFile,
    context: GlobalInspectionContext,
    manager: InspectionManager
  ): Array<ProblemDescriptor> {
    val provider = spec ?: return ProblemDescriptor.EMPTY_ARRAY
    val snapshot =
      ReadAction.computeBlocking<DocumentSnapshot?, RuntimeException> {
        val virtualFile = file.virtualFile?.takeIf { provider.covers(it.name) }
        val document = file.viewProvider.document
        virtualFile?.let { covered -> document?.let { DocumentSnapshot.of(covered, it) } }
      } ?: return ProblemDescriptor.EMPTY_ARRAY
    val service = file.project.service<DiagnosticsService>()
    val diagnostics = service.diagnose(snapshot, listOf(provider), BATCH_TIMEOUT_MS)[provider].orEmpty()
    return ReadAction.computeBlocking<Array<ProblemDescriptor>, RuntimeException> {
      val isCurrent = file.isValid && file.viewProvider.document?.modificationStamp == snapshot.version
      describe(file, diagnostics.takeIf { isCurrent }.orEmpty(), snapshot.version)
    }
  }

  private fun describe(
    file: PsiFile,
    diagnostics: List<Diagnostic>,
    version: Long
  ): Array<ProblemDescriptor> =
    diagnostics
      // A problem that is only information exists to offer its fix in the editor; a batch run lists none
      .filter { it.severity != DiagnosticSeverity.INFORMATION }
      .map { diagnostic ->
        ProblemDescriptorBase(
          file,
          file,
          diagnostic.message,
          diagnostic.fixes.map<DiagnosticFix, LocalQuickFix> { TextEditFix(it, version) }.toTypedArray(),
          highlightTypeOf(diagnostic.severity),
          false,
          TextRange(diagnostic.start, diagnostic.end),
          true,
          false
        )
      }.toTypedArray()

  private fun highlightTypeOf(severity: DiagnosticSeverity?): ProblemHighlightType =
    when (severity) {
      DiagnosticSeverity.ERROR -> ProblemHighlightType.ERROR
      DiagnosticSeverity.WARNING -> ProblemHighlightType.WARNING
      DiagnosticSeverity.WEAK_WARNING -> ProblemHighlightType.WEAK_WARNING
      DiagnosticSeverity.INFORMATION, null -> ProblemHighlightType.GENERIC_ERROR_OR_WARNING
    }

  private companion object {
    const val BATCH_TIMEOUT_MS = 30_000L
  }
}
