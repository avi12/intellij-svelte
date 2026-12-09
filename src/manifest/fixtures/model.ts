import type { ExtensionPoint, Model } from "#src/metadata/model.js";

const POINT: ExtensionPoint = {
  name: "com.intellij.note",
  area: "application",
  isDynamic: true,
  declaringPlugin: "com.intellij",
  kind: "bean",
  beanClass: "demo.NoteBean",
  attributes: [],
  apiStatus: [],
  uses: 3
};

/** A model small enough to read: one point of each sort the generator and the census tell apart. */
export const FIXTURE_MODEL: Model = {
  schemaVersion: 2,
  classes: {},
  build: "XX-1.2.3",
  depth: 1,
  extensionPoints: [
    {
      ...POINT,
      attributes: [
        {
          name: "tone",
          via: "attribute",
          type: "enum",
          javaType: "demo.NoteBean$Tone",
          isRequired: false,
          enumValues: ["LOUD", "VeryQuiet"]
        },
        {
          name: "key",
          via: "attribute",
          type: "string",
          javaType: "java.lang.String",
          isRequired: true
        },
        {
          name: "body",
          via: "tag",
          type: "string",
          javaType: "java.lang.String",
          isRequired: false
        },
        {
          name: "feature-id",
          via: "attribute",
          type: "int",
          javaType: "int",
          isRequired: false
        },
        {
          name: "items",
          via: "other",
          type: "other",
          javaType: "java.util.List",
          isRequired: false
        }
      ]
    },
    {
      ...POINT,
      name: "org.extra.flag",
      declaringPlugin: "org.extra",
      isDynamic: false,
      beanClass: "demo.FlagBean",
      apiStatus: ["experimental"],
      attributes: [
        {
          name: "isOn",
          via: "attribute",
          type: "boolean",
          javaType: "boolean",
          isRequired: false
        }
      ],
      uses: 0
    },
    {
      ...POINT,
      name: "com.intellij.hidden",
      apiStatus: ["internal"]
    },
    {
      ...POINT,
      name: "com.intellij.runner",
      beanClass: "demo.RunnerBean",
      attributes: [
        {
          name: "implementationClass",
          via: "attribute",
          type: "class",
          isRequired: true,
          implements: "demo.Greeter"
        }
      ]
    },
    {
      name: "com.intellij.greeter",
      area: "project",
      isDynamic: true,
      declaringPlugin: "com.intellij",
      kind: "interface",
      baseType: "demo.Greeter",
      attributes: [],
      apiStatus: [],
      uses: 2
    }
  ],
  listenerTopics: [
    {
      listenerInterface: "demo.Listener",
      topicClass: "demo.Topics",
      topicField: "TOPIC",
      area: "project",
      uses: 1
    }
  ],
  types: [
    {
      name: "demo.Greeter",
      kind: "interface",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: [
        {
          name: "greet",
          jvmDescriptor: "()V",
          parameters: [],
          returnType: "void",
          isStatic: false,
          isAbstract: true,
          isSuspend: false,
          apiStatus: []
        }
      ]
    }
  ]
};
