import { svelte } from "lint-config/eslint/svelte";

export default svelte({ ignores: [".build-lock/", ".output/", ".wxt/", "user-profiles/"] });
