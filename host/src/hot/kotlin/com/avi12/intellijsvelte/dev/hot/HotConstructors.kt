package com.avi12.intellijsvelte.dev.hot

import sun.reflect.ReflectionFactory
import java.lang.invoke.MethodHandles
import java.lang.invoke.MethodType
import java.lang.reflect.Constructor
import java.lang.reflect.InvocationTargetException
import java.util.concurrent.ConcurrentHashMap

/** How a class starts its objects, by the constructor of its superclass that it calls, as that constructor's descriptor. */
private val STARTERS =
  object : ClassValue<ConcurrentHashMap<String, Constructor<*>>>() {
    override fun computeValue(type: Class<*>) = ConcurrentHashMap<String, Constructor<*>>()
  }

/**
 * `Constructor.newInstance` as a handle of fixed arity, to give it the array of arguments as it is: a constructor made for
 * serialization has to be called through its own `newInstance`, and a spread would copy the array first.
 */
private val NEW_INSTANCE =
  MethodHandles
    .lookup()
    .unreflect(Constructor::class.java.getMethod("newInstance", Array<Any>::class.java))
    .asFixedArity()

/**
 * Makes the objects of a constructor the running class has no slot for (`tooling/crates/host-hot/src/jvm/classes/fields/methods/ctor.rs`).
 * The JVM cannot add a constructor to a class that runs, so the object is allocated and started through the superclass's
 * constructor alone; the rewritten construction site then runs the rest of the new constructor on it.
 */
object HotConstructors {
  /** A new object of [owner], started by the constructor of its superclass that [parentDescriptor] names, given [arguments]. */
  @JvmStatic
  fun allocate(
    owner: Class<*>,
    parentDescriptor: String,
    arguments: Array<Any?>
  ): Any {
    val started = STARTERS.get(owner).computeIfAbsent(parentDescriptor) { starter(owner, it) }
    try {
      return NEW_INSTANCE.invokeWithArguments(started, arguments)
    } catch (failure: InvocationTargetException) {
      throw failure.targetException
    }
  }

  /** A new object of [owner] made whole by another of its constructors, the one [descriptor] names, given [arguments]. */
  @JvmStatic
  fun construct(
    owner: Class<*>,
    descriptor: String,
    arguments: Array<Any?>
  ): Any = run(declared(owner, descriptor), arguments)

  /** A new object of [owner] made whole by its constructor that is new as well, which the factory class [factory] makes. */
  @JvmStatic
  fun through(
    owner: Class<*>,
    factory: String,
    arguments: Array<Any?>
  ): Any {
    val make = Class.forName(factory, true, owner.classLoader).methods.first { it.name == "make" }
    return MethodHandles.lookup().unreflect(make).invokeWithArguments(listOf<Any?>(null, null) + arguments)
  }

  private fun run(
    constructor: Constructor<*>,
    arguments: Array<Any?>
  ): Any = MethodHandles.lookup().unreflectConstructor(constructor).invokeWithArguments(arguments.asList())

  private fun declared(
    type: Class<*>,
    descriptor: String
  ): Constructor<*> {
    val wanted = MethodType.fromMethodDescriptorString(descriptor, type.classLoader).parameterList()
    return type.declaredConstructors.first { it.parameterTypes.asList() == wanted }.apply { isAccessible = true }
  }

  private fun starter(
    owner: Class<*>,
    parentDescriptor: String
  ): Constructor<*> {
    val parent = checkNotNull(owner.superclass) { "${owner.name} has no superclass" }
    val started = declared(parent, parentDescriptor)
    return ReflectionFactory.getReflectionFactory().newConstructorForSerialization(owner, started).apply {
      isAccessible = true
    }
  }
}
