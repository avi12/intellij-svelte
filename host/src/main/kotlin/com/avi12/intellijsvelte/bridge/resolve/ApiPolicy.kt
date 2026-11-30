package com.avi12.intellijsvelte.bridge.resolve

import com.avi12.intellijsvelte.bridge.BridgeFailure
import java.lang.reflect.Modifier
import java.util.concurrent.ConcurrentHashMap

/**
 * What the bridge refuses: calls into `@ApiStatus.Internal` and `OverrideOnly` members unless the plugin opted in
 * (`bridge: { allowInternal: true }`), and an implementation of a `@NonExtendable` or final type, which no one may make.
 */
internal class ApiPolicy(
  private val isInternalAllowed: Boolean,
  private val readStatus: (Class<*>) -> ClassApiStatus? = ::readClassStatus
) {
  private val statuses = ConcurrentHashMap<Class<*>, ClassApiStatus>()

  fun checkCall(
    owner: Class<*>,
    memberKey: String,
    display: String
  ) {
    if (isInternalAllowed) {
      return
    }
    val status = statusOf(owner)
    val flags = listOf(status.ofClass, status.ofMembers[memberKey] ?: ApiStatusFlags())
    val reason =
      when {
        flags.any { it.isInternal } -> "is @ApiStatus.Internal, which plugins must not use"
        flags.any { it.isOverrideOnly } -> "is @ApiStatus.OverrideOnly, which plugins implement but never call"
        else -> return
      }
    throw BridgeFailure(
      "$display $reason. If you accept that it can change or vanish in any IDE update, " +
        "set bridge: { allowInternal: true } in intellij-svelte.config.ts"
    )
  }

  fun checkImplementable(type: Class<*>) {
    if (!type.isInterface) {
      throw BridgeFailure("${type.name} is a class: only an interface can be listened to through the bridge")
    }
    val isNonExtendable = statusOf(type).ofClass.isNonExtendable
    val isFinal = Modifier.isFinal(type.modifiers)
    val blocker =
      when {
        isFinal -> "final"
        else -> "@ApiStatus.NonExtendable"
      }
    val isClosed = isNonExtendable || isFinal
    if (isClosed) {
      throw BridgeFailure(
        "${type.name} is $blocker: " +
          "it cannot be implemented, so no listener or subclass of it can be made through the bridge"
      )
    }
  }

  private fun statusOf(type: Class<*>) =
    statuses.getOrPut(type) { readStatus(type) ?: ClassApiStatus(ApiStatusFlags(), emptyMap()) }
}

private val UNANNOTATED_PREFIXES = listOf("java.", "javax.", "jdk.", "sun.", "kotlin.", "kotlinx.")

/** The status in the class file of [type]: nothing for the JDK and the Kotlin runtime, which carry none. */
internal fun readClassStatus(type: Class<*>): ClassApiStatus? {
  if (UNANNOTATED_PREFIXES.any { type.name.startsWith(it) }) {
    return null
  }
  val resource = type.name.replace('.', '/') + ".class"
  val loader = type.classLoader ?: ClassLoader.getSystemClassLoader()
  return loader.getResourceAsStream(resource)?.use { ClassFileStatus.parse(it.readBytes()) }
}
