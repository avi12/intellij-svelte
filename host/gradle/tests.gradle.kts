// The tests, which run twice (as built, then as a development run rewrites the classes), and the hot-swap agent they and
// a development run share. Applied by `build.gradle.kts`

// The development-only rewrite of the host's classes (`tooling/crates/host-hot`), which `cargo build --release` builds
val rewriter =
  layout.projectDirectory
    .file("../target/release/host-hot" + if (System.getProperty("os.name").startsWith("Windows")) ".exe" else "")
    .asFile
val sourceSets = the<SourceSetContainer>()

tasks.withType<Test>().configureEach {
  useJUnitPlatform()
  systemProperty("intellij.svelte.rewriter", rewriter.absolutePath)
  // The redefinition test attaches an agent to its own JVM
  jvmArgs("-Djdk.attach.allowAttachSelf=true")
}

// The tests run twice: against the classes as built, then against them as a development run rewrites them
val testedJar =
  tasks.register<Jar>("testedClassesJar") {
    from(sourceSets.named("main").map { it.output.classesDirs }, sourceSets.named("test").map { it.output.classesDirs })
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
// By name: made while `test` is, it would read `test` before the platform plugin is done with it
tasks.named<Test>("test") {
  finalizedBy("testRewritten")
}

// The agent a development run starts the sandbox IDE with (`src/hotswap`): an edit of the host's classes is swapped into
// the running plugin, which is never reloaded for it
val hotswap = sourceSets.create("hotswap")
dependencies.add("testImplementation", hotswap.output)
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
