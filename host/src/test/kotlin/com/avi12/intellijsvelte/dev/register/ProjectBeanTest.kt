package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.dev.register.registrars.beanOf
import com.intellij.openapi.project.Project
import com.intellij.util.xmlb.annotations.Attribute
import org.jdom.Element
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy

// Shaped as the platform's ConfigurableEP: one constructor for the application, one for a project
private class Bean(
  val project: Project?
) {
  constructor() : this(null)

  @field:Attribute("id")
  @JvmField
  var id: String? = null
}

class ProjectBeanTest {
  private val project =
    Proxy.newProxyInstance(javaClass.classLoader, arrayOf(Project::class.java)) { _, _, _ -> null } as Project
  private val element = Element("projectConfigurable").setAttribute("id", "page")

  @Test
  fun `makes a project point's bean with its project`() {
    val bean = beanOf(Bean::class.java, element, project) as Bean

    assertSame(project, bean.project)
    assertEquals("page", bean.id)
  }

  @Test
  fun `makes an application point's bean without one`() {
    assertNull((beanOf(Bean::class.java, element, null) as Bean).project)
  }
}
