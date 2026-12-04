import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import type { RawExtension } from "#src/extensions/plan/plan-extension.js";
import { dummyAttributes } from "#src/extensions/typings/sample.js";

// The inputs `dump-extension-fixtures.ts` runs the TypeScript planner over: the cases of
// src/extensions/**/*.test.ts, widened to every branch the Rust port must match.

function noop() {}

/** Cases the fixtures are dumped for. */
export const METHOD_SIGNATURES = [
  "(Lfoo/Bar;I[Ljava/lang/String;)Z",
  "<T:Ljava/lang/Object;>(Ljava/util/List<+TT;>;Ljava/lang/Class<*>;)TT;",
  "(Lkotlin/coroutines/Continuation<-Lkotlin/Unit;>;)Ljava/lang/Object;",
  "()Ljava/util/Map$Entry<Ljava/lang/String;Ljava/lang/Integer;>;",
  "(Q)V",
  "()Lfoo/Box<Ljava/lang/String;>.Inner<Ljava/lang/Integer;>;"
];
/** Cases the fixtures are dumped for. */
export const CLASS_SIGNATURES = [
  "<T::Ljava/lang/CharSequence;>Ljava/lang/Object;Lfoo/Outer<TT;>.Inner;",
  "<K:Ljava/lang/Object;V::Ljava/lang/Comparable<TV;>;>Ljava/lang/Object;Ljava/util/Map<TK;TV;>;",
  "<T:Ljava/lang/Object;>Ljava/lang/Object;Qx;"
];
/** Cases the fixtures are dumped for. */
export const KOTLIN_DESCRIPTORS: readonly {
  descriptor: string;
  arity?: Record<string, number>;
}[] = [
  ...[
    "Ljava/lang/String;",
    "Ljava/lang/Object;",
    "[I",
    "[Ljava/lang/String;",
    "Ljava/util/Map$Entry<Ljava/lang/String;Ljava/lang/Integer;>;",
    "Lfoo/Outer$Inner;",
    "Ljava/util/List<+Ljava/lang/String;>;",
    "Ljava/util/Comparator<-Ljava/lang/String;>;",
    "Ljava/util/Collection<-Lfoo/Item;>;",
    "Ljava/lang/Class<*>;",
    "Lkotlin/jvm/functions/Function1<-Ljava/lang/String;+Lkotlin/Unit;>;",
    "Lkotlin/jvm/functions/Function0<Ljava/lang/Integer;>;",
    "Ljava/util/Map<Ljava/lang/String;+Ljava/util/List<Ljava/lang/Long;>;>;",
    "Ljava/util/Iterator<*>;",
    "TT;",
    "C",
    "V"
  ].map(descriptor => ({ descriptor })),
  {
    descriptor: "Lfoo/Box;",
    arity: {
      "foo.Box": 2
    }
  }
];

/** Cases the fixtures are dumped for. */
export const SHAPE_SIGNATURES = [
  "()Z",
  "()B",
  "()S",
  "()I",
  "()J",
  "()F",
  "()D",
  "()V",
  "()C",
  "()Ljava/lang/CharSequence;",
  "()Ljava/lang/String;",
  "()Ljava/lang/Integer;",
  "()Lkotlin/Unit;",
  "()Ldemo/Level;",
  "()Ljava/util/List<Ljava/lang/Integer;>;",
  "()Ljava/util/List<Ljava/lang/String;>;",
  "()Ljava/util/Collection<Ldemo/Level;>;",
  "()Ljava/util/List<*>;",
  "()Ljava/util/List;",
  "()Ljava/util/List<Lkotlin/Unit;>;",
  "()[Ljava/lang/String;",
  "()Ljavax/swing/Icon;",
  "()[I",
  "<T:Ljava/lang/Object;>()TT;"
];
/** Cases the fixtures are dumped for. */
export const LITERALS: readonly {
  signature: string;
  isNullable?: boolean;
  value: unknown;
}[] = [
  {
    signature: "()Ljava/lang/String;",
    value: 'a "quoted" $name'
  },
  {
    signature: "()J",
    value: 7
  },
  {
    signature: "()D",
    value: 2
  },
  {
    signature: "()F",
    value: 1.5
  },
  {
    signature: "()I",
    value: 3.5
  },
  {
    signature: "()[Ljava/lang/String;",
    value: ["a", "b"]
  },
  {
    signature: "()Ljava/lang/String;",
    isNullable: true,
    value: null
  },
  {
    signature: "()Z",
    value: null
  },
  {
    signature: "()Z",
    value: "x"
  },
  {
    signature: "()Z",
    value: true
  },
  {
    signature: "()Ljava/util/List<Ljava/lang/Integer;>;",
    value: [1, 2]
  },
  {
    signature: "()Ldemo/Level;",
    value: "HIGH"
  },
  {
    signature: "()Ljava/lang/String;",
    value: "tab\tnew\nline"
  }
];

/** Cases the fixtures are dumped for. */
export const PLAN_CASES: readonly {
  extension: RawExtension;
  isStrict?: boolean;
  isInternalAllowed?: boolean;
}[] = [
  {
    extension: {
      point: "com.intellij.startup",
      implementation: {
        execute: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.listener",
      implementation: {
        changed: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "Demo",
        names: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "t"
      },
      options: {
        waits: {
          isReady: {
            wait: "wait-edt-bounded",
            timeoutMs: 30
          }
        }
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "t",
        names: ["a"]
      },
      options: {
        waits: {
          isReady: {
            wait: "cached"
          },
          names: {
            timeoutMs: 1500
          }
        }
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "t",
        level: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: 3
      }
    }
  },
  {
    extension: {
      point: "com.intellij.worker",
      implementation: {
        work: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.needy",
      implementation: {
        work: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.generic",
      implementation: {
        handle: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "Demo"
      }
    }
  },
  {
    extension: {
      point: "com.intellij.panel",
      implementation: {
        changed: noop
      },
      options: {
        id: "ignored",
        attributes: {
          id: 'main <&"> 1'
        }
      }
    }
  },
  {
    extension: {
      point: "com.intellij.panel",
      implementation: {
        changed: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.panel",
      implementation: {
        changed: noop
      },
      options: {
        attributes: {
          id: "x",
          nope: "y"
        }
      }
    }
  },
  {
    extension: {
      point: "com.intellij.listnr",
      implementation: {}
    }
  },
  {
    extension: {
      point: "com.intellij.secret",
      implementation: {}
    }
  },
  {
    extension: {
      point: "com.intellij.secret",
      implementation: {
        changed: noop
      }
    },
    isInternalAllowed: true
  },
  {
    extension: {
      point: "com.intellij.sealed",
      implementation: {}
    }
  },
  {
    extension: {
      point: "org.other.foreign",
      implementation: {}
    }
  },
  {
    extension: {
      point: "com.intellij.data",
      implementation: {}
    }
  },
  {
    extension: {
      point: "com.intellij.painter",
      implementation: {
        icon: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.listener",
      implementation: {}
    }
  },
  {
    extension: {
      point: "com.intellij.listener",
      implementation: {
        changed: noop,
        closd: noop
      }
    }
  },
  {
    extension: {
      point: "com.intellij.checker",
      implementation: {}
    },
    isStrict: false
  },
  ...EXTENSION_MODEL.extensionPoints.map(({ name }) => ({
    extension: {
      point: name,
      implementation: {},
      options: {
        attributes: dummyAttributes({
          model: EXTENSION_MODEL,
          name
        })
      }
    },
    isStrict: false,
    isInternalAllowed: true
  }))
];
