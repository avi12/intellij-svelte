package com.avi12.intellijsvelte.ide

import com.intellij.util.messages.MessageBusConnection
import com.intellij.util.messages.Topic

/** `MessageBusConnection.subscribe` as the JVM sees it: a topic whose listener class is only known at run time. */
private val SUBSCRIBE = MessageBusConnection::class.java.getMethod("subscribe", Topic::class.java, Any::class.java)

/** Subscribes a listener found by reflection to its topic; the topic checks the listener's type as it calls it. */
internal fun subscribeUntyped(
  connection: MessageBusConnection,
  topic: Topic<*>,
  listener: Any
) {
  SUBSCRIBE.invoke(connection, topic, listener)
}
