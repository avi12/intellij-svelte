package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.JsonValue

/** One change to the component tree, as `src/protocol/ops.ts` defines it. */
internal sealed interface Op {
  val id: Int

  data class Create(
    override val id: Int,
    val tag: String
  ) : Op

  data class SetAttribute(
    override val id: Int,
    val name: String,
    val value: JsonValue
  ) : Op

  data class UnsetAttribute(
    override val id: Int,
    val name: String
  ) : Op

  data class SetChildren(
    override val id: Int,
    val children: List<Int>
  ) : Op

  data class Listen(
    override val id: Int,
    val event: String
  ) : Op

  data class Unlisten(
    override val id: Int,
    val event: String
  ) : Op

  data class Dispose(
    override val id: Int
  ) : Op
}

/** The node that fills a surface; no node (an id of -1 on the wire) empties it. */
internal data class RootChange(
  val surface: String,
  val id: Int?
)

internal data class Commit(
  val ops: List<Op>,
  val root: RootChange?
)
