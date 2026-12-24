// The text of a file, `import query from "./find.sql" with { type: "text" }`: TypeScript takes the path for a module it
// does not know, whatever the attribute says. `.txt` is one of Vite's own. For another kind of file, write the same
// lines in a `.d.ts` file of the project.

declare module "*.csv" {
  const text: string;
  export = text;
}

declare module "*.glsl" {
  const text: string;
  export = text;
}

declare module "*.gql" {
  const text: string;
  export = text;
}

declare module "*.graphql" {
  const text: string;
  export = text;
}

declare module "*.html" {
  const text: string;
  export = text;
}

declare module "*.ini" {
  const text: string;
  export = text;
}

declare module "*.md" {
  const text: string;
  export = text;
}

declare module "*.sql" {
  const text: string;
  export = text;
}

declare module "*.toml" {
  const text: string;
  export = text;
}

declare module "*.tsv" {
  const text: string;
  export = text;
}

declare module "*.wgsl" {
  const text: string;
  export = text;
}

declare module "*.xml" {
  const text: string;
  export = text;
}

declare module "*.yaml" {
  const text: string;
  export = text;
}

declare module "*.yml" {
  const text: string;
  export = text;
}
