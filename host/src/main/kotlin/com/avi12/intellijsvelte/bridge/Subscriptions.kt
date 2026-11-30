package com.avi12.intellijsvelte.bridge

import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.resolve.MemberResolver
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.subscribeUntyped
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.util.messages.MessageBusConnection
import com.intellij.util.messages.Topic
import java.util.concurrent.ConcurrentHashMap

/** Where a topic lives: which message bus carries it. */
internal enum class TopicScope(
  val wireName: String
) {
  PROJECT("project"),
  APPLICATION("application")
}

/** Which topic a subscription listens to: where its constant is, the interface it delivers to, and the bus that carries it. */
internal data class TopicRef(
  val topicClass: String,
  val topicField: String,
  val listenerClass: String,
  val scope: TopicScope
)

/**
 * The listeners the app subscribed: each a connection to the topic's bus whose listener is a proxy of the topic's
 * interface, telling the app about every call with a snapshot of the arguments (objects as handles).
 */
internal class Subscriptions(
  private val project: Project,
  private val parent: Disposable,
  private val resolver: MemberResolver,
  private val policy: ApiPolicy,
  private val encoder: ValueEncoder,
  private val send: HostSender
) {
  private val connections = ConcurrentHashMap<Int, MessageBusConnection>()

  fun subscribe(
    id: Int,
    ref: TopicRef
  ) {
    val topic = resolver.field(resolver.classNamed(ref.topicClass), ref.topicField).get(null) as? Topic<*>
    requireNotNull(topic) { "${ref.topicClass}.${ref.topicField} is not a Topic" }
    val listenerClass = resolver.classNamed(ref.listenerClass)
    policy.checkImplementable(listenerClass)
    val listener = ListenerProxy.create(listenerClass) { method, args -> report(id, method, args) }
    val bus =
      when (ref.scope) {
        TopicScope.PROJECT -> project.messageBus
        TopicScope.APPLICATION -> ApplicationManager.getApplication().messageBus
      }
    val connection = bus.connect(parent)
    subscribeUntyped(connection, topic, listener)
    connections.put(id, connection)?.disconnect()
  }

  fun unsubscribe(id: Int) {
    connections.remove(id)?.disconnect()
  }

  fun unsubscribeAll() {
    connections.keys.toList().forEach(::unsubscribe)
  }

  private fun report(
    id: Int,
    method: String,
    args: List<Any?>
  ) {
    val event =
      jsonObject(
        Field.SUBSCRIPTION_ID to id.toJson(),
        Field.METHOD to method.toJson(),
        Field.ARGS to JsonArray(args.map { encoder.encode(it) })
      )
    send(MessageType.BRIDGE_EVENT, event)
  }
}
