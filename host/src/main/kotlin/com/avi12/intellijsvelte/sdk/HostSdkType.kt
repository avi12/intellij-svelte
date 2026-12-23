package com.avi12.intellijsvelte.sdk

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.SettingsEntries
import com.avi12.intellijsvelte.wire.Field
import com.intellij.execution.configurations.GeneralCommandLine
import com.intellij.execution.process.CapturingProcessHandler
import com.intellij.icons.AllIcons
import com.intellij.openapi.projectRoots.AdditionalDataConfigurable
import com.intellij.openapi.projectRoots.SdkAdditionalData
import com.intellij.openapi.projectRoots.SdkModel
import com.intellij.openapi.projectRoots.SdkModificator
import com.intellij.openapi.projectRoots.SdkType
import com.intellij.openapi.util.SystemInfo
import org.jdom.Element
import java.nio.file.Path
import javax.swing.Icon

private const val VERSION_TIMEOUT_MILLISECONDS = 10_000

private val sdks = SettingsEntries("sdks")

/** An SDK type answered from the plugin's `.sdk` entrypoint; the build writes a subclass per file that names it. */
open class HostSdkType(
  id: String,
  private val sdk: String
) : SdkType(id),
  HostExtension {
  private val spec: SdkSpec? get() = SdkSpec.of(sdks.of(sdk))

  override fun getPresentableName(): String = sdks.textOf(sdk, Field.TITLE) ?: sdk

  override fun getIcon(): Icon = sdks.textOf(sdk, Field.ICON)?.let(IconResolver::resolve) ?: AllIcons.Nodes.PpJdk

  override fun isValidSdkHome(path: String): Boolean = executableOf(path) != null

  override fun suggestHomePaths(): Collection<String> =
    spec?.homesUnder(System.getProperty("user.home")).orEmpty().filter(::isValidSdkHome)

  override fun suggestHomePath(): String? = suggestHomePaths().firstOrNull()

  override fun suggestSdkName(
    currentSdkName: String?,
    sdkHome: String
  ): String = listOfNotNull(presentableName, getVersionString(sdkHome)).joinToString(" ")

  override fun getVersionString(sdkHome: String): String? {
    val executable = executableOf(sdkHome) ?: return null
    val arguments = spec?.versionArguments.orEmpty()
    val command = GeneralCommandLine(executable.toString()).withParameters(arguments)
    val output = runCatching { CapturingProcessHandler(command).runProcess(VERSION_TIMEOUT_MILLISECONDS) }
    return output.map { SdkSpec.versionIn(it.stdout + it.stderr) }.getOrNull()
  }

  override fun createAdditionalDataConfigurable(
    sdkModel: SdkModel,
    sdkModificator: SdkModificator
  ): AdditionalDataConfigurable? = null

  override fun saveAdditionalData(
    additionalData: SdkAdditionalData,
    additional: Element
  ) = Unit

  private fun executableOf(home: String): Path? = spec?.executableIn(Path.of(home), SystemInfo.isWindows)
}
