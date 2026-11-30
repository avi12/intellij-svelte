package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field

/** Reads a `commit` payload; mirrors `OpKind` in `src/protocol/ops.ts`. */
internal object OpParser {
  private val PARSERS: Map<String, (Int, JsonValue) -> Op> =
    mapOf(
      "create" to { id, json -> Op.Create(id, json.requireString(Field.TAG)) },
      "set" to { id, json -> Op.SetAttribute(id, json.requireString(Field.NAME), json.member(Field.VALUE)) },
      "unset" to { id, json -> Op.UnsetAttribute(id, json.requireString(Field.NAME)) },
      "children" to
        { id, json -> Op.SetChildren(id, json.member(Field.CHILDREN).itemsOrEmpty().mapNotNull { it.intOrNull() }) },
      "listen" to { id, json -> Op.Listen(id, json.requireString(Field.EVENT)) },
      "unlisten" to { id, json -> Op.Unlisten(id, json.requireString(Field.EVENT)) },
      "dispose" to { id, _ -> Op.Dispose(id) }
    )

  fun parse(data: JsonValue): Commit {
    val ops = data.member(Field.OPS).itemsOrEmpty().map(::parseOp)
    val root = data.member(Field.ROOT)
    return Commit(ops, root.takeUnless { it == JsonNull }?.let(::parseRoot))
  }

  private fun parseOp(json: JsonValue): Op {
    val kind = json.requireString(Field.OP)
    val parser = PARSERS[kind] ?: throw JsonShapeException("Unknown operation '$kind'")
    return parser(json.requireInt(Field.ID), json)
  }

  private fun parseRoot(json: JsonValue): RootChange {
    val id = json.requireInt(Field.ID)
    return RootChange(json.requireString(Field.SURFACE), id.takeIf { it >= 0 })
  }
}
