package com.avi12.intellijsvelte.services

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.execution.services.ServiceEventListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import java.util.concurrent.ConcurrentHashMap

/**
 * The items of the plugin's Services groups, asked once per refresh of the kind and kept until the next: the view
 * asks off the UI thread and waits a moment; on it, it takes what has arrived. A refresh or a new run of the app
 * resets every group, so the view asks again.
 */
@Service(Service.Level.PROJECT)
internal class ServiceGroups(
  private val project: Project
) : Disposable {
  private val cache = VersionCache<String, Stamp, JsonValue>(REMEMBERED)
  private val groups = ConcurrentHashMap<String, Class<*>>()

  init {
    project.service<ProviderChanges>().listen(this, ::resetAll)
  }

  /** The group's title as the build wrote it, read again in a development run. */
  fun title(provider: String): String = specOf(provider)?.settings?.member(Field.TITLE)?.stringOrNull() ?: provider

  /** The items of a group; [contributor] is reset when they may have changed. */
  fun items(
    provider: String,
    contributor: Class<*>
  ): List<ServiceNode> {
    groups[provider] = contributor
    val isGone = specOf(provider) == null
    if (isGone) {
      return emptyList()
    }
    val answer =
      cache.get(provider, Stamp.of(project, LanguageKind.SERVICES, 0, provider)) {
        NodeQuery.request(project, MessageType.SERVICE_ITEMS, jsonObject(Field.PROVIDER to provider.toJson()))
      }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val arrived = NodeQuery.arrived(answer, isOnUiThread, TIMEOUT_MS)
    val isLate = arrived == null
    if (isLate) {
      answer.thenRun { reset(contributor) }
      return emptyList()
    }
    return ServiceNode.parseAll(arrived)
  }

  /** Whether the group has an `onOpen`, which an item with no path is opened by. */
  fun canOpen(provider: String): Boolean = specOf(provider)?.settings?.member(Field.CAN_OPEN)?.booleanOrNull() == true

  /** Runs the group's `onOpen` for the item; never waits. */
  fun open(
    provider: String,
    id: String
  ) {
    NodeQuery.request(
      project,
      MessageType.SERVICE_OPEN,
      jsonObject(Field.PROVIDER to provider.toJson(), Field.ID to id.toJson())
    )
  }

  private fun specOf(provider: String) = LanguageKind.SERVICES.active(project).firstOrNull { it.provider == provider }

  private fun resetAll() = groups.values.forEach(::reset)

  private fun reset(contributor: Class<*>) {
    if (!project.isDisposed) {
      project.messageBus
        .syncPublisher(ServiceEventListener.TOPIC)
        .handle(ServiceEventListener.ServiceEvent.createResetEvent(contributor))
    }
  }

  override fun dispose() = groups.clear()

  private companion object {
    const val REMEMBERED = 64
    const val TIMEOUT_MS = 2000L
  }
}
