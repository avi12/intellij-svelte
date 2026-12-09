package com.avi12.intellijsvelte.dev.hot

import org.jetbrains.org.objectweb.asm.ClassReader
import org.jetbrains.org.objectweb.asm.ClassWriter
import org.jetbrains.org.objectweb.asm.Opcodes
import org.jetbrains.org.objectweb.asm.Type
import org.jetbrains.org.objectweb.asm.tree.ClassNode
import org.jetbrains.org.objectweb.asm.tree.InsnList
import org.jetbrains.org.objectweb.asm.tree.InsnNode
import org.jetbrains.org.objectweb.asm.tree.JumpInsnNode
import org.jetbrains.org.objectweb.asm.tree.LabelNode
import org.jetbrains.org.objectweb.asm.tree.LdcInsnNode
import org.jetbrains.org.objectweb.asm.tree.MethodInsnNode
import org.jetbrains.org.objectweb.asm.tree.MethodNode
import org.jetbrains.org.objectweb.asm.tree.TypeInsnNode
import org.jetbrains.org.objectweb.asm.tree.VarInsnNode
import java.lang.instrument.ClassDefinition
import java.util.concurrent.ConcurrentHashMap

private const val BI_FUNCTION = "java/util/function/BiFunction"
private const val METHOD_HANDLE = "java/lang/invoke/MethodHandle"
private const val OBJECT = "java/lang/Object"

/** Where the runtime leaves the function every patched method asks, which only types of the JDK can name. */
internal const val DISPATCH_PROPERTY = "intellij.svelte.hot.overrides"

/** The key a patched method asks with: its name and descriptor. */
internal fun keyOf(
  name: String,
  descriptor: String
): String = "$name$descriptor"

/**
 * Changes the body of a platform method, which a class of the plugin gained an override of: the JVM never lets a loaded
 * class gain a method, so the platform keeps calling the one it knows. The method now first asks the runtime whether the
 * receiver has a body of its own, and runs it if so (`HotOverrides`). Only the body changes, so the JVM redefines it.
 */
internal object HotPatches {
  /** The methods patched so far, by class: a class is patched again from its own bytes with all of them. */
  private val patched = ConcurrentHashMap<Class<*>, MutableSet<String>>()

  /** Whether the method already asks the runtime. */
  fun isPatched(
    type: Class<*>,
    key: String
  ): Boolean = patched[type]?.contains(key) == true

  /** Patches [name] of [type], which declares it. Answers why it cannot, if it cannot. */
  fun patch(
    type: Class<*>,
    name: String,
    descriptor: String
  ): String? {
    val key = keyOf(name, descriptor)
    if (isPatched(type, key)) {
      return null
    }
    val original = originalBytes(type) ?: return "${type.name} has no class file to read"
    val keys = patched.computeIfAbsent(type) { ConcurrentHashMap.newKeySet() }
    val node = ClassNode()
    ClassReader(original).accept(node, 0)
    val wanted = keys + key
    val failure = patchAll(node, type, wanted)
    val hasFailed = failure != null
    if (hasFailed) {
      return failure
    }
    val writer = LoaderWriter(type.classLoader)
    node.accept(writer)
    HotInstrumentation.get().redefineClasses(ClassDefinition(type, writer.toByteArray()))
    keys.add(key)
    return null
  }

  private fun patchAll(
    node: ClassNode,
    type: Class<*>,
    keys: Set<String>
  ): String? {
    for (key in keys) {
      val method = node.methods.firstOrNull { keyOf(it.name, it.desc) == key }
      val isMissing = method == null || method.instructions.size() == 0
      if (isMissing) {
        return "${type.name} has no body of $key to ask from"
      }
      method.instructions.insert(prologue(method, type, key))
    }
    return null
  }

  private fun originalBytes(type: Class<*>): ByteArray? {
    val path = type.name.replace('.', '/') + ".class"
    val stream = type.classLoader?.getResourceAsStream(path) ?: ClassLoader.getSystemResourceAsStream(path)
    return stream?.use { it.readBytes() }
  }

  /**
   * ```
   * var found = System.getProperties().get(KEY)?.apply(this, "name(desc)")
   * if (found != null) return found.invokeExact(this, ...)
   * ```
   * with types only the JDK has, since the method is the platform's and its loader sees nothing of the plugin.
   */
  private fun prologue(
    method: MethodNode,
    owner: Class<*>,
    key: String
  ): InsnList {
    val none = LabelNode()
    val list = InsnList()
    list.add(MethodInsnNode(Opcodes.INVOKESTATIC, "java/lang/System", "getProperties", "()Ljava/util/Properties;"))
    list.add(LdcInsnNode(DISPATCH_PROPERTY))
    list.add(MethodInsnNode(Opcodes.INVOKEVIRTUAL, "java/util/Properties", "get", "(L$OBJECT;)L$OBJECT;"))
    list.add(InsnNode(Opcodes.DUP))
    list.add(JumpInsnNode(Opcodes.IFNULL, none))
    list.add(TypeInsnNode(Opcodes.CHECKCAST, BI_FUNCTION))
    list.add(VarInsnNode(Opcodes.ALOAD, 0))
    list.add(LdcInsnNode(key))
    list.add(MethodInsnNode(Opcodes.INVOKEINTERFACE, BI_FUNCTION, "apply", "(L$OBJECT;L$OBJECT;)L$OBJECT;", true))
    list.add(InsnNode(Opcodes.DUP))
    list.add(JumpInsnNode(Opcodes.IFNULL, none))
    list.add(TypeInsnNode(Opcodes.CHECKCAST, METHOD_HANDLE))
    list.add(VarInsnNode(Opcodes.ALOAD, 0))
    var slot = 1
    val type = Type.getMethodType(method.desc)
    for (argument in type.argumentTypes) {
      list.add(VarInsnNode(argument.getOpcode(Opcodes.ILOAD), slot))
      slot += argument.size
    }
    val receiver = Type.getInternalName(owner)
    val called = method.desc.replaceFirst("(", "(L$receiver;")
    list.add(MethodInsnNode(Opcodes.INVOKEVIRTUAL, METHOD_HANDLE, "invokeExact", called))
    list.add(InsnNode(type.returnType.getOpcode(Opcodes.IRETURN)))
    list.add(none)
    list.add(InsnNode(Opcodes.POP))
    return list
  }
}

/** Computes the stack maps of a patched class from the classes of its own loader. */
private class LoaderWriter(
  private val loader: ClassLoader?
) : ClassWriter(COMPUTE_FRAMES) {
  override fun getCommonSuperClass(
    first: String,
    second: String
  ): String {
    val one = load(first)
    val other = load(second)
    return when {
      one.isAssignableFrom(other) -> {
        first
      }

      other.isAssignableFrom(one) -> {
        second
      }

      one.isInterface || other.isInterface -> {
        OBJECT
      }

      else -> {
        generateSequence(one) { it.superclass }.first { it.isAssignableFrom(other) }.name.replace('.', '/')
      }
    }
  }

  private fun load(name: String): Class<*> = Class.forName(name.replace('/', '.'), false, loader)
}
