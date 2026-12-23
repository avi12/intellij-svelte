package com.avi12.intellijsvelte.extensions

import com.intellij.openapi.project.DumbAware

/**
 * What every extension of the host is: each class `plugin.xml` names, and each object such a class hands the IDE to
 * call later, such as a quick fix, a template or a filter. The classes the build writes for `defineExtension` are ones
 * too. Being one promises that
 *
 * - it answers from the app, or from what the host keeps of the app's answers;
 * - it needs no index, so the IDE may call it in a project that has none, now or ever;
 * - an instance that projects and threads share holds no state of a project or of a call: that lives in a service of
 *   the project, as a value swapped whole or in a concurrent collection.
 *
 * A mark an IDE asks its extensions for is added here, and nowhere else. A class that cannot promise this stands with
 * its reason in `src/pipeline/host/host-extension.test.ts`.
 */
internal interface HostExtension : DumbAware
