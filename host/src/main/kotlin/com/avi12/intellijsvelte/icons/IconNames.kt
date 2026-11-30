package com.avi12.intellijsvelte.icons

/** Where an icon named in code lives: the holder class and the static field of it. */
internal data class IconField(
  val className: String,
  val fieldName: String
)

/** Reads the names code gives the IDE's icons, `AllIcons.Actions.Copy`, into the class and field that hold them. */
internal object IconNames {
  private const val HOLDER_PACKAGE = "com.intellij.icons"
  private val NAME = Regex("""[A-Za-z_]\w*(\.[A-Za-z_]\w*){2,}""")

  /** The field of `name`, or null for text that is not an icon name; the class is always one of the platform's holders. */
  fun parse(name: String): IconField? {
    if (!NAME.matches(name)) {
      return null
    }
    val parts = name.split('.')
    val holders = parts.dropLast(1)
    return IconField("$HOLDER_PACKAGE.${holders.joinToString("$")}", parts.last())
  }
}
