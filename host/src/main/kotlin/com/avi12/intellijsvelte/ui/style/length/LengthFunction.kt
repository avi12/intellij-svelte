package com.avi12.intellijsvelte.ui.style.length

import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.sign
import kotlin.math.truncate

/** A math function of the engine's normal form, over amounts that are already known. */
internal enum class LengthFunction(
  val wireName: String,
  val work: (List<Double>) -> Double
) {
  LEAST("min", { it.min() }),
  GREATEST("max", { it.max() }),
  PRODUCT("mul", { amounts -> amounts.reduce(Double::times) }),
  INVERSE("inv", { 1 / it.first() }),
  NEAREST("round", { (amount, step) -> floor(amount / step + HALF_STEP) * step }),
  UP("ceil", { (amount, step) -> kotlin.math.ceil(amount / step) * step }),
  DOWN("floor", { (amount, step) -> floor(amount / step) * step }),
  TO_ZERO("trunc", { (amount, step) -> truncate(amount / step) * step }),
  MODULUS("mod", { (amount, step) -> amount - step * floor(amount / step) }),
  REMAINDER("rem", { (amount, step) -> amount % step }),
  MAGNITUDE("abs", { abs(it.first()) }),
  SIGN("sign", { sign(it.first()) }),
  DISTANCE("hypot", { amounts -> amounts.fold(0.0, ::hypot) });

  companion object {
    fun named(name: String): LengthFunction? = entries.firstOrNull { it.wireName == name }
  }
}

private const val HALF_STEP = 0.5
