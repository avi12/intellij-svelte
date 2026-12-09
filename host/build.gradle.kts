import groovy.json.JsonSlurper
import org.jetbrains.intellij.platform.gradle.tasks.aware.SplitModeAware
import java.lang.invoke.MethodType
import java.lang.reflect.Modifier
import java.net.URLClassLoader
import java.security.MessageDigest
import java.util.zip.ZipFile

plugins {
  kotlin("jvm") version "2.4.21"
  id("org.jetbrains.intellij.platform") version "2.20.1"
  id("org.jlleitschuh.gradle.ktlint") version "15.0.0"
  id("io.gitlab.arturbosch.detekt") version "1.23.8"
}

group = "com.avi12.intellijsvelte"
version = providers.gradleProperty("pluginVersion").get()

val ideHome =
  providers
    .gradleProperty("ideHome")
    .orElse(providers.environmentVariable("INTELLIJ_SVELTE_IDE_HOME"))
    .orElse(providers.environmentVariable("WEBSTORM_HOME"))

// An IDE may have no browser (JCEF) at all, Android Studio for one. It is a bundled plugin since 263 and part of the
// platform before. `src/jcef` is the web view of an IDE that has it, `src/nojcef` what says why there is none
val isJcefPlugin = ideHome.map { file("$it/plugins/jcef-plugin").exists() }
val hasJcef =
  isJcefPlugin.zip(ideHome) { isPlugin, home ->
    isPlugin ||
      fileTree("$home/lib") { include("**/*.jar") }.any { jar ->
        ZipFile(jar).use { it.getEntry("com/intellij/ui/jcef/JBCefApp.class") != null }
      }
  }
val browserSources = if (hasJcef.get()) "src/jcef/kotlin" else "src/nojcef/kotlin"

// The plugins of `declarative.depends`, as `id` or `id:version`: bundled ones are the IDE's, the rest the Marketplace's
val pluginDependencies =
  providers
    .gradleProperty("pluginDependencies")
    .orNull
    ?.split(',')
    .orEmpty()
val bundledByIde: Set<String> by lazy {
  val info = JsonSlurper().parse(file("${ideHome.get()}/product-info.json")) as Map<*, *>
  val layout = (info["layout"] as List<*>).filterIsInstance<Map<*, *>>()
  (info["bundledPlugins"] as List<*>).map { it.toString() }.toSet() +
    layout.filter { it["kind"] != "moduleV2" }.map { it["name"].toString() }
}

repositories {
  mavenCentral()
  intellijPlatform {
    defaultRepositories()
  }
}

