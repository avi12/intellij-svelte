package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.codeInspection.options.OptPane
import com.intellij.codeInspection.options.OptRegularComponent
import kotlin.math.roundToInt

/** Whether a number setting fits the IDE's number field, which holds whole numbers only. */
private fun isWhole(value: JsonValue): Boolean = value is JsonNumber && value.value % 1.0 == 0.0

private fun controlOf(option: InspectionOption): OptRegularComponent {
  val default = option.default
  if (default is JsonBoolean) {
    return OptPane.checkbox(option.key, option.label)
  }
  if (isWhole(default)) {
    return OptPane.number(option.key, option.label, Int.MIN_VALUE, Int.MAX_VALUE)
  }
  if (option.choices.isEmpty()) {
    return OptPane.string(option.key, option.label)
  }
  return OptPane.dropdown(option.key, option.label, option.choices, { it }, { it })
}

/** The controls of Settings > Editor > Inspections for an inspection's own settings. */
internal fun optionsPaneOf(options: List<InspectionOption>): OptPane = OptPane(options.map(::controlOf))

/** A value in the type its control reads. */
internal fun shownValue(value: JsonValue): Any? =
  when (value) {
    is JsonBoolean -> {
      value.isTrue
    }

    is JsonNumber -> {
      shownNumber(value)
    }

    is JsonString -> {
      value.value
    }

    else -> {
      null
    }
  }

private fun shownNumber(number: JsonNumber): Any {
  if (isWhole(number)) {
    return number.value.roundToInt()
  }
  return number.value.toString()
}
