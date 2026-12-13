package com.avi12.intellijsvelte.dev.errors

/** One error the IDE logged, cut down to what the problem feed needs; plain data so it is tested without a platform. */
internal data class IdeError(
  val loggerName: String,
  val message: String,
  val throwableClass: String?,
  val frames: List<Frame>
) {
  /** One line of a stack: [owner] is the class name, `Foo$$hot$3` for a hot-swapped one. */
  data class Frame(
    val owner: String,
    val method: String,
    val file: String?,
    val line: Int
  ) {
    val text: String
      get() {
        val place = file ?: "Unknown Source"
        val hasLine = line > 0
        return if (hasLine) {
          "$owner.$method($place:$line)"
        } else {
          "$owner.$method($place)"
        }
      }
  }
}

/**
 * What a coding agent does about a known error: [text] always, [fix] only when the edit is mechanical (the same
 * replacement at the plugin frame).
 */
internal data class IdeErrorHint(
  val text: String,
  val fix: String? = null
)

/** What marks a class as this plugin's: its own package, a plugin's `p_*` package, hot-swapped or not. */
private val PLUGIN_CLASS = Regex("""^(com\.avi12\.intellijsvelte\.|p_[A-Za-z0-9_]+\.)""")

internal fun isPluginClass(name: String) = PLUGIN_CLASS.containsMatchIn(name)

/** The first frame (the one nearest the throw) that belongs to the plugin. */
internal fun pluginFrameOf(error: IdeError) = error.frames.firstOrNull { isPluginClass(it.owner) }

/** Whether the plugin is involved at all: a frame of it, or a logger named after one of its classes. */
internal fun involvesPlugin(error: IdeError) =
  pluginFrameOf(error) != null || isPluginClass(error.loggerName.removePrefix("#"))
