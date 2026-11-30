package com.avi12.intellijsvelte.bridge.resolve

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.call.CallSpec
import com.avi12.intellijsvelte.bridge.values.Scalars
import com.avi12.intellijsvelte.bridge.values.ValueDecoder
import com.avi12.intellijsvelte.json.JsonValue

/** One overload a call may mean: its descriptor, its parameter types, and what to invoke. */
internal class Candidate<Member>(
  val member: Member,
  val descriptor: String,
  val parameters: Array<Class<*>>
)

/** Picks the overload a call means: by exact descriptor, else by arity and what the arguments fit. */
internal object Overloads {
  fun <Member> choose(
    candidates: List<Candidate<Member>>,
    spec: CallSpec,
    decoder: ValueDecoder,
    display: String
  ): Candidate<Member> {
    if (candidates.isEmpty()) {
      throw BridgeFailure("$display: no public member of that name (is it spelled right, and public?)")
    }
    val wanted = spec.descriptor ?: return byArguments(candidates, spec, decoder, display)
    return candidates.firstOrNull { it.descriptor == wanted }
      ?: throw BridgeFailure("$display has no overload $wanted; it has ${listing(candidates)}")
  }

  private fun <Member> byArguments(
    candidates: List<Candidate<Member>>,
    spec: CallSpec,
    decoder: ValueDecoder,
    display: String
  ): Candidate<Member> {
    val ofArity = candidates.filter { it.parameters.size == spec.args.size }
    val fitting = ofArity.takeIf { it.size < 2 } ?: ofArity.filter { fits(it, spec.args, decoder) }
    return fitting.singleOrNull() ?: mostSpecific(fitting)
      ?: throw BridgeFailure(
        "$display: ${fitting.size} overloads fit these ${spec.args.size} arguments (or none does): " +
          "pass descriptor, one of ${listing(candidates)}"
      )
  }

  private fun listing(candidates: List<Candidate<*>>) = candidates.joinToString { it.descriptor }.ifEmpty { "none" }

  /** The overload every other one accepts as well: (String) beside (CharSequence); null when none stands out. */
  private fun <Member> mostSpecific(candidates: List<Candidate<Member>>): Candidate<Member>? =
    candidates.singleOrNull { candidate ->
      candidates.all { other ->
        candidate.parameters.indices.all {
          Scalars.boxed(other.parameters[it]).isAssignableFrom(Scalars.boxed(candidate.parameters[it]))
        }
      }
    }

  private fun fits(
    candidate: Candidate<*>,
    args: List<JsonValue>,
    decoder: ValueDecoder
  ) = runCatching { args.forEachIndexed { index, json -> decoder.decode(json, candidate.parameters[index]) } }.isSuccess
}
