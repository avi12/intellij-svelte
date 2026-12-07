package com.avi12.intellijsvelte.dev.register

import java.lang.reflect.Field

/** The field of that name on the class or the nearest superclass that declares it; builds of the IDE move them. */
internal fun declaredFieldOf(
  type: Class<*>,
  name: String
): Field? =
  generateSequence<Class<*>>(type) { it.superclass }
    .flatMap { it.declaredFields.asSequence() }
    .firstOrNull { it.name == name }
