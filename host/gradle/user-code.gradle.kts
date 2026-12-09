// The plugin's own Java and Kotlin code (`java` in the config), and the list of jars its development run loads. Applied
// by `build.gradle.kts`
import java.security.MessageDigest
import java.util.zip.ZipFile

val ideHome: Provider<String> by extra
val pluginDependencies: List<String> by extra
val isDevelopmentRun: Boolean by extra

// The plugin's own Java and Kotlin code (`java` in the config), which `src/java/host-files.ts` puts in `src/user`. A built
// plugin ships it in `lib`; a development run keeps it out, and its host loads what `userClassPath` lists (`UserClassPath.kt`)
val sourceSets = the<SourceSetContainer>()
val userFolder = layout.projectDirectory.dir("src/user")

fun userLines(file: String): List<String> =
  providers
    .fileContents(userFolder.file(file))
    .asText
    .orNull
    ?.lines()
    ?.filter { it.isNotBlank() }
    .orEmpty()

if (userFolder.asFile.isDirectory) {
  repositories {
    userLines("repositories.txt").forEach { maven(it) }
  }
  val userCode = sourceSets.create("userCode")
  // What the host compiles against: the IDE, the bundled plugins and the Marketplace ones
  userCode.compileClasspath += sourceSets.getByName("main").compileClasspath
  userCode.java.setSrcDirs(listOf(userFolder.dir("sources")))
  // The Kotlin plugin's directory set of the source set, which a script applied this way has no type for
  (userCode.extensions.getByName("kotlin") as SourceDirectorySet).setSrcDirs(listOf(userFolder.dir("sources")))
  val userJars = fileTree(userFolder.dir("jars")) { include("*.jar") }
  // Only the libraries the config names get typings, not what they bring along
  val direct = configurations.create("userCodeDirect") { isTransitive = false }
  userLines("dependencies.txt").forEach {
    dependencies.add("userCodeImplementation", it)
    dependencies.add(direct.name, it)
  }
  dependencies.add("userCodeImplementation", userJars)
  // The IDE has its own copies, and a second one breaks against it
  configurations.named("userCodeImplementation") {
    exclude(group = "org.jetbrains.kotlin", module = "kotlin-stdlib")
    exclude(group = "org.jetbrains.kotlinx", module = "kotlinx-coroutines-core")
    exclude(group = "org.jetbrains.kotlinx", module = "kotlinx-coroutines-core-jvm")
  }
  val userJar =
    tasks.register<Jar>("userCodeJar") {
      archiveFileName.set("user-code.jar")
      from(userCode.output)
      // The platform plugin puts the descriptor into every jar, and a second one makes the plugin invalid
      exclude("META-INF/plugin.xml")
      isPreserveFileTimestamps = false
      isReproducibleFileOrder = true
    }
  if (!isDevelopmentRun) {
    configurations.named("runtimeOnly") { extendsFrom(configurations["userCodeImplementation"]) }
    dependencies.add("runtimeOnly", files(userJar))
  }
  tasks.register<UserClassPath>("userClassPath") {
    classPath.from(userJar, configurations["userCodeRuntimeClasspath"])
    typed.from(userJar, userJars, direct)
    output.set(layout.projectDirectory.dir(".intellijPlatform/java"))
    plugins.set(pluginDependencies.map { it.substringBefore(':') })
    pluginJars.from(sourceSets.getByName("main").compileClasspath)
    ide.set(ideHome.get())
  }
}

/** Lists the plugin's own jars, each copied into a folder named by its content: the IDE holds the old ones open. */
abstract class UserClassPath : DefaultTask() {
  @get:Classpath
  abstract val classPath: ConfigurableFileCollection

  @get:Classpath
  abstract val typed: ConfigurableFileCollection

  @get:Internal
  abstract val output: DirectoryProperty

  @get:Input
  abstract val plugins: ListProperty<String>

  @get:Classpath
  abstract val pluginJars: ConfigurableFileCollection

  @get:Input
  abstract val ide: Property<String>

  @TaskAction
  fun write() {
    val folder = output.get().asFile
    folder.resolve("typed.txt").also { folder.mkdirs() }.writeText(copied(folder, typed.files))
    folder.resolve("classpath.txt").writeText(copied(folder, classPath.files))
    folder.resolve("plugins.txt").writeText(located(plugins.get()))
  }

  /** Each plugin with the folder a running IDE can load it from; none for one the IDE bundles. */
  private fun located(ids: List<String>): String {
    val outsideIde = pluginJars.files.filter { it.extension == "jar" && !it.startsWith(File(ide.get())) }
    val folders =
      outsideIde
        .mapNotNull { jar ->
          val descriptor =
            ZipFile(jar).use { zip ->
              zip.getEntry("META-INF/plugin.xml")?.let { zip.getInputStream(it).reader().readText() }
            } ?: return@mapNotNull null
          val id = Regex("""<(?:id|name)>\s*([^<]+?)\s*</(?:id|name)>""").find(descriptor)?.groupValues?.get(1)
          val isInLib = jar.parentFile.name == "lib"
          val folder =
            if (isInLib) {
              jar.parentFile.parentFile
            } else {
              jar
            }
          id?.let { it to folder.invariantSeparatorsPath }
        }.toMap()
    return ids.joinToString("") { id -> "$id\t${folders[id].orEmpty()}\n" }
  }

  private fun copied(
    folder: File,
    jars: Set<File>
  ): String =
    jars.filter { it.isFile }.joinToString("") { jar ->
      val digest = MessageDigest.getInstance("SHA-256").digest(jar.readBytes()).toHexString()
      val target = folder.resolve("jars/$digest/${jar.name}")
      if (!target.exists()) {
        jar.copyTo(target)
      }
      "${target.invariantSeparatorsPath}\n"
    }
}
