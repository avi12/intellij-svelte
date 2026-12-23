package com.avi12.intellijsvelte.run.console

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.execution.filters.ConsoleFilterProvider
import com.intellij.execution.filters.Filter
import com.intellij.execution.filters.HyperlinkInfo
import com.intellij.ide.BrowserUtil
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import java.nio.file.Path

/** Gives every console of the project the links of the app's providers. */
class HostConsoleFilterProvider :
  ConsoleFilterProvider,
  HostExtension {
  override fun getDefaultFilters(project: Project): Array<Filter> = arrayOf(HostConsoleFilter(project))
}

/**
 * Asks the app about each printed line, on the console's background thread. A line printed again is not asked again,
 * so its links keep working however often it repeats.
 */
internal class HostConsoleFilter(
  private val project: Project
) : Filter,
  HostExtension {
  private val cache = VersionCache<Pair<String, String>, Stamp, JsonValue>(REMEMBERED)

  override fun applyFilter(
    line: String,
    entireLength: Int
  ): Filter.Result? {
    val text = line.trimEnd('\n', '\r')
    val specs =
      LanguageKind.CONSOLE_LINKS.active(project).filter {
        ConsoleLink.isWanted(text, it.settings.member(Field.CONTAINS).stringsOrEmpty())
      }
    if (specs.isEmpty()) {
      return null
    }
    val lineStart = entireLength - line.length
    val items = specs.flatMap { linksOf(it, text, lineStart) }
    return items.takeIf { it.isNotEmpty() }?.let { Filter.Result(it) }
  }

  private fun linksOf(
    spec: ProviderSpec,
    text: String,
    lineStart: Int
  ): List<Filter.ResultItem> {
    val answer =
      cache.get(spec.provider to text, Stamp.of(project, LanguageKind.CONSOLE_LINKS, 0)) {
        NodeQuery.request(
          project,
          MessageType.CONSOLE_LINKS,
          jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.TEXT to text.toJson())
        )
      }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val value = NodeQuery.arrived(answer, isOnUiThread, TIMEOUT_MS) ?: return emptyList()
    return ConsoleLink.parseAll(value, text.length).map {
      Filter.ResultItem(lineStart + it.start, lineStart + it.end, hyperlinkOf(spec.provider, text, it))
    }
  }

  private fun hyperlinkOf(
    provider: String,
    text: String,
    link: ConsoleLink
  ): HyperlinkInfo =
    HyperlinkInfo { project ->
      link.url?.let(BrowserUtil::browse)
      link.path?.let { open(project, it, link) }
      if (link.isClickable) {
        NodeQuery.request(
          project,
          MessageType.CONSOLE_LINK_CLICK,
          jsonObject(
            Field.PROVIDER to provider.toJson(),
            Field.TEXT to text.toJson(),
            Field.START to link.start.toJson(),
            Field.END to link.end.toJson()
          )
        )
      }
    }

  private fun open(
    project: Project,
    path: String,
    link: ConsoleLink
  ) {
    val resolved = project.basePath?.let { Path.of(it).resolve(path) } ?: Path.of(path)
    val file = LocalFileSystem.getInstance().findFileByNioFile(resolved) ?: return
    OpenFileDescriptor(project, file, link.line, link.column).navigate(true)
  }

  private companion object {
    const val REMEMBERED = 512
    const val TIMEOUT_MS = 1000L
  }
}
