package com.avi12.intellijsvelte.metadata

import com.avi12.intellijsvelte.metadata.ide.IconCatalogue
import com.avi12.intellijsvelte.metadata.model.ModelBuilder
import com.avi12.intellijsvelte.metadata.model.ModelJson
import java.nio.file.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.readLines
import kotlin.io.path.writeText
import kotlin.system.exitProcess

private const val DEFAULT_DEPTH = 1
private const val USAGE =
  "usage: --ide <IDE folder> --out <model.json> [--icons <icons.json>] " +
    "[--depth <steps from a base type, default 1>]\n" +
    "   or: --jars <file that lists jars> --out <model.json>"

private fun options(arguments: Array<String>): Map<String, String> =
  arguments
    .toList()
    .chunked(2)
    .filter { it.size == 2 && it.first().startsWith("--") }
    .associate { it.first().removePrefix("--") to it.last() }

/** Dumps the metadata model of an IDE: `--ide <folder> --out <file>`. */
fun main(arguments: Array<String>) {
  val options = options(arguments)
  val ide = options["ide"]
  val out = options["out"]
  val jars = options["jars"]
  val isJarDump = jars != null && out != null
  if (isJarDump) {
    writeJarModel(Path.of(jars), Path.of(out))
    return
  }
  val depth = options["depth"]?.toIntOrNull() ?: DEFAULT_DEPTH
  val isIncomplete = ide == null || out == null
  if (isIncomplete) {
    System.err.println(USAGE)
    exitProcess(1)
  }
  val model = ModelBuilder.build(Path.of(ide), depth)
  val target = Path.of(out)
  target.toAbsolutePath().parent.createDirectories()
  target.writeText(ModelJson.write(model))
  options["icons"]?.let { writeIcons(Path.of(ide), Path.of(it)) }
  println("${model.build}: ${model.extensionPoints.size} extension points, ${model.types.size} types -> $target")
}

/** The model of the jars [list] names, one a line. */
private fun writeJarModel(
  list: Path,
  target: Path
) {
  val jars = list.readLines().filter { it.isNotBlank() }.map(Path::of)
  target.toAbsolutePath().parent.createDirectories()
  target.writeText(ModelJson.write(ModelBuilder.ofJars(jars)))
}

/** The icon names of the IDE as a JSON array of strings, one a line. */
private fun writeIcons(
  home: Path,
  target: Path
) {
  target.toAbsolutePath().parent.createDirectories()
  val lines = IconCatalogue.build(home).joinToString(",\n") { "\"$it\"" }
  target.writeText("[\n$lines\n]\n")
}
