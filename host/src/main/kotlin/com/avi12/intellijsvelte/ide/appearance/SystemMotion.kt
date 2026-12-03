package com.avi12.intellijsvelte.ide.appearance

import com.intellij.openapi.util.SystemInfo
import java.lang.foreign.Arena
import java.lang.foreign.FunctionDescriptor
import java.lang.foreign.Linker
import java.lang.foreign.SymbolLookup
import java.lang.foreign.ValueLayout
import java.lang.invoke.MethodHandle

/** `SPI_GETCLIENTAREAANIMATION`: Windows' "Animation effects" switch, which browsers read for reduced motion. */
private const val CLIENT_AREA_ANIMATION = 0x1042

/** `BOOL SystemParametersInfoW(UINT action, UINT parameter, PVOID value, UINT change)` of `user32`. */
private val systemParametersInfo: MethodHandle by lazy {
  val user32 = SymbolLookup.libraryLookup("user32", Arena.global())
  val signature =
    FunctionDescriptor.of(
      ValueLayout.JAVA_INT,
      ValueLayout.JAVA_INT,
      ValueLayout.JAVA_INT,
      ValueLayout.ADDRESS,
      ValueLayout.JAVA_INT
    )
  Linker.nativeLinker().downcallHandle(user32.find("SystemParametersInfoW").orElseThrow(), signature)
}

/** Whether the system asks for less motion; null where there is no way to tell. */
internal fun isSystemMotionReduced(): Boolean? {
  if (!SystemInfo.isWindows) {
    return null
  }
  return runCatching {
    Arena.ofConfined().use { arena ->
      val isAnimating = arena.allocate(ValueLayout.JAVA_INT)
      val isAnswered = systemParametersInfo.invokeWithArguments(CLIENT_AREA_ANIMATION, 0, isAnimating, 0) != 0
      (isAnimating.get(ValueLayout.JAVA_INT, 0) == 0).takeIf { isAnswered }
    }
  }.getOrNull()
}
