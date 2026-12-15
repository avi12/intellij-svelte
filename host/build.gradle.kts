import groovy.json.JsonSlurper
import org.jetbrains.intellij.platform.gradle.tasks.aware.SplitModeAware
import java.util.zip.ZipFile

plugins {
  kotlin("jvm") version "2.4.21"
  id("org.jetbrains.intellij.platform") version "2.20.1"
  id("org.jlleitschuh.gradle.ktlint") version "15.0.1"
  id("io.gitlab.arturbosch.detekt") version "1.23.8"
}

group = "com.avi12.intellijsvelte"
version = providers.gradleProperty("pluginVersion").get()

val ideHome =
  providers
    .gradleProperty("ideHome")
    .orElse(providers.environmentVariable("INTELLIJ_SVELTE_IDE_HOME"))
    .orElse(providers.environmentVariable("WEBSTORM_HOME"))

// A platform module a build declares beside its bundled plugins, only to compile the host's sources that need it
val coverageModule = "com.intellij.modules.coverage"
val sourceOnlyModules = setOf(coverageModule)

// A development run (`dev`) names its exchange folder with the hot-swap agent; what it adds is in `gradle/`
val isDevelopmentRun = providers.gradleProperty("intellij.svelte.hotswap").isPresent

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
    bundledPlugins(
      providers
        .gradleProperty("bundledPlugins")
        .map { it.split(',') - sourceOnlyModules }
        .orElse(emptyList())
    )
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
  sourceSets.named(if (isDevelopmentRun) "main" else "test") { kotlin.srcDir("src/hot/kotlin") }

  // A source that needs a bundled plugin compiles only in a build that declares the plugin: `src/css` is what a
  // references provider with `isCssUsage` asks for, `src/json` what a `<name>.json-schema.ts` does, `src/mcp` what a
  // `<name>.language-model-tool.ts` does (the MCP server plugin), `src/coverage` what a `.run.ts` with `coverage` does
  // (a platform module, which the IDE's own jars already put on the classpath)
  val bundled =
    providers
      .gradleProperty("bundledPlugins")
      .orNull
      ?.split(',')
      .orEmpty()
  val pluginSources =
    mapOf(
      "com.intellij.css" to "src/css/kotlin",
      "com.intellij.modules.json" to "src/json/kotlin",
      "com.intellij.mcpServer" to "src/mcp/kotlin",
      coverageModule to "src/coverage/kotlin"
    )
  pluginSources.filterKeys { it in bundled }.values.forEach { folder -> sourceSets.main { kotlin.srcDir(folder) } }
  // `src/terminal` is the Terminal tool window of a plugin that imports `intellij-svelte/terminal` (the build then
  // compiles against the terminal plugin); `src/noterminal` says how to get it
  val terminalSources =
    if ("org.jetbrains.plugins.terminal" in
      bundled
    ) {
      "src/terminal/kotlin"
    } else {
      "src/noterminal/kotlin"
    }
  sourceSets.main { kotlin.srcDir(terminalSources) }
  // `scripts/extensions/compile-sample.ts` points this at classes it generated, to prove the generator compiles
  providers.gradleProperty("extensionSample").orNull?.let { sample -> sourceSets.main { kotlin.srcDir(sample) } }
  jvmToolchain(24)
  compilerOptions {
    // Without this every default method of a platform interface is overridden here, deprecated and experimental ones too
    freeCompilerArgs.add("-jvm-default=no-compatibility")
    // In a development run a lambda is a class of its own: a method per lambda would change its class's shape, which
    // the JVM refuses to redefine, while a new class is simply defined
    if (isDevelopmentRun) {
      freeCompilerArgs.addAll("-Xlambdas=class", "-Xsam-conversions=class")
    }
  }
}

intellijPlatform {
  // A separate sandbox, so tests run while a development IDE holds the default one (`-Pintellij.svelte.sandbox=<folder>`)
  providers.gradleProperty("intellij.svelte.sandbox").orNull?.let { sandboxContainer.set(file(it)) }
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

// What a development run alone may call: internal API of the platform, which a built plugin never holds
if (!isDevelopmentRun) {
  sourceSets.main {
    kotlin.exclude("com/avi12/intellijsvelte/dev/internal/**")
  }
} else {
  // The IDE lists these by folder, so a jar that held them would still list one removed since: they come from disk
  tasks.processResources {
    exclude("fileTemplates/**", "inspectionDescriptions/**", "intentionDescriptions/**", "postfixTemplates/**")
  }
}

// The tests run twice: against the classes as built, then against them as a development run rewrites them
// (`gradle/tests.gradle.kts` makes `rewriteTestedClasses`). The tests are found in the folders as built and loaded from
// the rewritten jar, which comes first: unpacking it into a folder cost every run about 14 seconds
intellijPlatformTesting.testIde.register("testRewritten") {
  task {
    dependsOn("rewriteTestedClasses")
    val rewritten = files(layout.buildDirectory.file("rewritten/rewritten.jar"))
    val tested = sourceSets.test.get()
    testClassesDirs = tested.output.classesDirs
    // Ahead of the classes as built, which stay for the resources beside them
    classpath = rewritten + tested.runtimeClasspath + classpath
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
    "src/json/kotlin",
    "src/mcp/kotlin",
    "src/coverage/kotlin",
    "src/jcef/kotlin",
    "src/nojcef/kotlin",
    "src/terminal/kotlin",
    "src/noterminal/kotlin",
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

// The rest of the build, by concern. A script reads what it shares from `extra`; `host-hot` counts every one of them as
// build code (`host/plan.rs`), so an edit of any is swapped in like this file's. They hold no code that names a type of
// a plugin above, which a script applied this way cannot see
extra["ideHome"] = ideHome
extra["pluginDependencies"] = pluginDependencies
extra["isDevelopmentRun"] = isDevelopmentRun
extra["isSplitMode"] = isSplitMode

listOf("hot-listing", "tests", "dev-run", "user-code", "source-sets").forEach { apply(from = "gradle/$it.gradle.kts") }
