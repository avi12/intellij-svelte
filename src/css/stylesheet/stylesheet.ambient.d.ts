// A `.css` file a module imports for its side effect (`import "./theme.css"`): it registers a stylesheet, as a
// component's `<style>` does. A project that sets `noUncheckedSideEffectImports` references this file once.
declare module "*.css" {}
