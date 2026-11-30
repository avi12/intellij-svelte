package com.avi12.intellijsvelte.dev.resources

import com.intellij.openapi.project.Project
import java.nio.file.Path

/**
 * Has the IDE read the plugin's resources from the host project's folder, ahead of the jar. The platform allows that
 * only through internal API, so the class that does is compiled into development runs alone (`dev/internal`).
 */
internal interface DiskResources {
  /** Looks in [folder] as it is now, so a file added, edited or removed since is seen. */
  fun refresh(
    folder: Path,
    projects: List<Project>
  )
}

internal val diskResources: DiskResources by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalDiskResources")
    .getDeclaredConstructor()
    .newInstance() as DiskResources
}
