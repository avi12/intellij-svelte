/** A finished syntax feature, as a source that every path of the framework has to run the same. */
export interface SyntaxFeature {
  /** What the page calls it. */
  readonly title: string;
  /** The finished proposals it is, by their names on tc39's page. */
  readonly proposals?: readonly string[];
  /** The features of `web-features` it is, by their ids. */
  readonly webFeatures?: readonly string[];
  /** What only the top of a module may hold: imports, exports, classes. */
  readonly top?: string;
  /** What runs inside a function, which returns the value under test. */
  readonly body: string;
  /** What `body` answers, on every path. */
  readonly expected: unknown;
  /** Text of the module's own that goes before everything else. */
  readonly first?: string;
  /** Why a component's script cannot hold `top`, when it cannot: a component then runs `body` with `componentTop`. */
  readonly componentTop?: string;
  /** Why the type check refuses it although it runs, when it does. */
  readonly typeGap?: string;
  /** What to know about it, for the page. */
  readonly note?: string;
}
