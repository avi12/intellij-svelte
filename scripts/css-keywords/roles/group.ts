/**
 * What the keywords of a family of properties mean. Each group names the properties it is true of: a keyword is never
 * described by its name alone, since contain means something else in object-fit than in contain-intrinsic-size.
 */
export interface RoleGroup {
  properties: RegExp;
  words: Readonly<Record<string, string>>;
}
