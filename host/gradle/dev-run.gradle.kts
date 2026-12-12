// What starts the sandbox IDE for a development run: the command `dev` launches the test IDE with, the arguments the IDE
// is given, and the agent of a split run's frontend. Applied by `build.gradle.kts`
val isSplitMode: Boolean by extra
val runIde = tasks.named<JavaExec>("runIde")

// The hot-swap agent `dev` built and the exchange folder it watches, in a development run
val hotswapAgent =
  providers.gradleProperty("intellij.svelte.hotswapAgent").orNull?.let { agent ->
    providers.gradleProperty("intellij.svelte.hotswap").orNull?.let { exchange -> agent to exchange }
  }

/** A line as a Java argument file reads it: quoted, with backslashes and quotes escaped. */
fun quoted(argument: String): String = "\"" + argument.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

// The command `dev` starts the test IDE with, so that the IDE is no child of Gradle and outlives it and `dev`
tasks.register("testIdeLaunch") {
  // What `runIde` needs, never `runIde` itself: a provider mapped from it would bring it along and start the IDE
  dependsOn(runIde.get().taskDependencies)
  val output = layout.buildDirectory.dir("test-ide")
  notCompatibleWithConfigurationCache("reads the command of runIde as it is when run")
  doLast {
    val folder = output.get().asFile.apply { mkdirs() }
    val ide = runIde.get()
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

runIde {
  // The native agent (`tooling/crates/hotswap-agent`), never with enhanced class redefinition
  hotswapAgent?.let { (agent, exchange) -> jvmArgs("-agentpath:$agent=$exchange") }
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

// The frontend of a split development run swaps classes too: its agent follows the exchange folder of the backend's
hotswapAgent?.takeIf { isSplitMode }?.let { (agent, exchange) ->
  tasks.withType<JavaExec>().matching { it.name == "runIdeFrontend" }.configureEach {
    jvmArgs("-agentpath:$agent=follow:$exchange", "-Dintellij.svelte.hotswap=$exchange")
  }
}
