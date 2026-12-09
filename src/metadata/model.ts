import { z } from "zod";

import { classFactsSchema, kotlinMemberSchema } from "./kotlin.ts";

// The shape of model.json, which tooling/metadata writes from an IDE's own
// descriptors and class files. This schema is the one place it is typed.

/** The id of the plugin the platform itself is, which owns the extension points under `com.intellij`. */
export const PLATFORM_PLUGIN = "com.intellij";

/** The version of the model's shape; a cached model of another version is dumped again. */
export const MODEL_SCHEMA_VERSION = 2 as const;

/** Where an extension point or a listener lives. */
export const Area = {
  APPLICATION: "application",
  PROJECT: "project",
  MODULE: "module",
  UNKNOWN: "unknown"
} as const;

/** What an extension of a point must be: XML attributes of a bean, or a class of a base type. */
export const PointKind = {
  BEAN: "bean",
  INTERFACE: "interface",
  ABSTRACT_CLASS: "abstractClass",
  CLASS: "class",
  UNKNOWN: "unknown"
} as const;

const TypeKind = {
  INTERFACE: "interface",
  ABSTRACT_CLASS: "abstractClass",
  CLASS: "class",
  ENUM: "enum",
  ANNOTATION: "annotation"
} as const;

/** How a bean reads one of its values from XML. */
export const AttributeVia = {
  ATTRIBUTE: "attribute",
  TAG: "tag",
  OTHER: "other"
} as const;

/** What a bean's value is; `class` names a class the plugin must provide, `other` is a collection or a nested bean. */
export const AttributeType = {
  STRING: "string",
  BOOLEAN: "boolean",
  INT: "int",
  NUMBER: "number",
  ENUM: "enum",
  CLASS: "class",
  OTHER: "other"
} as const;

/** One of `AttributeType`'s values. */
export type AttributeType = (typeof AttributeType)[keyof typeof AttributeType];

/** `@ApiStatus` and deprecation, as the class files carry them. */
export const ApiStatus = {
  INTERNAL: "internal",
  EXPERIMENTAL: "experimental",
  OVERRIDE_ONLY: "overrideOnly",
  NON_EXTENDABLE: "nonExtendable",
  OBSOLETE: "obsolete",
  SCHEDULED_FOR_REMOVAL: "scheduledForRemoval",
  DEPRECATED: "deprecated"
} as const;

const apiStatusSchema = z.array(z.enum(ApiStatus));
const beanAttributeSchema = z.object({
  name: z.string(),
  via: z.enum(AttributeVia),
  type: z.enum(AttributeType),
  javaType: z.string().optional(),
  isRequired: z.boolean(),
  enumValues: z.array(z.string()).optional(),
  /** The type the class named here must have, from `<with implements>`. */
  implements: z.string().optional()
});
const extensionPointSchema = z.object({
  /** The qualified name, as an extension is registered under it. */
  name: z.string(),
  area: z.enum(Area),
  isDynamic: z.boolean(),
  /** The id of the plugin that declares it; `com.intellij` for the platform. */
  declaringPlugin: z.string(),
  kind: z.enum(PointKind),
  beanClass: z.string().optional(),
  baseType: z.string().optional(),
  attributes: z.array(beanAttributeSchema),
  apiStatus: apiStatusSchema,
  /** How many extensions the IDE itself registers. */
  uses: z.number(),
  /** The product that alone has it (`IU`), in a model merged from several IDEs. */
  onlyIn: z.string().optional()
});
const listenerTopicSchema = z.object({
  listenerInterface: z.string(),
  /** The class that holds the `Topic` constant, and the constant's name, when one was found. */
  topicClass: z.string().optional(),
  topicField: z.string().optional(),
  area: z.enum(Area),
  uses: z.number()
});
const memberSchema = z.object({
  name: z.string(),
  jvmDescriptor: z.string(),
  /** The generic signature, when the member has one. */
  signature: z.string().optional(),
  parameters: z.array(
    z.object({
      name: z.string().optional(),
      type: z.string(),
      isNullable: z.boolean().optional(),
      /** The type arguments a type annotation marks nullable, by position. */
      nullableArguments: z.array(z.number()).optional()
    })
  ),
  returnType: z.string(),
  isReturnNullable: z.boolean().optional(),
  isStatic: z.boolean(),
  isAbstract: z.boolean(),
  /** A final method cannot be overridden; a model dumped before this field was added leaves it out. */
  isFinal: z.boolean().optional(),
  /** What Kotlin declares, for a member of a Kotlin type. */
  kotlin: kotlinMemberSchema.optional(),
  isSuspend: z.boolean(),
  apiStatus: apiStatusSchema
});
const typeSchema = z.object({
  name: z.string(),
  kind: z.enum(TypeKind),
  superTypes: z.array(z.string()),
  apiStatus: apiStatusSchema,
  isKotlin: z.boolean(),
  signature: z.string().optional(),
  members: z.array(memberSchema)
});

/** `model.json`: everything read from one IDE build. */
export const modelSchema = z.object({
  schemaVersion: z.literal(MODEL_SCHEMA_VERSION),
  /** The build number, as `build.txt` has it (`WS-263.7307.202`). */
  build: z.string(),
  /** How many steps from a base type or bean class the types go. */
  depth: z.number(),
  extensionPoints: z.array(extensionPointSchema),
  listenerTopics: z.array(listenerTopicSchema),
  types: z.array(typeSchema),
  /** By binary name, the classes signatures name that are generic, `internal`, sealed or value classes. */
  classes: z.record(z.string(), classFactsSchema)
});

/** The metadata model of an IDE build. */
export type Model = z.infer<typeof modelSchema>;
/** One extension point of the model. */
export type ExtensionPoint = z.infer<typeof extensionPointSchema>;
/** One message bus topic of the model, by the listener interface a descriptor's `<listener topic>` names. */
export type ListenerTopic = z.infer<typeof listenerTopicSchema>;
/** One attribute or child tag of a bean extension point. */
export type BeanAttribute = z.infer<typeof beanAttributeSchema>;
