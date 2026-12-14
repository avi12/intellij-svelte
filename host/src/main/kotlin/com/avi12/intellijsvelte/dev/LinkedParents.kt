package com.avi12.intellijsvelte.dev

/**
 * The parents a plugin's class loader has once [wanted] are linked, or null when it has them all. A wanted module
 * replaces only a parent that is the same module ([moduleKey]: its plugin and content module), which a plugin unloaded
 * and loaded again left behind; every other module of that plugin stays, as the platform's content modules with
 * class loaders of their own (Search Everywhere) share the id of the core plugin that links often name.
 */
internal fun <Module : Any> linkedParents(
  parents: List<Module>,
  wanted: List<Module>,
  moduleKey: (Module) -> Any
): List<Module>? {
  // By identity: a plugin that was unloaded and loaded again has a new descriptor, with a new loader
  val added = wanted.filter { module -> parents.none { it === module } }.distinct()
  if (added.isEmpty()) {
    return null
  }
  val addedKeys = added.map(moduleKey).toSet()
  return parents.filterNot { moduleKey(it) in addedKeys } + added
}
