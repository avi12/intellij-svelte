package com.avi12.intellijsvelte.ide.appearance

import com.intellij.openapi.util.SystemInfo
import java.lang.foreign.Arena
import java.lang.foreign.FunctionDescriptor
import java.lang.foreign.Linker
import java.lang.foreign.MemorySegment
import java.lang.foreign.SymbolLookup
import java.lang.foreign.ValueLayout
import java.lang.invoke.MethodHandle
import java.nio.charset.StandardCharsets

/** `HKEY_CURRENT_USER`, a handle Windows predefines: a negative 32-bit number, widened. */
private const val CURRENT_USER = -2147483647L

/** `RRF_RT_REG_DWORD`: only a number is an answer. */
private const val ONLY_NUMBER = 0x10
private const val ANSWERED = 0

/** `ERROR_FILE_NOT_FOUND`: the user never changed the setting. */
private const val NEVER_SET = 2

private const val COLOR_FILTER_KEY = "Software\\Microsoft\\ColorFiltering"
private const val THEME_KEY = "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"

/** The two color filters of Windows that invert: plain, and of a grayscale screen. */
private val INVERTING_FILTERS = setOf(1, 2)

/** `LSTATUS RegGetValueW(HKEY key, LPCWSTR path, LPCWSTR name, DWORD flags, LPDWORD type, PVOID data, LPDWORD size)`. */
private val regGetValue: MethodHandle by lazy {
  val library = SymbolLookup.libraryLookup("advapi32", Arena.global())
  val signature =
    FunctionDescriptor.of(
      ValueLayout.JAVA_INT,
      ValueLayout.JAVA_LONG,
      ValueLayout.ADDRESS,
      ValueLayout.ADDRESS,
      ValueLayout.JAVA_INT,
      ValueLayout.ADDRESS,
      ValueLayout.ADDRESS,
      ValueLayout.ADDRESS
    )
  Linker.nativeLinker().downcallHandle(library.find("RegGetValueW").orElseThrow(), signature)
}

/** A number of the user's registry, [unset] when it was never written; null where there is no registry to ask. */
private fun registryNumber(
  path: String,
  name: String,
  unset: Int
): Int? {
  if (!SystemInfo.isWindows) {
    return null
  }
  return runCatching {
    Arena.ofConfined().use { arena ->
      val value = arena.allocate(ValueLayout.JAVA_INT)
      val size = arena.allocateFrom(ValueLayout.JAVA_INT, Int.SIZE_BYTES)
      val status =
        regGetValue.invokeWithArguments(
          CURRENT_USER,
          arena.allocateFrom(path, StandardCharsets.UTF_16LE),
          arena.allocateFrom(name, StandardCharsets.UTF_16LE),
          ONLY_NUMBER,
          MemorySegment.NULL,
          value,
          size
        )
      when (status) {
        ANSWERED -> value.get(ValueLayout.JAVA_INT, 0)
        NEVER_SET -> unset
        else -> null
      }
    }
  }.getOrNull()
}

/** Whether Windows' color filter inverts the screen; null where there is no way to tell. */
internal fun isSystemColorInverted(): Boolean? {
  val isActive = registryNumber(COLOR_FILTER_KEY, "Active", unset = 0) ?: return null
  val filter = registryNumber(COLOR_FILTER_KEY, "FilterType", unset = 0)
  return isActive != 0 && filter in INVERTING_FILTERS
}

/** Whether Windows' "Transparency effects" switch is off; null where there is no way to tell. */
internal fun isSystemTransparencyReduced(): Boolean? =
  registryNumber(THEME_KEY, "EnableTransparency", unset = 1)?.let { it == 0 }
