// What a development run adds to the plugin's resources for the hot-swap agent and the field rewrite: which methods each
// class may override, and which jars the plugin runs with. Applied by `build.gradle.kts`
import java.lang.invoke.MethodType
import java.lang.reflect.Modifier
import java.net.URLClassLoader

// Which methods the platform and the JDK let each class override. The development rewrite cannot move one of those
// out of its class, so it asks this list (`jvm/classes/fields/methods/index.rs`)
abstract class ListHotOverrides : DefaultTask() {
  @get:Classpath
  abstract val compiled: ConfigurableFileCollection

  @get:Classpath
  abstract val classpath: ConfigurableFileCollection

  @get:OutputDirectory
  abstract val output: DirectoryProperty

  @TaskAction
  fun list() {
    val roots = compiled.files.filter { it.isDirectory }
    val names =
      roots.flatMap { root ->
        root
          .walk()
          .filter { it.extension == "class" }
          .map {
            it
              .relativeTo(root)
              .invariantSeparatorsPath
              .removeSuffix(".class")
              .replace('/', '.')
          }.toList()
      }
    val urls = (roots + classpath.files).map { it.toURI().toURL() }.toTypedArray()
    URLClassLoader(urls, ClassLoader.getPlatformClassLoader()).use { loader ->
      val own = names.toSet()
      // Parallel: loading every class once is most of the task, and the stream keeps the order of `names`
      val lines = names.parallelStream().flatMap { name -> overridable(loader, own, name).stream() }.toList()
      output
        .get()
        .asFile
        .resolve("intellij-svelte-overrides.txt")
        .writeText(lines.joinToString("\n"))
    }
  }

  private fun overridable(
    loader: ClassLoader,
    own: Set<String>,
    name: String
  ): List<String> {
    val owner = name.replace('.', '/')
    return try {
      val seen = mutableSetOf<Class<*>>()
      val queue = mutableListOf<Class<*>>(Class.forName(name, false, loader))
      while (queue.isNotEmpty()) {
        val found = queue.removeLast()
        if (seen.add(found)) {
          queue += listOfNotNull(found.superclass) + found.interfaces
        }
      }
      seen
        .filter { it.name !in own }
        .flatMap { it.declaredMethods.asList() }
        .filter { !Modifier.isStatic(it.modifiers) && !Modifier.isPrivate(it.modifiers) }
        .map { "$owner ${it.name} ${MethodType.methodType(it.returnType, it.parameterTypes).descriptorString()}" }
        .distinct()
    } catch (_: LinkageError) {
      // Unknown, so every method of the class counts as one
      listOf("$owner * *")
    } catch (_: ClassNotFoundException) {
      listOf("$owner * *")
    }
  }
}

/** Lists the jars the plugin runs with beyond the IDE's, for the hot-swap agent to add the new ones. */
abstract class ListHotLibraries : DefaultTask() {
  @get:Classpath
  abstract val libraries: ConfigurableFileCollection

  @get:OutputDirectory
  abstract val output: DirectoryProperty

  @TaskAction
  fun list() {
    val jars = libraries.files.filter { it.extension == "jar" }.joinToString("\n") { it.invariantSeparatorsPath }
    output
      .get()
      .asFile
      .resolve("intellij-svelte-libraries.txt")
      .writeText(jars)
  }
}

val isDevelopmentRun: Boolean by extra
val mainSources = the<SourceSetContainer>().named("main")

if (isDevelopmentRun) {
  val listHotLibraries =
    tasks.register<ListHotLibraries>("listHotLibraries") {
      libraries.from(configurations.named("runtimeClasspath"))
      output.set(layout.buildDirectory.dir("generated/hot-libraries"))
    }
  mainSources.configure { output.dir(listHotLibraries.flatMap { it.output }) }
  val listHotOverrides =
    tasks.register<ListHotOverrides>("listHotOverrides") {
      compiled.from(tasks.named("compileKotlin"), tasks.named("compileJava"))
      classpath.from(mainSources.map { it.compileClasspath })
      output.set(layout.buildDirectory.dir("generated/hot-overrides"))
    }
  mainSources.configure { output.dir(listHotOverrides.flatMap { it.output }) }
}
