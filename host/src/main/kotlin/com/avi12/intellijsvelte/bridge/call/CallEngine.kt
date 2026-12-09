package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.callbacks.Callbacks
import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.resolve.Candidate
import com.avi12.intellijsvelte.bridge.resolve.JvmDescriptor
import com.avi12.intellijsvelte.bridge.resolve.MemberResolver
import com.avi12.intellijsvelte.bridge.resolve.Overloads
import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueDecoder
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import java.lang.reflect.Modifier

/**
 * Makes one call on the Java side: finds the member by exact descriptor (or by name and arity, when that is
 * unambiguous), checks it against the policy, turns the arguments into what its parameters take and invokes it
 * through a cached method handle. It knows no thread: callers run it where the call belongs.
 */
internal class CallEngine(
  private val handles: HandleTable,
  private val resolver: MemberResolver,
  private val policy: ApiPolicy,
  private val callbacks: Callbacks? = null,
  private val roots: (String) -> Any?
) {
  fun invoke(
    spec: CallSpec,
    results: List<Any?>
  ): Any? {
    val decoder = ValueDecoder(handles, results, callbacks)
    val member = spec.member.orEmpty()
    return when (spec.kind) {
      CallKind.ROOT -> roots(member) ?: throw BridgeFailure("'$member' is not a root: use project or application")
      CallKind.NEW -> construct(spec, decoder)
      CallKind.STATIC -> call(resolver.classNamed(spec.className.orEmpty()), null, spec, decoder)
      CallKind.METHOD -> targetOf(spec, decoder).let { call(it.javaClass, it, spec, decoder) }
      CallKind.GET_FIELD -> accessField(spec, decoder, isWrite = false)
      CallKind.SET_FIELD -> accessField(spec, decoder, isWrite = true)
    }
  }

  /** The thread the platform's annotations ask for, when the call is resolvable before it runs; else nothing. */
  fun suggestedThread(spec: CallSpec): ThreadChoice? {
    val handleId = spec.target.member(Field.HANDLE_TAG).intOrNull()
    val owner =
      when {
        spec.className != null && spec.kind == CallKind.STATIC -> {
          runCatching {
            resolver.classNamed(spec.className)
          }.getOrNull()
        }

        handleId != null -> {
          runCatching { handles.get(handleId).javaClass }.getOrNull()
        }

        else -> {
          null
        }
      } ?: return null
    val isStatic = spec.kind == CallKind.STATIC
    val methods = runCatching { resolver.methods(owner, spec.member.orEmpty(), isStatic) }.getOrDefault(emptyList())
    val annotations =
      methods.flatMap { method ->
        method.declaredAnnotations.map { it.annotationClass.java.simpleName }
      }
    return ThreadChoice.defaultFor(owner.name, annotations)
  }

  private fun targetOf(
    spec: CallSpec,
    decoder: ValueDecoder
  ): Any {
    val target =
      decoder.decode(spec.target, Any::class.java) ?: throw BridgeFailure("a method call needs a target handle")
    val owner = spec.className?.let(resolver::classNamed)
    val isWrongType = owner != null && !owner.isInstance(target)
    if (isWrongType) {
      throw BridgeFailure("the target is a ${target.javaClass.name}, not a ${owner.name}")
    }
    return target
  }

  private fun call(
    owner: Class<*>,
    target: Any?,
    spec: CallSpec,
    decoder: ValueDecoder
  ): Any? {
    val name = spec.member.orEmpty()
    val methods = resolver.methods(owner, name, target == null)
    val candidates = methods.map { Candidate(it, JvmDescriptor.of(it), it.parameterTypes) }
    val chosen = Overloads.choose(candidates, spec, decoder, "${owner.name}#$name")
    policy.checkCall(chosen.member.declaringClass, name + chosen.descriptor, "${owner.name}#$name${chosen.descriptor}")
    val arguments = decodeAll(spec, chosen.parameters, decoder)
    return resolver.handleOf(chosen.member).invokeWithArguments(listOfNotNull(target) + arguments)
  }

  private fun construct(
    spec: CallSpec,
    decoder: ValueDecoder
  ): Any? {
    val owner = resolver.classNamed(spec.className.orEmpty())
    val isUninstantiable = owner.isInterface || Modifier.isAbstract(owner.modifiers)
    if (isUninstantiable) {
      throw BridgeFailure("${owner.name} is abstract: it cannot be constructed, only an implementation of it can")
    }
    val candidates = resolver.constructors(owner).map { Candidate(it, JvmDescriptor.of(it), it.parameterTypes) }
    val chosen = Overloads.choose(candidates, spec, decoder, "new ${owner.name}")
    policy.checkCall(owner, "<init>${chosen.descriptor}", "new ${owner.name}${chosen.descriptor}")
    return resolver.handleOf(chosen.member).invokeWithArguments(decodeAll(spec, chosen.parameters, decoder))
  }

  private fun accessField(
    spec: CallSpec,
    decoder: ValueDecoder,
    isWrite: Boolean
  ): Any? {
    val target = spec.target.takeIf { it != JsonNull }?.let { decoder.decode(it, Any::class.java) }
    val owner =
      spec.className?.let(resolver::classNamed) ?: target?.javaClass
        ?: throw BridgeFailure("a field needs a class or a target")
    val field = resolver.field(owner, spec.member.orEmpty())
    policy.checkCall(field.declaringClass, field.name + JvmDescriptor.of(field.type), "${owner.name}.${field.name}")
    if (!isWrite) {
      return field.get(target)
    }
    field.set(target, decoder.decode(spec.args.firstOrNull() ?: JsonNull, field.type))
    return null
  }

  private fun decodeAll(
    spec: CallSpec,
    parameters: Array<Class<*>>,
    decoder: ValueDecoder
  ): List<Any?> = spec.args.mapIndexed { index, json -> decoder.decode(json, parameters[index]) }
}
