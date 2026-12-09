package com.avi12.intellijsvelte.bridge.callbacks

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.ListenerProxy
import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueDecoder
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import java.lang.reflect.InvocationHandler
import java.lang.reflect.Method
import java.lang.reflect.Proxy
import java.util.concurrent.ConcurrentHashMap

/** What the app answered, with the objects it names, still there when the app has let go of them. */
internal class CallbackAnswer(
  val json: JsonValue,
  val objects: HandleTable
)

/** Asks the app about one call of an interface it implements, and waits; null when no answer came. */
internal fun interface CallbackAsk {
  fun ask(data: Map<String, JsonValue>): CallbackAnswer?
}

/**
 * The interfaces the app implements (`bridge.implement`): one object per callback id, so what was added to the platform
 * can be removed again. A method the app does not implement keeps its default body, else answers false, zero or null.
 */
internal class Callbacks(
  private val classNamed: (String) -> Class<*>,
  private val policy: ApiPolicy,
  private val encoder: ValueEncoder,
  private val asking: CallbackAsk
) {
  private val made = ConcurrentHashMap<Int, Any>()

  fun implement(
    json: JsonObject,
    expected: Class<*>
  ): Any {
    val id = json.requireInt(Field.CALLBACK_TAG)
    val type = classNamed(json.requireString(Field.CLASS))
    if (!expected.isAssignableFrom(type)) {
      throw BridgeFailure("expected a ${expected.name}, got an implementation of ${type.name}")
    }
    val methods =
      json.members[Field.METHODS]
        ?.itemsOrEmpty()
        ?.mapNotNull { it.stringOrNull() }
        ?.toSet()
    return made.getOrPut(id) {
      policy.checkImplementable(type)
      Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { proxy, method, arguments ->
        answer(id, methods, proxy, method, arguments)
      }
    }
  }

  fun clear() {
    made.clear()
  }

  private fun answer(
    id: Int,
    methods: Set<String>?,
    proxy: Any,
    method: Method,
    arguments: Array<Any?>?
  ): Any? {
    val isObjectMethod = method.declaringClass == Any::class.java
    if (isObjectMethod) {
      return ListenerProxy.objectMethod(proxy, method, arguments)
    }
    // One function implements the abstract method; an object, the methods it names
    val isImplemented = methods?.contains(method.name) ?: !method.isDefault
    if (!isImplemented) {
      return if (method.isDefault) {
        INVOKE_DEFAULT.invoke(null, proxy, method, arguments)
      } else {
        ListenerProxy.zeroOf(method.returnType)
      }
    }
    val data =
      mapOf(
        Field.CALLBACK_ID to id.toJson(),
        Field.METHOD to method.name.toJson(),
        Field.ARGS to JsonArray(arguments.orEmpty().map { encoder.encode(it) })
      )
    val answered = asking.ask(data)
    val value = answered?.json?.member(Field.VALUE) ?: JsonNull
    val isEmpty = answered == null || value == JsonNull || method.returnType == Void.TYPE
    return if (isEmpty) {
      ListenerProxy.zeroOf(method.returnType)
    } else {
      ValueDecoder(answered.objects, emptyList(), this).decode(value, method.returnType)
    }
  }
}

/** Runs an interface's own body of a method; called through reflection, which takes the arguments as the array they are. */
private val INVOKE_DEFAULT =
  InvocationHandler::class.java.getMethod("invokeDefault", Any::class.java, Method::class.java, Array<Any?>::class.java)
