plugins {
  kotlin("jvm") version "2.4.0"
  kotlin("plugin.serialization") version "2.4.0"
}

layout.buildDirectory = file("../../build/split")

val ideHome =
  providers
    .gradleProperty("ideHome")
    .orElse(providers.environmentVariable("INTELLIJ_SVELTE_IDE_HOME"))
    .orElse(providers.environmentVariable("WEBSTORM_HOME"))

repositories {
  mavenCentral()
  maven("https://packages.jetbrains.team/maven/p/ij/intellij-dependencies")
}

val ideJars = fileTree("${ideHome.get()}/lib") { include("**/*.jar") }

dependencies {
  kotlinCompilerPluginClasspath("com.jetbrains.fleet:rpc-compiler-plugin:2.4.0-RC-0.1")
}

kotlin {
  // The platform's `rpc` functions are inline, and built for this Java
  jvmToolchain(25)
}

val shared = sourceSets.create("shared")
val backend = sourceSets.create("backend")
val frontend = sourceSets.create("frontend")

// The IDE has the Kotlin standard library and everything else these use
val sides = listOf(shared, backend, frontend)
for (side in sides) {
  side.compileClasspath = ideJars
  kotlin.sourceSets.named(side.name) { kotlin.setSrcDirs(listOf("${side.name}/kotlin")) }
}
backend.compileClasspath += shared.output
frontend.compileClasspath += shared.output

// One jar for each module, named as the module, with its descriptor at the root. `descriptors` is written by the build
// of the plugin, which names the modules after the plugin's id
val moduleJars =
  sides.map { side ->
    val descriptor = fileTree("descriptors") { include("*.${side.name}.xml") }.singleFile
    tasks.register<Jar>("${side.name}ModuleJar") {
      archiveFileName.set("${descriptor.nameWithoutExtension}.jar")
      destinationDirectory.set(layout.buildDirectory.dir("jars"))
      from(side.output)
      from(descriptor)
    }
  }

tasks.register<Sync>("modules") {
  from(moduleJars)
  into(layout.buildDirectory.dir("modules"))
}
