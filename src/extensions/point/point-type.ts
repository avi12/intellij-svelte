/** What a parameter or a result of a method of the plugin's own extension point is, as `defineExtensionPoint` says. */
export const PointType = {
  /** `String`: a string. */
  STRING: "string",
  /** `Boolean`: a boolean. */
  BOOLEAN: "boolean",
  /** `Int`: a whole number. */
  INT: "int",
  /** `Double`: a number. */
  DOUBLE: "double",
  /** `List<String>`: an array of strings. */
  STRING_LIST: "string[]",
  /** `Project`: a handle of the bridge. */
  PROJECT: "project",
  /** `VirtualFile`: a handle of the bridge. */
  FILE: "file",
  /** No result; what a method that names none returns. */
  VOID: "void"
} as const;

/** One of `PointType`'s values. */
export type PointType = (typeof PointType)[keyof typeof PointType];
