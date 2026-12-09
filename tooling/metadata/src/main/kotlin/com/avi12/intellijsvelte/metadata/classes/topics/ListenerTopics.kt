package com.avi12.intellijsvelte.metadata.classes.topics

import com.avi12.intellijsvelte.metadata.descriptor.ListenerUse
import com.avi12.intellijsvelte.metadata.model.ListenerTopic
import com.avi12.intellijsvelte.metadata.model.Words

/** Joins what descriptors and class constants say about message bus topics, one entry per listener interface. */
internal object ListenerTopics {
  fun merge(
    registrations: List<ListenerUse>,
    constants: List<TopicConstant>
  ): List<ListenerTopic> {
    val registered = registrations.groupBy { it.listenerInterface }
    val declared =
      constants
        .sortedWith(compareBy({ it.topicClass }, { it.topicField }))
        .groupBy { it.listenerInterface }
    return (registered.keys + declared.keys)
      .sorted()
      .map { listener ->
        val constant = declared[listener]?.first()
        val uses = registered[listener].orEmpty()
        ListenerTopic(
          listenerInterface = listener,
          topicClass = constant?.topicClass,
          topicField = constant?.topicField,
          area = area(constant, uses),
          uses = uses.size
        )
      }
  }

  /** The level a constant is annotated with wins; otherwise where descriptors register the listener. */
  private fun area(
    constant: TopicConstant?,
    uses: List<ListenerUse>
  ): String {
    val annotated = constant?.area?.takeIf { it != Words.AREA_UNKNOWN }
    val registered = uses.map { it.area }.distinct()
    return annotated
      ?: registered.singleOrNull()
      ?: registered.firstOrNull { it == Words.AREA_PROJECT }
      ?: Words.AREA_UNKNOWN
  }
}