dependencies {
  intellijPlatform {
    local(ideHome.get())
    // Bundled plugins the classes generated from the config compile against (TextMate, for `languages`)
    bundledPlugins(providers.gradleProperty("bundledPlugins").map { it.split(',') }.orElse(emptyList()))
    for (dependency in pluginDependencies) {
      val id = dependency.substringBefore(':')
      when {
        id in bundledByIde -> bundledPlugin(id)
        id != dependency -> plugin(dependency)
        else -> compatiblePlugin(id)
      }
    }
    // Classes of the platform's modules (VCS, coverage, spell checker...) that extension shims extend and the host's
    // own adapters use, which the platform's compile classpath leaves out; at run time the IDE provides them
    compileOnly(fileTree("${ideHome.get()}/lib") { include("*.jar") })
    compileOnly(fileTree("${ideHome.get()}/plugins/platform-vcs-plugin/lib") { include("**/*.jar") })
    compileOnly(fileTree("${ideHome.get()}/plugins/platform-testRunner-plugin/lib") { include("**/*.jar") })
    // The IDE's browser, for web views
    if (isJcefPlugin.get()) {
      bundledPlugin("com.intellij.modules.jcef")
    }
  }
  // What the runtime of a development run (`src/hot`) changes the platform's classes with
  testImplementation(fileTree("${ideHome.get()}/lib") { include("intellij.libraries.asm.jar") })
  testImplementation(platform("org.junit:junit-bom:6.1.3"))
  testImplementation("org.junit.jupiter:junit-jupiter")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

kotlin {
  sourceSets.main { kotlin.srcDir(browserSources) }
  // What the classes of a development run call once their fields moved into one (`jvm/classes/fields.rs`). A built
  // plugin never holds it, and the tests compile it in either run
  val isDevelopmentRun = providers.gradleProperty("intellij.svelte.hotswap").isPresent
  sourceSets.named(if (isDevelopmentRun) "main" else "test") { kotlin.srcDir("src/hot/kotlin") }

  // A source that needs a bundled plugin compiles only in a build that declares the plugin: `src/css` is what a
  // references provider with `isCssUsage` asks for
  val bundled =
    providers
      .gradleProperty("bundledPlugins")
      .orNull
      ?.split(',')
      .orEmpty()
  if ("com.intellij.css" in bundled) {
    sourceSets.main { kotlin.srcDir("src/css/kotlin") }
  }
  // `scripts/extensions/compile-sample.ts` points this at classes it generated, to prove the generator compiles
  providers.gradleProperty("extensionSample").orNull?.let { sample -> sourceSets.main { kotlin.srcDir(sample) } }
  jvmToolchain(24)
  compilerOptions {
    // Without this every default method of a platform interface is overridden here, deprecated and experimental ones too
    freeCompilerArgs.add("-jvm-default=no-compatibility")
    // In a development run a lambda is a class of its own: a method per lambda would change its class's shape, which
    // the JVM refuses to redefine, while a new class is simply defined
    if (providers.gradleProperty("intellij.svelte.hotswap").isPresent) {
      freeCompilerArgs.addAll("-Xlambdas=class", "-Xsam-conversions=class")
    }
  }
}

intellijPlatform {
  pluginConfiguration {
    ideaVersion {
      sinceBuild = providers.gradleProperty("pluginSinceBuild")
      untilBuild = provider { null }
    }
  }
  buildSearchableOptions = false
  // It rewrites Java sources and GUI forms, of which the host has none, and costs every build its time twice
  instrumentCode = false
  pluginVerification {
    ides {
      local(ideHome.get())
    }
  }
}

// A plugin built with `splitMode` has modules for the two sides of remote development, which `src/split` builds
val isSplitMode =
  layout.projectDirectory
    .dir("src/split/descriptors")
    .asFile.isDirectory
if (isSplitMode) {
  intellijPlatform {
    splitMode = true
    pluginInstallationTarget = SplitModeAware.PluginInstallationTarget.BOTH
  }
  tasks.withType<org.jetbrains.intellij.platform.gradle.tasks.PrepareSandboxTask>().configureEach {
    dependsOn(gradle.includedBuild("split").task(":modules"))
    from(layout.buildDirectory.dir("split/modules")) {
      into(pluginName.map { "$it/lib/modules" })
    }
  }
}

// The bundle the CLI builds: it ships beside lib/ in every sandbox (the zip, runIde), where PluginLocation looks for it
tasks.withType<org.jetbrains.intellij.platform.gradle.tasks.PrepareSandboxTask>().configureEach {
  from(layout.projectDirectory.dir("app")) {
    into(pluginName.map { "$it/app" })
  }
}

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

if (providers.gradleProperty("intellij.svelte.hotswap").isPresent) {
  val listHotLibraries =
    tasks.register<ListHotLibraries>("listHotLibraries") {
      libraries.from(configurations.runtimeClasspath)
      output.set(layout.buildDirectory.dir("generated/hot-libraries"))
    }
  sourceSets.main { output.dir(listHotLibraries.flatMap { it.output }) }
  val listHotOverrides =
    tasks.register<ListHotOverrides>("listHotOverrides") {
      compiled.from(tasks.named("compileKotlin"), tasks.named("compileJava"))
      classpath.from(sourceSets.main.map { it.compileClasspath })
      output.set(layout.buildDirectory.dir("generated/hot-overrides"))
    }
  sourceSets.main { output.dir(listHotOverrides.flatMap { it.output }) }
}

// The development-only rewrite of the host's classes (`tooling/crates/host-hot`), which `cargo build --release` builds
val rewriter =
  layout.projectDirectory
    .file("../target/release/host-hot" + if (System.getProperty("os.name").startsWith("Windows")) ".exe" else "")
    .asFile

tasks.withType<Test>().configureEach {
  useJUnitPlatform()
  systemProperty("intellij.svelte.rewriter", rewriter.absolutePath)
  // The redefinition test attaches an agent to its own JVM
  jvmArgs("-Djdk.attach.allowAttachSelf=true")
}

// The tests run twice: against the classes as built, then against them as a development run rewrites them
val testedJar =
  tasks.register<Jar>("testedClassesJar") {
    from(sourceSets.main.map { it.output.classesDirs }, sourceSets.test.map { it.output.classesDirs })
    archiveFileName.set("tested-classes.jar")
    destinationDirectory.set(layout.buildDirectory.dir("rewritten"))
    duplicatesStrategy = DuplicatesStrategy.EXCLUDE
  }
val rewrittenJar = layout.buildDirectory.file("rewritten/rewritten.jar")
val rewriteTested =
  tasks.register<Exec>("rewriteTestedClasses") {
    dependsOn(testedJar)
    val built =
      layout.buildDirectory
        .file("rewritten/tested-classes.jar")
        .get()
        .asFile
    val rewritten = rewrittenJar.get().asFile
    inputs.files(built, rewriter)
    outputs.file(rewritten)
    commandLine(rewriter.path, "--rewrite", "-", built.path, rewritten.path)
  }
val rewrittenClasses =
  tasks.register<Sync>("rewrittenClasses") {
    dependsOn(rewriteTested)
    from(zipTree(rewrittenJar))
    into(layout.buildDirectory.dir("rewritten/classes"))
  }
intellijPlatformTesting.testIde.register("testRewritten") {
  task {
    dependsOn(rewrittenClasses)
    val classes = files(layout.buildDirectory.dir("rewritten/classes"))
    testClassesDirs = classes
    // Ahead of the classes as built, which stay for the resources beside them
    classpath = classes + sourceSets.test.get().runtimeClasspath + classpath
    // The rewritten folder holds the host's classes too, which are no tests
    include("**/*Test.class")
  }
}

// By name: made while `test` is, it would read `test` before the platform plugin is done with it
tasks.test {
  finalizedBy("testRewritten")
}

// What a development run alone may call: internal API of the platform, which a built plugin never holds
if (!providers.gradleProperty("intellij.svelte.hotswap").isPresent) {
  sourceSets.main {
    kotlin.exclude("com/avi12/intellijsvelte/dev/internal/**")
  }
} else {
  // The IDE lists these by folder, so a jar that held them would still list one removed since: they come from disk
  tasks.processResources {
    exclude("fileTemplates/**", "inspectionDescriptions/**", "intentionDescriptions/**", "postfixTemplates/**")
  }
}

// The agent a development run starts the sandbox IDE with (`src/hotswap`): an edit of the host's classes is swapped into
// the running plugin, which is never reloaded for it
val hotswap = sourceSets.create("hotswap")
dependencies { testImplementation(hotswap.output) }
val hotswapJar =
  tasks.register<Jar>("hotswapJar") {
    archiveFileName.set("hotswap-agent.jar")
    from(hotswap.output)
    manifest {
      attributes(
        "Premain-Class" to "HotSwapAgent",
        "Can-Redefine-Classes" to "true",
        "Can-Retransform-Classes" to "true"
      )
    }
  }

// The one test IDE keeps its settings, caches and logs outside every plugin (`src/pipeline/environment/test-ide.ts`)
providers.gradleProperty("intellij.svelte.testIde").orNull?.let { folder ->
  tasks.withType<org.jetbrains.intellij.platform.gradle.tasks.PrepareSandboxTask>().configureEach {
    val isRunIdeSandbox = name == "prepareSandbox_runIde"
    if (isRunIdeSandbox) {
      sandboxConfigDirectory.set(file("$folder/config"))
      sandboxSystemDirectory.set(file("$folder/system"))
      sandboxLogDirectory.set(file("$folder/log"))
    }
  }
  tasks.runIde {
    sandboxConfigDirectory.set(file("$folder/config"))
    sandboxSystemDirectory.set(file("$folder/system"))
    sandboxLogDirectory.set(file("$folder/log"))
  }
}

/** A line as a Java argument file reads it: quoted, with backslashes and quotes escaped. */
fun quoted(argument: String): String = "\"" + argument.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

// The command `dev` starts the test IDE with, so that the IDE is no child of Gradle and outlives it and `dev`
tasks.register("testIdeLaunch") {
  // What `runIde` needs, never `runIde` itself: a provider mapped from it would bring it along and start the IDE
  dependsOn(tasks.runIde.get().taskDependencies)
  val output = layout.buildDirectory.dir("test-ide")
  notCompatibleWithConfigurationCache("reads the command of runIde as it is when run")
  doLast {
    val folder = output.get().asFile.apply { mkdirs() }
    val ide = tasks.runIde.get()
    // The two processes of remote development are started by Gradle alone, so the command is Gradle's
    if (isSplitMode) {
      val java =
        ide.javaLauncher
          .get()
          .executablePath.asFile.absolutePath
      val wrapper = file("gradle/wrapper/gradle-wrapper.jar").absolutePath
      val properties = gradle.startParameter.projectProperties.map { (name, value) -> "-P$name=$value" }
      val gradleArguments =
        listOf("-cp", wrapper, "org.gradle.wrapper.GradleWrapperMain", "-p", projectDir.absolutePath) +
          "runIdeSplitMode" + properties
      folder.resolve("java.txt").writeText(java)
      folder.resolve("arguments.txt").writeText(gradleArguments.joinToString("\n", transform = ::quoted))
      return@doLast
    }
    val arguments = ide.allJvmArgs + listOf("-cp", ide.classpath.asPath, ide.mainClass.get())
    val lines = arguments.map(::quoted)
    val java =
      ide.javaLauncher
        .get()
        .executablePath.asFile.absolutePath
    folder.resolve("java.txt").writeText(java)
    folder.resolve("arguments.txt").writeText(lines.joinToString("\n"))
  }
}

tasks.runIde {
  providers.gradleProperty("intellij.svelte.hotswap").orNull?.let { exchange ->
    dependsOn(hotswapJar)
    val agent = hotswapJar.flatMap { it.archiveFile }.get().asFile
    jvmArgs("-javaagent:$agent=$exchange")
  }
  val forwarded =
    listOf(
      "intellij.svelte.entry",
      "intellij.svelte.node",
      "intellij.svelte.open",
      "intellij.svelte.resources",
      "intellij.svelte.hotswap",
      "intellij.svelte.java",
      "intellij.svelte.testIde"
    )
  // The sandbox opens the plugin's own folder on every run: asking to trust it each time helps nobody
  jvmArgs("-Didea.trust.all.projects=true")
  jvmArgs(forwarded.mapNotNull { name -> providers.gradleProperty(name).orNull?.let { "-D$name=$it" } })
  // The platform plugin marks the plugin under development as required, and the IDE never unloads a required plugin:
  // without this a rebuilt host could not be swapped in while the IDE runs
  val platformArguments = jvmArgumentProviders.toList()
  jvmArgumentProviders.clear()
  jvmArgumentProviders.add(
    CommandLineArgumentProvider {
      platformArguments.flatMap { it.asArguments() }.filterNot {
        it.startsWith("-Didea.required.plugins.id=") ||
          it.startsWith("-Dplugin.path=")
      }
    }
  )
}

// The plugin's own Java and Kotlin code (`java` in the config), which `src/java/host-files.ts` puts in `src/user`. A built
// plugin ships it in `lib`; a development run keeps it out, and its host loads what `userClassPath` lists (`UserClassPath.kt`)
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
  userCode.compileClasspath += sourceSets.main.get().compileClasspath
  userCode.java.setSrcDirs(listOf(userFolder.dir("sources")))
  kotlin.sourceSets.named("userCode") { kotlin.setSrcDirs(listOf(userFolder.dir("sources"))) }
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
  if (!providers.gradleProperty("intellij.svelte.hotswap").isPresent) {
    configurations.runtimeOnly { extendsFrom(configurations["userCodeImplementation"]) }
    dependencies.add("runtimeOnly", files(userJar))
  }
  tasks.register<UserClassPath>("userClassPath") {
    classPath.from(userJar, configurations["userCodeRuntimeClasspath"])
    typed.from(userJar, userJars, direct)
    output.set(layout.projectDirectory.dir(".intellijPlatform/java"))
    plugins.set(pluginDependencies.map { it.substringBefore(':') })
    pluginJars.from(sourceSets.main.get().compileClasspath)
    ide.set(ideHome.get())
  }
}

