// The inputs of the cases in `src/theme/*.test.ts`, and a few more for the corners of the reading and resolving, as
// the Rust theme engine's fixtures are dumped from them

const ACCENT = "#3574f0";
const BOTH_SIDES = {
  name: "Dusk",
  colors: {
    accent: "light-dark(#3574f0, #5b7fd6)"
  },
  ui: {
    "*": {
      selectionBackground: "accent"
    },
    "ProgressBar.progressColor": "accent",
    "Button.arc": 6
  },
  editorScheme: {
    colors: {
      SELECTION_BACKGROUND: "accent"
    },
    attributes: {
      DEFAULT_KEYWORD: {
        foreground: "#CF8E6D",
        fontStyle: "bold"
      },
      ERRORS_ATTRIBUTES: {
        effects: {
          wave: "light-dark(#d93025, #ff6b68)"
        }
      },
      DEFAULT_STRING: {
        inheritsFrom: "DEFAULT_KEYWORD"
      }
    }
  },
  icons: {
    "/icons/old.svg": "/icons/new.svg"
  }
};

/** A theme of one dark side with what a case adds. */
function dark(added: Readonly<Record<string, unknown>>) {
  return {
    name: "X",
    isDark: true,
    ...added
  };
}

/** A dark theme whose keyword attribute is the one given. */
function keyword(attribute: Readonly<Record<string, unknown>>) {
  return dark({
    editorScheme: {
      attributes: {
        DEFAULT_KEYWORD: attribute
      }
    }
  });
}

/** The theme files, as the entrypoint kind gets them. */
export const THEMES: readonly unknown[] = [
  BOTH_SIDES,
  {
    name: "Toy Dusk",
    isDark: true,
    parent: "Darcula",
    ui: {
      "Button.default.startBackground": "light-dark(#ffffff, #5b7fd6)"
    }
  },
  dark({
    ui: {
      "Button.nope": "#ffffff"
    }
  }),
  dark({
    ui: {
      "ProgressBar.progressColor": "#12"
    }
  }),
  keyword({ foreground: "#11223344" }),
  keyword({
    effects: {
      wave: "#ff0000",
      underline: "#ff0000"
    }
  }),
  keyword({ fontStyle: "heavy" }),
  keyword({
    effects: {}
  }),
  keyword({
    foreground: "#AbC",
    background: "light-dark(#000, #FFF)",
    errorStripe: "#123456",
    fontStyle: "bold italic",
    effects: {
      boxed: "#010203"
    }
  }),
  {
    name: "X",
    parent: "Nope"
  },
  {},
  {
    name: "Dusk",
    isDark: true,
    colors: {
      accent: ACCENT
    },
    background: {
      image: "images/hills.PNG"
    },
    emptyFrameBackground: {
      image: "a.jpeg",
      opacity: 100
    },
    iconColors: {
      "Actions.Red": "accent",
      "#db5860": "#d61a26"
    }
  },
  {
    name: "Dusk",
    background: {
      image: "hills.gif"
    }
  },
  dark({
    background: {
      image: "hills.png",
      opacity: 1.5
    }
  }),
  dark({
    background: {}
  }),
  dark({
    iconColors: {
      Red: ACCENT
    }
  }),
  dark({
    icons: {
      "/a.svg": "icons/a.png"
    }
  }),
  dark({ editorScheme: "schemes/day.txt" }),
  dark({ editorScheme: "schemes/day.ICLS" }),
  {
    name: "X",
    editorScheme: {
      dark: "schemes/night.xml"
    }
  },
  dark({
    editorScheme: {}
  }),
  dark({
    editorScheme: {
      colors: {
        NOPE: ACCENT
      }
    }
  }),
  dark({
    editorScheme: {
      attributes: {
        NOPE: {}
      }
    }
  }),
  dark({
    ui: {
      "*": {
        nope: ACCENT
      }
    }
  }),
  dark({
    ui: {
      "*": ACCENT
    }
  }),
  dark({
    ui: {
      "Button.arc": 1.25
    }
  }),
  dark({
    colors: {
      accent: 3
    }
  }),
  dark({
    bevel: {
      size: 0
    }
  }),
  dark({
    bevel: {
      size: 3,
      inputPadding: "1,2,3"
    }
  }),
  dark({
    id: "kept",
    author: 'A <b> & "c"',
    bevel: {
      size: 3,
      inputPadding: "1,2,3,4"
    }
  }),
  {
    name: "Dusk",
    id: "com.example.kept",
    parent: {
      light: "Islands Light",
      dark: "Islands Dark"
    },
    editorScheme: {
      light: "schemes/day.icls",
      dark: "schemes/night.xml"
    },
    ui: {
      "ToolWindow.background": "#101010"
    },
    icons: {
      "/actions/compile.svg": "icons/factory.svg"
    }
  },
  {
    name: "Dusk",
    isDark: true,
    background: {
      image: "images/hills.png"
    }
  },
  {
    name: "Cyberpunk",
    id: {
      light: "CyberpunkLight",
      dark: "CyberpunkDark"
    },
    bevel: {
      size: 7,
      width: 2,
      buttonPadding: "3,14,3,14"
    }
  },
  {
    name: "Dusk",
    colors: {
      accent: ACCENT,
      deep: {
        dark: "#101010"
      }
    },
    ui: {
      "Window.undecorated.border": {
        light: "1,1,1,1,ffffff",
        dark: "1,1,1,1,000000"
      }
    },
    editorScheme: {
      colors: {
        SELECTION_FOREGROUND: "none"
      }
    },
    undocumented: {
      ui: {
        "Popup.Border.color": "accent",
        "10": "#101010",
        "2": true
      },
      editorColors: {
        PROMOTION_PANE: "#202020"
      },
      editorAttributes: {
        DEFAULT_INSTANCE_METHOD: {
          foreground: "accent",
          effects: {
            underline: "accent"
          }
        }
      }
    }
  }
];

