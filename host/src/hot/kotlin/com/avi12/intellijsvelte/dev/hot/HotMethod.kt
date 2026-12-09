package com.avi12.intellijsvelte.dev.hot

import java.lang.invoke.CallSite
import java.lang.invoke.ConstantCallSite
import java.lang.invoke.MethodHandle
import java.lang.invoke.MethodHandles
import java.lang.invoke.MethodType
import java.lang.reflect.Modifier
import java.util.Base64

/** The name of the one method of every generated class. */
private const val CALL = "call"

private fun requireGenerated(name: String) = require(name == CALL) { "$name is no generated call" }

/** What starts the entry of a class in the table of a dispatch; no base64 text holds it. */
private const val ENTRY_MARK = "@"

/** A method body of `owner` that the rewrite moved out, defined as a hidden nest mate so it keeps its access. */
private fun defined(
  lookup: MethodHandles.Lookup,
  owner: Class<*>,
  chunks: List<String>,
  type: MethodType
): MethodHandle {
  val inside = MethodHandles.privateLookupIn(owner, lookup)
  val bytes = Base64.getDecoder().decode(chunks.joinToString(""))
  val hidden = inside.defineHiddenClass(bytes, false, MethodHandles.Lookup.ClassOption.NESTMATE)
  return hidden.findStatic(hidden.lookupClass(), "run", type)
}

private fun supertypesOf(type: Class<*>): Sequence<Class<*>> {
  val classes = generateSequence(type) { it.superclass }.toList()
  val interfaces =
    generateSequence(classes.flatMap { it.interfaces.asList() }) { level ->
      level.flatMap { it.interfaces.asList() }.takeIf { it.isNotEmpty() }
    }
  return classes.asSequence() + interfaces.flatten()
}

/**
 * Picks the body a receiver runs: the nearest of its supertypes that has a moved body in the table, or else declares
 * the method itself.
 */
private class Dispatch(
  private val lookup: MethodHandles.Lookup,
  private val name: String,
  private val type: MethodType,
  private val bodies: Map<String, List<String>>
) {
  private val picked =
    object : ClassValue<MethodHandle>() {
      override fun computeValue(receiver: Class<*>): MethodHandle = find(receiver)
    }

  fun pick(receiver: Any): MethodHandle = picked.get(receiver.javaClass)

  private fun find(receiver: Class<*>): MethodHandle {
    val taken = type.dropParameterTypes(0, 1)
    for (candidate in supertypesOf(receiver)) {
      val chunks = bodies[candidate.name]
      val isMoved = chunks != null
      if (isMoved) {
        return defined(lookup, candidate, chunks, type.changeParameterType(0, candidate)).asType(type)
      }
      val declared =
        candidate.declaredMethods.firstOrNull {
          val isNamed = it.name == name && it.returnType == taken.returnType()
          isNamed && it.parameterTypes.contentEquals(taken.parameterArray()) && !Modifier.isAbstract(it.modifiers)
        } ?: continue
      return MethodHandles.privateLookupIn(candidate, lookup).unreflect(declared).asType(type)
    }
    throw AbstractMethodError("${receiver.name}.$name$type")
  }
}

/**
 * The bootstrap methods of the classes the development rewrite generates for methods a running class has no slot for
 * (`tooling/crates/host-hot/src/jvm/classes/fields/methods.rs`).
 */
object HotMethod {
  /** One body, run as it is. */
  @JvmStatic
  fun direct(
    lookup: MethodHandles.Lookup,
    name: String,
    type: MethodType,
    owner: Class<*>,
    vararg chunks: String
  ): CallSite {
    requireGenerated(name)
    return ConstantCallSite(defined(lookup, owner, chunks.asList(), type))
  }

  /** A virtual method: `table` is, per class with a moved body, its marked name and then its chunks. */
  @JvmStatic
  fun dispatch(
    lookup: MethodHandles.Lookup,
    name: String,
    type: MethodType,
    method: String,
    vararg table: String
  ): CallSite {
    requireGenerated(name)
    val bodies = mutableMapOf<String, MutableList<String>>()
    var entry = ""
    for (text in table) {
      val isEntry = text.startsWith(ENTRY_MARK)
      if (isEntry) {
        entry = text.removePrefix(ENTRY_MARK)
        continue
      }
      bodies.getOrPut(entry) { mutableListOf() }.add(text)
    }
    val pick =
      MethodHandles
        .lookup()
        .findVirtual(Dispatch::class.java, "pick", MethodType.methodType(MethodHandle::class.java, Any::class.java))
        .bindTo(Dispatch(lookup, method, type, bodies))
        .asType(MethodType.methodType(MethodHandle::class.java, type.parameterType(0)))
    return ConstantCallSite(MethodHandles.foldArguments(MethodHandles.exactInvoker(type), pick))
  }

  /**
   * What a moved body may not reach itself: `super`, and what its class inherits. `wanted` is the calling class, how
   * the member is reached, the class that declares it and its name.
   */
  @JvmStatic
  fun member(
    lookup: MethodHandles.Lookup,
    name: String,
    type: MethodType,
    vararg wanted: Any
  ): CallSite {
    requireGenerated(name)
    val (caller, kind, target) = wanted
    val member = wanted.last()
    check(caller is Class<*> && target is Class<*> && member is String) { "Not a member of a class: $name" }
    val inside = MethodHandles.privateLookupIn(caller, lookup)
    val received = { type.dropParameterTypes(0, 1) }
    val handle =
      when (kind) {
        "super" -> {
          // A method of the platform that gained an override asks for it first: not when it is called from the override
          HotOverrides.bypassing(
            inside.findSpecial(target, member, received(), caller),
            keyOf(member, received().toMethodDescriptorString())
          )
        }

        "virtual" -> {
          inside.findVirtual(caller, member, received())
        }

        "static" -> {
          inside.findStatic(caller, member, type)
        }

        "get" -> {
          inside.findGetter(caller, member, type.returnType())
        }

        "set" -> {
          inside.findSetter(caller, member, type.parameterType(1))
        }

        "getStatic" -> {
          inside.findStaticGetter(caller, member, type.returnType())
        }

        else -> {
          inside.findStaticSetter(caller, member, type.parameterType(0))
        }
      }
    return ConstantCallSite(handle.asType(type))
  }
}
