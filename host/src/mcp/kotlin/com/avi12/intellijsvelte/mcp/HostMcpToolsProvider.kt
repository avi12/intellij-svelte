package com.avi12.intellijsvelte.mcp

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.secrets.hostPluginName
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.mcpserver.McpTool
import com.intellij.mcpserver.McpToolCallResult
import com.intellij.mcpserver.McpToolCallResultContent
import com.intellij.mcpserver.McpToolCategory
import com.intellij.mcpserver.McpToolDescriptor
import com.intellij.mcpserver.McpToolSchema
import com.intellij.mcpserver.McpToolsProvider
import com.intellij.mcpserver.mcpFail
import com.intellij.mcpserver.projectOrNull
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.future.await
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

/**
 * The plugin's `<name>.language-model-tool.ts` tools in the IDE's MCP server. The list is read from the settings on
 * each ask, so a development run's edit of a tool's description or schema is what the server lists next.
 */
class HostMcpToolsProvider :
  McpToolsProvider,
  HostExtension {
  override fun getTools(): List<McpTool> = ToolSpec.all.map(::HostMcpTool)
}

/** One tool: its descriptor from the build, and a call that asks the app of the project the agent works in. */
private class HostMcpTool(
  private val spec: ToolSpec
) : McpTool {
  override val descriptor: McpToolDescriptor =
    McpToolDescriptor(
      name = spec.provider,
      title = spec.title,
      description = spec.description,
      displayDescription = spec.description,
      category = McpToolCategory(hostPluginId, hostPluginId, false, false, hostPluginName, hostPluginName),
      fullyQualifiedName = "$hostPluginId.${spec.provider}",
      inputSchema =
        McpToolSchema.ofPropertiesMap(
          objectOf(spec.properties),
          spec.required,
          objectOf(spec.definitions),
          DEFINITIONS_PATH
        )
    )

  override suspend fun call(args: JsonObject): McpToolCallResult {
    val project = currentCoroutineContext().projectOrNull ?: mcpFail(NO_PROJECT)
    val request = toolRequest(spec.provider, args.toString())
    val answer =
      runCatching { NodeQuery.request(project, MessageType.INVOKE_LANGUAGE_MODEL_TOOL, request).await() }
    val failure = answer.exceptionOrNull()
    if (failure is CancellationException) {
      throw failure
    }
    val result =
      answer.fold(
        onSuccess = ToolAnswer::of,
        onFailure = { ToolAnswer(describeFailure(it.cause ?: it), null, true) }
      )
    return McpToolCallResult(
      arrayOf(McpToolCallResultContent.Text(result.text)),
      result.structured?.let(::objectOf),
      result.isError
    )
  }

  private companion object {
    // Where zod's `toJSONSchema` puts shared definitions, which its `$ref`s name
    const val DEFINITIONS_PATH = "\$defs"
    const val NO_PROJECT = "No open project runs this plugin: open one in the IDE, then call the tool again"

    fun objectOf(text: String): JsonObject = Json.parseToJsonElement(text).jsonObject
  }
}
