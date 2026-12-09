import type { ExtensionPoint, Model } from "#src/metadata/model.js";

type ModelType = Model["types"][number];
type ModelMember = ModelType["members"][number];

const PROJECT = "com.intellij.openapi.project.Project";
const PROJECT_DESCRIPTOR = "Lcom/intellij/openapi/project/Project;";

function member({
  name,
  descriptor,
  parameters = [],
  returnType = "void",
  signature,
  ...flags
}: {
  name: string;
  descriptor: string;
  parameters?: readonly string[];
  returnType?: string;
  signature?: string;
} & Partial<Pick<ModelMember, "isAbstract" | "isSuspend" | "isReturnNullable" | "isFinal" | "apiStatus">>) {
  const described: ModelMember = {
    name,
    jvmDescriptor: descriptor,
    ...(signature !== undefined && {
       signature 
    }),
    parameters: parameters.map(type => ({
       type,
       isNullable: false 
    })),
    returnType,
    isStatic: false,
    isAbstract: flags.isAbstract ?? false,
    isSuspend: flags.isSuspend ?? false,
    apiStatus: flags.apiStatus ?? [],
    ...(flags.isReturnNullable !== undefined && {
       isReturnNullable: flags.isReturnNullable 
    }),
    ...(flags.isFinal !== undefined && {
       isFinal: flags.isFinal 
    })
  };
  return described;
}

function type({
  name,
  kind,
  members,
  superTypes = [],
  signature,
  apiStatus = []
}: {
  name: string;
  kind: ModelType["kind"];
  members: readonly ModelMember[];
  superTypes?: readonly string[];
  signature?: string;
  apiStatus?: ModelType["apiStatus"];
}) {
  const described: ModelType = {
    name,
    kind,
    superTypes: [...superTypes],
    apiStatus: [...apiStatus],
    isKotlin: false,
    ...(signature !== undefined && {
       signature 
    }),
    members: [...members]
  };
  return described;
}

function point({ name, kind, baseType, ...rest }: Pick<ExtensionPoint, "name" | "kind"> & Partial<ExtensionPoint>) {
  const described: ExtensionPoint = {
    area: "application",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    attributes: [],
    apiStatus: [],
    uses: 1,
    ...rest,
    name,
    kind,
    ...(baseType !== undefined && {
       baseType 
    })
  };
  return described;
}

