package com.avi12.intellijsvelte.gate

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** What a gate asks of a project: the dependencies its `package.json` files list, and whether a file is there. */
internal interface ProjectFacts {
  val dependencies: Set<String>
  val isTrusted: Boolean

  fun hasFile(relativePath: String): Boolean
}

/**
 * The plugin's `activeWhen`, as the build wrote it: every part given must hold, and a part lists alternatives (a
 * project that depends on any of the names, or has any of the files). No gate at all means always active.
 */
internal class ProjectGate(
  private val dependsOn: List<String>,
  private val fileExists: List<String>,
  val isTrustRequired: Boolean = false
) {
  /** The files whose appearing or going can change the answer, as project-relative paths. */
  val watchedPaths: List<String> = fileExists + PACKAGE_JSON

  fun isActive(facts: ProjectFacts): Boolean {
    val isDependedOn = dependsOn.isEmpty() || dependsOn.any { it in facts.dependencies }
    val hasFile = fileExists.isEmpty() || fileExists.any(facts::hasFile)
    val isTrustMet = !isTrustRequired || facts.isTrusted
    return isTrustMet && isDependedOn && hasFile
  }

  companion object {
    const val PACKAGE_JSON = "package.json"
    private val DEPENDENCY_SECTIONS =
      listOf("dependencies", "devDependencies", "peerDependencies", "optionalDependencies")

    /** Reads the JSON the build writes under `activeWhen`; none (or anything unreadable) is no gate. */
    fun parse(json: String?): ProjectGate? {
      val entry = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } as? JsonObject ?: return null
      return ProjectGate(
        entry.member(Field.DEPENDS_ON).stringsOrEmpty(),
        entry.member(Field.FILE_EXISTS).stringsOrEmpty(),
        entry.member(Field.IS_TRUSTED).booleanOrNull() == true
      )
    }

    /** The names a `package.json` lists as dependencies of any kind (peer and optional included). */
    fun dependencyNames(packageJson: String): Set<String> {
      val root = runCatching { JsonReader(packageJson).readDocument() }.getOrNull() as? JsonObject ?: return emptySet()
      return DEPENDENCY_SECTIONS
        .flatMap { section ->
          (root.member(section) as? JsonObject)?.members?.keys.orEmpty()
        }.toSet()
    }
  }
}