/** The stylesheets of `.theme.svelte` files. */
export const STYLES: readonly string[] = [
  `
    :root { --accent: light-dark(#3574f0, #548af7); background-image: url("a.png"); opacity: 20%; }
    * { selectionBackground: var(--accent); }
    Button.default, ProgressBar { startBackground: var(--accent); }
    Button { arc: 6; }
    ::editor { CARET_COLOR: var(--accent); }
    ::editor(DEFAULT_KEYWORD) { font-weight: bold; text-decoration: underline wavy #ff0000; }
  `,
  ".row { color: red; }",
  "@media print {}",
  "::editor(DEFAULT_KEYWORD) { margin: 0; }",
  `
    /* a comment { */
    :root { --a: #fff; --empty:; opacity: 0.255; background-image: url('data:image/png;base64,AA==') }
    ::empty-frame { background-image: url( b.svg ); opacity: x }
    Button /* between */ , Tree.row {
      font: "Mono; {bold}"; /* gone */ arc: -1.50; on: true; off: false; insets: 1,2,3,4;
      color: var( --a )
    }
    ::editor( console.NORMAL ) {
      color: var(--a); background: #000; font-style: italic; font-weight: bold; outline: 1px solid var(--a);
      --error-stripe: #111; --inherits: DEFAULT_KEYWORD
    }
    ::editor(A) { font-weight: normal; text-decoration: line-through solid #222 }
    ::editor(B) { text-decoration: dotted underline #333 }
    ::editor(C) { text-decoration: underline bold #444 }
  `,
  "::empty-frame { opacity: 5% }",
  "::editor(KEY) { text-decoration: overline #fff }",
  "::editor(KEY) { text-decoration: underline }",
  ":root { background-image: a.png }",
  ":root { color: red }",
  "Button { Inner { arc: 1 } }",
  ""
];
