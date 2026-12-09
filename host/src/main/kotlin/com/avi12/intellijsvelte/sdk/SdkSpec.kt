package com.avi12.intellijsvelte.sdk

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import java.nio.file.Path
import kotlin.io.path.isRegularFile

private val WINDOWS_EXTENSIONS = listOf(".exe", ".cmd", ".bat")
private val VERSION = Regex("""\d+(?:\.\d+)+(?:[-+][\w.]+)?""")

/** What an `.sdk` entrypoint says of its SDK, as the build wrote it. */
internal data class SdkSpec(
  val executable: String,
  val homes: List<String>,
  val versionArguments: List<String>
) {
  /** The program of an SDK folder, or null for a folder that is not one. */
  fun executableIn(
    home: Path,
    isWindows: Boolean
  ): Path? {
    // On Windows a file without an extension beside `.cmd` is a Unix script, which cannot be run
    val withExtensions = WINDOWS_EXTENSIONS.map { executable + it }
    val names = withExtensions.takeIf { isWindows } ?: listOf(executable)
    return names.map(home::resolve).firstOrNull { it.isRegularFile() }
  }

  /** The suggested folders, with `~` as the user's home. */
  fun homesUnder(userHome: String): List<String> =
    homes.map { home ->
      val isUnderUserHome = home == "~" || home.startsWith("~/")
      val expanded = (userHome + home.drop(1)).takeIf { isUnderUserHome } ?: home
      Path.of(expanded).toString()
    }

  companion object {
    fun of(entry: JsonValue?): SdkSpec? {
      val executable = entry?.member(Field.EXECUTABLE)?.stringOrNull() ?: return null
      return SdkSpec(
        executable,
        entry.member(Field.HOMES).stringsOrEmpty(),
        entry.member(Field.VERSION_ARGUMENTS).stringsOrEmpty()
      )
    }

    /** The first version number a program printed, or null when it printed none. */
    fun versionIn(output: String): String? = VERSION.find(output)?.value
  }
}
