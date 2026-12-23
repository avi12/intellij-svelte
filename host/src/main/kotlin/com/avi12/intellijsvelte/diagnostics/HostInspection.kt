package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInspection.GlobalInspectionContext
import com.intellij.codeInspection.InspectionManager
import com.intellij.codeInspection.LocalInspectionTool
import com.intellij.codeInspection.LocalQuickFix
import com.intellij.codeInspection.ProblemDescriptor
import com.intellij.codeInspection.ProblemDescriptorBase
import com.intellij.codeInspection.ProblemHighlightType
import com.intellij.codeInspection.SuppressQuickFix
import com.intellij.codeInspection.ex.ExternalAnnotatorBatchInspection
import com.intellij.codeInspection.options.OptPane
import com.intellij.codeInspection.options.OptionController
import com.intellij.openapi.application.ReadAction
import com.intellij.openapi.components.service
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import org.jdom.Element
import java.util.concurrent.ConcurrentHashMap

/**
 * The inspection of one diagnostics provider. `plugin.xml` declares this one class once per provider, each time
 * under that provider's short name, display name and default level, which is what lists it in Settings > Editor >
 * Inspections. In the editor it does nothing itself: [HostExternalAnnotator] reads its state from the profile. In a
 * batch run (Code > Inspect Code) the platform calls [checkFile] outside a read action, and it asks the app there.
 */
class HostInspection :
  LocalInspectionTool(),
  ExternalAnnotatorBatchInspection,
  HostExtension {
  private val spec
    get() = LanguageKind.DIAGNOSTICS.providers.firstOrNull { it.shortName == shortName }

  /** The settings the user changed, as text: kept in the profile, so a changed default reaches who never did. */
  private val stored = ConcurrentHashMap<String, String>()

  private val declared
    get() =
      spec
        ?.settings
        ?.member(Field.OPTIONS)
        ?.let(InspectionOption::parseAll)
        .orEmpty()

  /** What the app is sent for this inspection. */
  internal val optionValues: JsonObject get() = InspectionOption.valuesOf(declared, stored)

  override fun getStaticDescription(): String? = spec?.settings?.member(Field.DESCRIPTION)?.stringOrNull()

  override fun getOptionsPane(): OptPane = optionsPaneOf(declared)

  override fun getOptionController(): OptionController =
    OptionController.of(
      { key -> declared.firstOrNull { it.key == key }?.let { shownValue(it.valueOf(stored[key])) } },
      { key, value -> remember(key, value.toString()) }
    )

  override fun readSettings(node: Element) {
    stored.clear()
    for (child in node.getChildren(OPTION_ELEMENT)) {
      val name = child.getAttributeValue(NAME_ATTRIBUTE)
      val value = child.getAttributeValue(VALUE_ATTRIBUTE)
      val isComplete = name != null && value != null
      if (isComplete) {
        stored[name] = value
      }
    }
  }

  override fun writeSettings(node: Element) {
    for ((name, value) in stored.toSortedMap()) {
      node.addContent(Element(OPTION_ELEMENT).setAttribute(NAME_ATTRIBUTE, name).setAttribute(VALUE_ATTRIBUTE, value))
    }
  }

  override fun getBatchSuppressActions(element: PsiElement?): Array<SuppressQuickFix> =
    arrayOf(SuppressDiagnostic(shortName, false), SuppressDiagnostic(shortName, true))

  private fun remember(
    key: String,
    value: String
  ) {
    val option = declared.firstOrNull { it.key == key } ?: return
    val isDefault = option.valueOf(value) == option.default
    if (isDefault) {
      stored.remove(key)
    } else {
      stored[key] = value
    }
  }

  override fun checkFile(
    file: PsiFile,
    context: GlobalInspectionContext,
    manager: InspectionManager
  ): Array<ProblemDescriptor> {
    val provider = spec ?: return ProblemDescriptor.EMPTY_ARRAY
    val snapshot =
      ReadAction.computeBlocking<DocumentSnapshot?, RuntimeException> {
        val virtualFile = file.virtualFile?.takeIf { provider.covers(it.path) }
        val document = file.viewProvider.document
        virtualFile?.let { covered -> document?.let { DocumentSnapshot.of(covered, it) } }
      } ?: return ProblemDescriptor.EMPTY_ARRAY
    val service = file.project.service<DiagnosticsService>()
    val options = mapOf(provider to optionValues)
    val found = service.diagnose(snapshot, listOf(provider), BATCH_TIMEOUT_MS, options)[provider].orEmpty()
    val diagnostics = found.filterNot { Suppression.isSuppressed(snapshot.text, it.start, shortName) }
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
          diagnostic.tag?.let { highlightTypeOf(it) } ?: highlightTypeOf(diagnostic.severity),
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
    const val OPTION_ELEMENT = "option"
    const val NAME_ATTRIBUTE = "name"
    const val VALUE_ATTRIBUTE = "value"
  }
}
