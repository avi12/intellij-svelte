import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * The syntax tree the IDE parsed a file into, with the text as it is typed: a `grammar` language's rules and
 * tokens by name, and any other language's element types.
 *
 * @param path - The file, by its full path.
 * @returns The file's node, or null when there is no such file.
 * @example
 *   const tree = await readSyntaxTree(file.path);
 *   const functions = tree?.children.filter(node => node.type === "function") ?? [];
 */
export function readSyntaxTree(path: string) {
  return ideLink().sendMessage(MessageType.READ_SYNTAX_TREE, { path });
}
