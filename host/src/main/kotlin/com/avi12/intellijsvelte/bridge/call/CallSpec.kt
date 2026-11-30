package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** What a call does, as the wire names it. */
internal enum class CallKind(
  val wireName: String
) {
  ROOT("root"),
  STATIC("static"),
  METHOD("method"),
  NEW("new"),
  GET_FIELD("getField"),
  SET_FIELD("setField")
}

/** One call of a request or a batch, checked: `args` are still wire values, decoded once the member is known. */
internal data class CallSpec(
  val kind: CallKind,
  val className: String?,
  val target: JsonValue,
  val member: String?,
  val descriptor: String?,
  val args: List<JsonValue>,
  val thread: ThreadChoice?,
  val isKept: Boolean
) {
  val isClassRequired: Boolean
    get() = kind == CallKind.STATIC || kind == CallKind.NEW

  companion object {
    fun parse(json: JsonValue): CallSpec {
      val wireKind = json.requireString(Field.KIND)
      val kind =
        CallKind.entries.firstOrNull { it.wireName == wireKind }
          ?: throw BridgeFailure("call kind '$wireKind' is not one of ${CallKind.entries.joinToString { it.wireName }}")
      val spec =
        CallSpec(
          kind = kind,
          className = json.member(Field.CLASS).stringOrNull(),
          target = json.member(Field.TARGET),
          member = json.member(Field.MEMBER).stringOrNull(),
          descriptor = json.member(Field.DESCRIPTOR).stringOrNull(),
          args = json.member(Field.ARGS).itemsOrEmpty(),
          thread = json.member(Field.THREAD).stringOrNull()?.let(ThreadChoice::fromWire),
          isKept = json.member(Field.IS_KEPT).booleanOrNull() ?: true
        )
      spec.requireShape()
      return spec
    }
  }

  private fun requireShape() {
    val isMemberMissing = kind != CallKind.NEW && member == null
    if (isMemberMissing) {
      throw BridgeFailure("a ${kind.wireName} call needs a member")
    }
    val isClassMissing = isClassRequired && className == null
    if (isClassMissing) {
      throw BridgeFailure("a ${kind.wireName} call needs a class")
    }
  }
}
