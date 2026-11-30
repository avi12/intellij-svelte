import { intellijDiagnostics } from "./src/vite/diagnostics.ts";

const diagnostics = intellijDiagnostics();

export default {
  preprocess: [diagnostics.preprocess],
  compilerOptions: {
    warningFilter: diagnostics.warningFilter
  }
};
