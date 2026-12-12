// The folders the build compiles, written for `host-hot`, which decides from them what a changed file is: code to
// swap, or something the running plugin reads only as it loads. Any `srcDir` counts, wherever it points. Applied by
// `build.gradle.kts`, after every source set has its folders
abstract class RecordSourceSets : DefaultTask() {
  @get:Input
  abstract val folders: ListProperty<String>

  @get:OutputFile
  abstract val output: RegularFileProperty

  @TaskAction
  fun record() {
    val file = output.get().asFile
    file.parentFile.mkdirs()
    file.writeText(folders.get().joinToString("\n"))
  }
}

val main = the<SourceSetContainer>().getByName("main")
val recordSourceSets by tasks.registering(RecordSourceSets::class) {
  folders.set(
    (main.allSource.srcDirs - main.resources.srcDirs)
      .map { it.relativeTo(projectDir).invariantSeparatorsPath }
      .sorted()
  )
  output.set(layout.buildDirectory.file("hot/source-sets.txt"))
}

tasks.matching { it.name == "compileKotlin" }.configureEach { dependsOn(recordSourceSets) }
