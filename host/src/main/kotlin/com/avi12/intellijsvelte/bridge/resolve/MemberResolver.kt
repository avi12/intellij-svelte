package com.avi12.intellijsvelte.bridge.resolve

import com.avi12.intellijsvelte.bridge.BridgeFailure
import java.lang.invoke.MethodHandle
import java.lang.invoke.MethodHandles
import java.lang.reflect.Constructor
import java.lang.reflect.Field
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import java.util.concurrent.ConcurrentHashMap

/**
 * Finds the public member a call names and keeps its method handle: a method is looked up on the type's public
 * supertypes when the object's own class is not public (an `Impl` behind an interface), so a call never fails on access.
 */
internal class MemberResolver(
  private val loader: () -> ClassLoader
) {
  /** What was found through one loader. Another loader starts another, so a late find of the former is never served. */
  private class Found(
    val loader: ClassLoader?
  ) {
    val handles = ConcurrentHashMap<Any, MethodHandle>()
    val classes = ConcurrentHashMap<String, Class<*>>()
  }

  @Volatile private var latest = Found(null)

  fun classNamed(name: String): Class<*> {
    val found = current()
    return found.classes.getOrPut(name) {
      runCatching { Class.forName(name, false, found.loader) }.getOrElse {
        throw BridgeFailure(
          "class $name is not on the IDE's class path (is it in a plugin this one depends on, or in `java`?)"
        )
      }
    }
  }

  /** The loader to ask now; what an earlier one answered is dropped, so its classes can be collected. */
  @Synchronized
  private fun current(): Found {
    val classLoader = loader()
    val isReplaced = classLoader !== latest.loader
    if (isReplaced) {
      latest = Found(classLoader)
    }
    return latest
  }

  fun methods(
    owner: Class<*>,
    name: String,
    isStatic: Boolean
  ): List<Method> =
    owner.methods
      .filter { it.name == name && Modifier.isStatic(it.modifiers) == isStatic && !it.isBridge }
      .mapNotNull(::accessible)
      .distinctBy { JvmDescriptor.of(it) }

  fun constructors(owner: Class<*>): List<Constructor<*>> = owner.constructors.toList()

  fun field(
    owner: Class<*>,
    name: String
  ): Field =
    runCatching { owner.getField(name) }.getOrElse {
      throw BridgeFailure("${owner.name} has no public field '$name'")
    }

  fun handleOf(method: Method): MethodHandle =
    latest.handles.getOrPut(method) { MethodHandles.publicLookup().unreflect(method) }

  fun handleOf(constructor: Constructor<*>): MethodHandle =
    latest.handles.getOrPut(constructor) { MethodHandles.publicLookup().unreflectConstructor(constructor) }

  private fun accessible(method: Method): Method? {
    if (Modifier.isPublic(method.declaringClass.modifiers)) {
      return method
    }
    return supertypesOf(method.declaringClass)
      .filter { Modifier.isPublic(it.modifiers) }
      .firstNotNullOfOrNull { type -> type.methods.firstOrNull { sameSignature(it, method) } }
  }

  private fun sameSignature(
    first: Method,
    second: Method
  ) = first.name == second.name && first.parameterTypes.contentEquals(second.parameterTypes)

  private fun supertypesOf(type: Class<*>): List<Class<*>> =
    (type.interfaces.toList() + listOfNotNull(type.superclass)).flatMap { listOf(it) + supertypesOf(it) }
}
