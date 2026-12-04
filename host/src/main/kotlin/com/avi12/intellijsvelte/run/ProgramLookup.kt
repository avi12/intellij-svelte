package com.avi12.intellijsvelte.run

import java.io.File

// Windows starts only an .exe by its bare name; npm, npx and their like are .cmd files beside a shell script
private val SUFFIXES = listOf(".exe", ".cmd", ".bat", "")

/**
 * The file a program name stands for in the folders of a Windows PATH, the earliest folder first; the name itself
 * when none holds it, so a full path and a missing program are left to the system to judge.
 */
internal fun windowsProgramOf(
  name: String,
  path: String
): String {
  val folders = path.split(File.pathSeparator).filter { it.isNotEmpty() }
  val candidates = folders.asSequence().flatMap { folder -> SUFFIXES.map { File(folder, name + it) } }
  return candidates.firstOrNull { it.isFile }?.path ?: name
}
