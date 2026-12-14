import { type AstNode, children, identifierName, nodeField } from "#migrate/core/ast.js";

/** What an identifier does where it stands */
export const ROLE = {
  /** It declares a name (a variable, parameter, function, class, type) */
  BINDING: "binding",
  /** It reads a name */
  REFERENCE: "reference",
  /** `{ name }` in an object literal: key and value in one token */
  SHORTHAND_PROPERTY: "shorthand-property",
  /** `export { name }`: local and exported in one token */
  SHORTHAND_EXPORT: "shorthand-export"
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

/**
 * The text that replaces a token reading a renamed binding: `{ name }` keeps its key, `export { name }` its exported
 * name
 * @example
 * const text = renamedToken({ role: ROLE.SHORTHAND_PROPERTY, oldName: "text", newName: "title" });
 * console.log(text); // "text: title"
 */
export function renamedToken({ role, oldName, newName }: { role: Role; oldName: string; newName: string }) {
  switch (role) {
    case ROLE.SHORTHAND_PROPERTY:
      return `${oldName}: ${newName}`;
    case ROLE.SHORTHAND_EXPORT:
      return `${newName} as ${oldName}`;
    default:
      return newName;
  }
}

export interface IdentifierSite {
  readonly name: string;
  readonly start: number;
  readonly end: number;
  readonly role: Role;
}

/** `object.property` or `Namespace.Type`, with the property's range */
export interface MemberSite {
  readonly objectName: string;
  readonly propertyName: string;
  readonly start: number;
  readonly end: number;
}

/** Fields whose nodes declare names, by node type */
const BINDING_FIELDS: Readonly<Record<string, readonly string[]>> = {
  VariableDeclarator: ["id"],
  FunctionDeclaration: ["id", "params"],
  FunctionExpression: ["id", "params"],
  ArrowFunctionExpression: ["params"],
  TSDeclareFunction: ["id", "params"],
  TSFunctionType: ["params"],
  TSConstructorType: ["params"],
  TSMethodSignature: ["params"],
  TSCallSignatureDeclaration: ["params"],
  TSConstructSignatureDeclaration: ["params"],
  ClassDeclaration: ["id"],
  ClassExpression: ["id"],
  CatchClause: ["param"],
  TSTypeAliasDeclaration: ["id"],
  TSInterfaceDeclaration: ["id"],
  TSEnumDeclaration: ["id"],
  TSModuleDeclaration: ["id"],
  TSTypeParameter: ["name"],
  EachBlock: ["context", "index"],
  SnippetBlock: ["expression", "parameters"]
};

/** Fields that hold a name, not a reference, unless the node is `computed` */
const NAME_FIELDS: Readonly<Record<string, string>> = {
  Property: "key",
  PropertyDefinition: "key",
  MethodDefinition: "key",
  AccessorProperty: "key",
  TSAbstractPropertyDefinition: "key",
  TSAbstractMethodDefinition: "key",
  TSPropertySignature: "key",
  TSMethodSignature: "key",
  TSEnumMember: "id",
  ImportAttribute: "key",
  LabeledStatement: "label",
  BreakStatement: "label",
  ContinueStatement: "label",
  MetaProperty: "property"
};

/** Fields that read `object.name`, by node type: the object field and the name field */
const MEMBER_FIELDS: Readonly<
  Record<
    string,
    {
      object: string;
      property: string;
    }
  >
> = {
  MemberExpression: {
    object: "object",
    property: "property"
  },
  TSQualifiedName: {
    object: "left",
    property: "right"
  }
};

/** What one pass over a source found: its identifiers, member accesses and every node */
export class Scan {
  readonly identifiers: IdentifierSite[] = [];
  readonly members: MemberSite[] = [];
  readonly nodes: AstNode[] = [];
  readonly #seen = new Set<AstNode>();

  /**
   * Walks a program or a Svelte template into this scan
   * @example
   * const scan = new Scan();
   * scan.walk(program);
   */
  walk(root: AstNode) {
    this.#visit({
      node: root,
      isBinding: false
    });
  }

  /**
   * Whether the source declares a name anywhere (imports aside)
   * @example
   * if (scan.isDeclared("ToolWindowAnchor")) {
   *   console.log("shadowed");
   * }
   */
  isDeclared(name: string) {
    return this.identifiers.some(site => site.role === ROLE.BINDING && site.name === name);
  }

  /**
   * The sites that read a name
   * @example
   * const uses = scan.referencesTo("toolWindow");
   * console.log(uses.length);
   */
  referencesTo(name: string) {
    return this.identifiers.filter(site => site.role !== ROLE.BINDING && site.name === name);
  }

  /** Visits one node in a binding or a reading position */
  #visit({ node, isBinding }: { node: AstNode; isBinding: boolean }) {
    if (this.#seen.has(node)) {
      return;
    }

    this.#seen.add(node);
    this.nodes.push(node);

    if (node.type === "ImportDeclaration") {
      return;
    }

    if (node.type === "Identifier") {
      this.#identifier({
        node,
        isBinding
      });
      return;
    }

    const isPatternBinding = isBinding && this.#pattern(node);
    if (isPatternBinding) {
      return;
    }

    if (node.type === "ExportSpecifier") {
      this.#exportSpecifier(node);
      return;
    }

    this.#children(node);
  }

  /** Records an identifier and walks its type annotation */
  #identifier({ node, isBinding }: { node: AstNode; isBinding: boolean }) {
    const name = identifierName(node);
    if (name) {
      this.identifiers.push({
        name,
        start: node.start,
        end: node.end,
        role: isBinding ? ROLE.BINDING : ROLE.REFERENCE
      });
    }

    this.#rest({
      node,
      skip: []
    });
  }

  /** Walks a destructuring pattern in a binding position; false when the node is no pattern */
  #pattern(node: AstNode) {
    switch (node.type) {
      case "ObjectPattern":
      case "ArrayPattern":
      case "RestElement":
        this.#rest({
          node,
          skip: [],
          bindingFields: ["properties", "elements", "argument"]
        });
        return true;
      case "Property":
        this.#rest({
          node,
          skip: node["computed"] === true ? [] : ["key"],
          bindingFields: ["value"]
        });
        return true;
      case "AssignmentPattern":
        this.#rest({
          node,
          skip: [],
          bindingFields: ["left"]
        });
        return true;
      case "TSParameterProperty":
        this.#rest({
          node,
          skip: [],
          bindingFields: ["parameter"]
        });
        return true;
      default:
        return false;
    }
  }

  /** `export { name }` reads `name`; `export { name as other }` reads `name` only */
  #exportSpecifier(node: AstNode) {
    const local = nodeField({
      node,
      field: "local"
    });
    const exported = nodeField({
      node,
      field: "exported"
    });
    const name = identifierName(local);
    if (!local || !name) {
      return;
    }

    const isShorthand = exported?.start === local.start;
    this.identifiers.push({
      name,
      start: local.start,
      end: local.end,
      role: isShorthand ? ROLE.SHORTHAND_EXPORT : ROLE.REFERENCE
    });
  }

  /** Walks a node's children in reading position, minus names, plus bindings and member accesses */
  #children(node: AstNode) {
    const skip: string[] = [];
    const nameField = NAME_FIELDS[node.type];
    if (nameField && node["computed"] !== true) {
      skip.push(nameField);
    }

    const member = MEMBER_FIELDS[node.type];
    if (member && node["computed"] !== true) {
      this.#member({
        node,
        member
      });
      skip.push(member.property);
    }

    if (node.type === "Property" && node["shorthand"] === true) {
      this.#shorthandProperty(node);
      skip.push("value");
    }

    this.#rest({
      node,
      skip,
      bindingFields: BINDING_FIELDS[node.type] ?? []
    });
  }

  /** Records `object.property` when the object is a plain name */
  #member({
    node,
    member
  }: {
    node: AstNode;
    member: {
      object: string;
      property: string;
    };
  }) {
    const objectName = identifierName(
      nodeField({
        node,
        field: member.object
      })
    );
    const property = nodeField({
      node,
      field: member.property
    });
    const propertyName = identifierName(property);
    if (objectName && property && propertyName) {
      this.members.push({
        objectName,
        propertyName,
        start: property.start,
        end: property.end
      });
    }
  }

  /** `{ name }` reads `name` through a token that is also the key */
  #shorthandProperty(node: AstNode) {
    const value = nodeField({
      node,
      field: "value"
    });
    const name = identifierName(value);
    if (value && name) {
      this.identifiers.push({
        name,
        start: value.start,
        end: value.end,
        role: ROLE.SHORTHAND_PROPERTY
      });
    }
  }

  /** Visits the children not skipped, the binding fields in binding position */
  #rest({
    node,
    skip,
    bindingFields = []
  }: {
    node: AstNode;
    skip: readonly string[];
    bindingFields?: readonly string[];
  }) {
    for (const { child, field } of children(node)) {
      if (skip.includes(field)) {
        continue;
      }

      this.#visit({
        node: child,
        isBinding: bindingFields.includes(field)
      });
    }
  }
}