/** A model small enough to read, with one base type of each shape the generator tells apart. */
export const EXTENSION_MODEL: Model = {
  schemaVersion: 2,
  classes: {},
  build: "XX-1.2.3",
  depth: 1,
  listenerTopics: [],
  extensionPoints: [
    point({
       name: "com.intellij.startup",
       kind: "interface",
       baseType: "demo.Startup" 
    }),
    point({
       name: "com.intellij.listener",
       kind: "interface",
       baseType: "demo.Listener" 
    }),
    point({
       name: "com.intellij.checker",
       kind: "interface",
       baseType: "demo.Checker" 
    }),
    point({
       name: "com.intellij.worker",
       kind: "abstractClass",
       baseType: "demo.Worker" 
    }),
    point({
       name: "com.intellij.needy",
       kind: "abstractClass",
       baseType: "demo.Needy" 
    }),
    point({
       name: "com.intellij.generic",
       kind: "interface",
       baseType: "demo.Generic" 
    }),
    point({
       name: "com.intellij.painter",
       kind: "interface",
       baseType: "demo.Painter" 
    }),
    point({
       name: "com.intellij.secret",
       kind: "interface",
       baseType: "demo.Listener",
       apiStatus: ["internal"] 
    }),
    point({
       name: "com.intellij.sealed",
       kind: "interface",
       baseType: "demo.Sealed" 
    }),
    point({
       name: "org.other.foreign",
       kind: "interface",
       baseType: "demo.Listener",
       declaringPlugin: "org.other" 
    }),
    point({
       name: "com.intellij.data",
       kind: "bean",
       beanClass: "demo.DataBean" 
    }),
    point({
      name: "com.intellij.panel",
      kind: "bean",
      beanClass: "demo.PanelEP",
      attributes: [
        {
           name: "id",
           via: "attribute",
           type: "string",
           isRequired: true 
        },
        {
           name: "factoryClass",
           via: "attribute",
           type: "class",
           isRequired: true,
           implements: "demo.Listener" 
        }
      ]
    })
  ],
  types: [
    type({
      name: "demo.Startup",
      kind: "interface",
      members: [
        member({
          name: "execute",
          descriptor: `(${PROJECT_DESCRIPTOR}Lkotlin/coroutines/Continuation;)Ljava/lang/Object;`,
          signature: `(${PROJECT_DESCRIPTOR}Lkotlin/coroutines/Continuation<-Lkotlin/Unit;>;)Ljava/lang/Object;`,
          parameters: [PROJECT, "kotlin.coroutines.Continuation"],
          returnType: "java.lang.Object",
          isAbstract: true,
          isSuspend: true,
          isReturnNullable: true
        })
      ]
    }),
    type({
      name: "demo.Listener",
      kind: "interface",
      members: [
        member({
           name: "changed",
           descriptor: "(Ljava/lang/String;I)V",
           parameters: ["java.lang.String", "int"],
           isAbstract: true 
        }),
        member({
           name: "closed",
           descriptor: "()V" 
        })
      ]
    }),
    type({
      name: "demo.Checker",
      kind: "interface",
      members: [
        member({
           name: "isReady",
           descriptor: `(${PROJECT_DESCRIPTOR})Z`,
           parameters: [PROJECT],
           returnType: "boolean",
           isAbstract: true 
        }),
        member({
           name: "getTitle",
           descriptor: "()Ljava/lang/String;",
           returnType: "java.lang.String",
           isAbstract: true 
        }),
        member({
           name: "names",
           descriptor: "()Ljava/util/List;",
           signature: "()Ljava/util/List<Ljava/lang/String;>;",
           returnType: "java.util.List" 
        }),
        member({
           name: "level",
           descriptor: "()Ldemo/Level;",
           returnType: "demo.Level" 
        }),
        member({
           name: "frozen",
           descriptor: "()Z",
           returnType: "boolean",
           isFinal: true 
        })
      ]
    }),
    type({
       name: "demo.Level",
       kind: "enum",
       members: [] 
    }),
    type({
      name: "demo.Worker",
      kind: "abstractClass",
      members: [
        member({
           name: "<init>",
           descriptor: "()V" 
        }),
        member({
           name: "work",
           descriptor: "()V",
           isAbstract: true 
        })
      ]
    }),
    type({
      name: "demo.Needy",
      kind: "abstractClass",
      members: [
        member({
           name: "<init>",
           descriptor: "(Ljava/lang/String;I)V",
           parameters: ["java.lang.String", "int"] 
        }),
        member({
           name: "work",
           descriptor: "()V",
           isAbstract: true 
        })
      ]
    }),
    type({
      name: "demo.Generic",
      kind: "interface",
      signature: "<T::Ljava/lang/CharSequence;>Ljava/lang/Object;",
      members: [
        member({
           name: "handle",
           descriptor: "(Ljava/lang/CharSequence;)V",
           signature: "(TT;)V",
           parameters: ["java.lang.CharSequence"],
           isAbstract: true 
        })
      ]
    }),
    type({
      name: "demo.Painter",
      kind: "interface",
      members: [member({
         name: "icon",
         descriptor: "()Ljavax/swing/Icon;",
         returnType: "javax.swing.Icon",
         isAbstract: true 
      })]
    }),
    type({
       name: "demo.Sealed",
       kind: "interface",
       apiStatus: ["nonExtendable"],
       members: [] 
    })
  ]
};
