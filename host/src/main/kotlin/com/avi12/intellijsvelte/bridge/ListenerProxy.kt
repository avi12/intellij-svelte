package com.avi12.intellijsvelte.bridge

import java.lang.reflect.Method
import java.lang.reflect.Proxy

/**
 * A listener of any interface that reports each call to [onCall] and answers a method that returns something with
 * the zero of its type (false, 0, null): the app is told about the call, and cannot decide its answer in time.
 */
internal object ListenerProxy {
  fun create(
    listener: Class<*>,
    onCall: (method: String, args: List<Any?>) -> Unit
  ): Any =
    Proxy.newProxyInstance(listener.classLoader, arrayOf(listener)) { proxy, method, args ->
      val isObjectMethod = method.declaringClass == Any::class.java
      if (isObjectMethod) {
        return@newProxyInstance objectMethod(proxy, method, args)
      }
      onCall(method.name, args?.toList().orEmpty())
      zeroOf(method.returnType)
    }

  private fun objectMethod(
    proxy: Any,
    method: Method,
    args: Array<Any?>?
  ): Any =
    when (method.name) {
      "equals" -> proxy === args?.firstOrNull()
      "hashCode" -> System.identityHashCode(proxy)
      else -> "bridge listener of ${proxy.javaClass.interfaces.joinToString { it.name }}"
    }

  private fun zeroOf(type: Class<*>): Any? =
    when (type) {
      java.lang.Boolean.TYPE -> false
      java.lang.Byte.TYPE -> 0.toByte()
      java.lang.Short.TYPE -> 0.toShort()
      java.lang.Character.TYPE -> 0.toChar()
      java.lang.Integer.TYPE -> 0
      java.lang.Long.TYPE -> 0L
      java.lang.Float.TYPE -> 0f
      java.lang.Double.TYPE -> 0.0
      else -> null
    }
}
