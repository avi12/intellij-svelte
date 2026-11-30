import type { Application } from "#src/bridge/generated/com/intellij/openapi/application/Application.js";
import type { Project } from "#src/bridge/generated/com/intellij/openapi/project/Project.js";

import { call } from "./calls/call.ts";

/**
 * The open project, as a handle: where most of the IDE's services are reached from.
 *
 * @example
 * const project = await currentProject();
 * const manager = await FileEditorManager.getInstance(project);
 *
 * @returns A handle to the project the plugin runs in.
 */
export function currentProject() {
  return call<Project>({
    kind: "root",
    member: "project"
  });
}

/**
 * The application, as a handle: the IDE itself, which application services hang from.
 *
 * @example
 * const application = await currentApplication();
 * const isHeadless = await application.isHeadlessEnvironment();
 *
 * @returns A handle to the running application.
 */
export function currentApplication() {
  return call<Application>({
    kind: "root",
    member: "application"
  });
}