ktlint {
  version.set("1.8.0")
  ignoreFailures.set(false)
  reporters {
    reporter(org.jlleitschuh.gradle.ktlint.reporter.ReporterType.PLAIN)
  }
}

detekt {
  buildUponDefaultConfig = true
  config.setFrom(
    files(
      "$rootDir/../node_modules/lint-config/packages/kotlin-config/detekt.yml",
      "$projectDir/config/detekt/detekt.yml"
    ).filter { it.exists() }
  )
  autoCorrect = false
  // The default leaves out the folders only some builds compile
  source.setFrom(
    "src/main/kotlin",
    "src/test/kotlin",
    "src/hot/kotlin",
    "src/css/kotlin",
    "src/jcef/kotlin",
    "src/nojcef/kotlin",
    "src/split"
  )
}

tasks.withType<io.gitlab.arturbosch.detekt.Detekt>().configureEach {
  jvmTarget = "21"
}

tasks.register("ktLint") {
  group = "verification"
  description = "Run ktlint + detekt."
  dependsOn("ktlintCheck", "detekt")
}

tasks.register("ktLintFix") {
  group = "verification"
  description = "Auto-fix ktlint formatting, then run detekt."
  dependsOn("ktlintFormat", "detekt")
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

// The frontend of a split development run swaps classes too: its agent follows the exchange folder of the backend's
providers.gradleProperty("intellij.svelte.hotswap").orNull?.takeIf { isSplitMode }?.let { exchange ->
  tasks.withType<JavaExec>().matching { it.name == "runIdeFrontend" }.configureEach {
    dependsOn(hotswapJar)
    val agent = hotswapJar.flatMap { it.archiveFile }.get().asFile
    jvmArgs("-javaagent:$agent=follow:$exchange", "-Dintellij.svelte.hotswap=$exchange")
  }
}
