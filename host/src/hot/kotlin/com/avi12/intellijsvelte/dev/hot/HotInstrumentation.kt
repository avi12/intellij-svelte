package com.avi12.intellijsvelte.dev.hot

import com.sun.tools.attach.VirtualMachine
import org.jetbrains.org.objectweb.asm.ClassWriter
import org.jetbrains.org.objectweb.asm.Opcodes
import java.lang.instrument.Instrumentation
import java.nio.file.Files
import java.util.jar.Attributes
import java.util.jar.JarEntry
import java.util.jar.JarOutputStream
import java.util.jar.Manifest

/** Where the agent leaves what it was given: a system property, the one place every class loader reads. */
private const val KEY = "intellij.svelte.hot.instrumentation"

private const val AGENT_CLASS = "intellijsvelte/hot/Agent"
private const val SYSTEM = "java/lang/System"
private const val PROPERTIES = "java/util/Properties"

/** `public static void agentmain(String, Instrumentation)`, which stores the instrumentation under [KEY]. */
private fun agentClass(): ByteArray {
  val writer = ClassWriter(ClassWriter.COMPUTE_MAXS)
  writer.visit(Opcodes.V17, Opcodes.ACC_PUBLIC, AGENT_CLASS, null, "java/lang/Object", null)
  val method =
    writer.visitMethod(
      Opcodes.ACC_PUBLIC or Opcodes.ACC_STATIC,
      "agentmain",
      "(Ljava/lang/String;Ljava/lang/instrument/Instrumentation;)V",
      null,
      null
    )
  method.visitCode()
  method.visitMethodInsn(Opcodes.INVOKESTATIC, SYSTEM, "getProperties", "()L$PROPERTIES;", false)
  method.visitLdcInsn(KEY)
  method.visitVarInsn(Opcodes.ALOAD, 1)
  method.visitMethodInsn(
    Opcodes.INVOKEVIRTUAL,
    PROPERTIES,
    "put",
    "(Ljava/lang/Object;Ljava/lang/Object;)Ljava/lang/Object;",
    false
  )
  method.visitInsn(Opcodes.POP)
  method.visitInsn(Opcodes.RETURN)
  method.visitMaxs(0, 0)
  method.visitEnd()
  writer.visitEnd()
  return writer.toByteArray()
}

/**
 * The running JVM's [Instrumentation], which the IDE's own agent keeps to itself. A JVM may attach an agent to itself
 * when it was started with `-Djdk.attach.allowAttachSelf=true`, as the IDE is.
 */
internal object HotInstrumentation {
  fun get(): Instrumentation {
    val held = System.getProperties()[KEY] as? Instrumentation
    return held ?: attachAndGet()
  }

  private fun attachAndGet(): Instrumentation {
    attach()
    return checkNotNull(System.getProperties()[KEY] as? Instrumentation) { "The agent gave no instrumentation" }
  }

  private fun attach() {
    val manifest = Manifest()
    manifest.mainAttributes[Attributes.Name.MANIFEST_VERSION] = "1.0"
    manifest.mainAttributes.putValue("Agent-Class", AGENT_CLASS.replace('/', '.'))
    manifest.mainAttributes.putValue("Can-Redefine-Classes", "true")
    val jar = Files.createTempFile("intellij-svelte-agent", ".jar")
    try {
      JarOutputStream(Files.newOutputStream(jar), manifest).use {
        it.putNextEntry(JarEntry("$AGENT_CLASS.class"))
        it.write(agentClass())
      }
      val machine = VirtualMachine.attach(ProcessHandle.current().pid().toString())
      try {
        machine.loadAgent(jar.toString())
      } finally {
        machine.detach()
      }
    } finally {
      Files.deleteIfExists(jar)
    }
  }
}
