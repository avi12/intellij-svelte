package com.avi12.intellijsvelte.split

/** Which part of the IDE these classes run in. Remote development runs a split plugin once on each side. */
internal enum class SplitSide {
  /** One process with the UI and the project: a local IDE, or a plugin without `splitMode`. */
  WHOLE,

  /** The remote machine: the project and the app's process, but no screen. */
  BACKEND,

  /** The user's machine: the screen, and no app process of its own. */
  FRONTEND;

  companion object {
    /** A local IDE loads the modules of both sides; each side of remote development loads only its own. */
    fun of(
      hasFrontend: Boolean,
      hasBackend: Boolean
    ): SplitSide {
      val isOneSided = hasFrontend != hasBackend
      if (!isOneSided) {
        return WHOLE
      }
      return if (hasFrontend) {
        FRONTEND
      } else {
        BACKEND
      }
    }
  }
}
