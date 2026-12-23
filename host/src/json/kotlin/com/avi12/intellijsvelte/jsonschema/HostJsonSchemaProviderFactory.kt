package com.avi12.intellijsvelte.jsonschema

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.json.JsonFileType
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.testFramework.LightVirtualFile
import com.jetbrains.jsonSchema.extension.JsonSchemaFileProvider
import com.jetbrains.jsonSchema.extension.JsonSchemaProviderFactory
import com.jetbrains.jsonSchema.extension.SchemaType
import com.jetbrains.jsonSchema.ide.JsonSchemaService
import java.util.concurrent.ConcurrentHashMap

/** The plugin's `<name>.json-schema.ts` schemas, for the JSON plugin to validate, complete and document files with. */
class HostJsonSchemaProviderFactory :
  JsonSchemaProviderFactory,
  HostExtension {
  override fun getProviders(project: Project): List<JsonSchemaFileProvider> {
    val schemas = project.service<HostJsonSchemas>()
    return schemas.providers()
  }
}

/** One schema as the JSON plugin sees it. */
private class SpecProvider(
  private val spec: JsonSchemaSpec,
  private val file: VirtualFile?
) : JsonSchemaFileProvider,
  HostExtension {
  override fun isAvailable(file: VirtualFile): Boolean = spec.covers(file.path)

  override fun getName(): String = spec.name

  override fun getSchemaFile(): VirtualFile? = file

  override fun getSchemaType(): SchemaType =
    when (spec.source) {
      is SchemaSource.Remote -> SchemaType.remoteSchema
      is SchemaSource.Inline -> SchemaType.embeddedSchema
    }

  override fun getRemoteSource(): String? = (spec.source as? SchemaSource.Remote)?.url

  override fun getPresentableName(): String = spec.name
}

/**
 * The schemas of one project: an inline schema keeps its file while its text stays the same, so the JSON plugin's
 * parsed schema is reused, and the JSON plugin reads them anew when a development run changes them.
 */
@Service(Service.Level.PROJECT)
internal class HostJsonSchemas(
  private val project: Project
) : Disposable {
  private val inlineFiles = ConcurrentHashMap<String, LightVirtualFile>()

  @Volatile
  private var shown: List<JsonSchemaSpec>? = null

  init {
    project.service<ProviderChanges>().listen(this) {
      val isNarrowed = shown != null && shown !== JsonSchemaSpec.all
      if (isNarrowed) {
        JsonSchemaService.Impl.get(project).reset()
      }
    }
  }

  fun providers(): List<JsonSchemaFileProvider> {
    val specs = JsonSchemaSpec.all.takeIf { project.service<ProjectGateService>().isActive }.orEmpty()
    shown = JsonSchemaSpec.all
    inlineFiles.keys.retainAll(specs.map { it.provider }.toSet())
    return specs.map { SpecProvider(it, fileOf(it)) }
  }

  private fun fileOf(spec: JsonSchemaSpec): VirtualFile? =
    when (val source = spec.source) {
      is SchemaSource.Remote -> {
        VirtualFileManager.getInstance().findFileByUrl(source.url)
      }

      is SchemaSource.Inline -> {
        inlineFiles.compute(spec.provider) { _, kept ->
          kept?.takeIf { it.content.toString() == source.text }
            ?: LightVirtualFile("${spec.provider}.schema.json", JsonFileType.INSTANCE, source.text)
        }
      }
    }

  override fun dispose() = Unit
}
