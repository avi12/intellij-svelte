/// <reference types="vite/client" />

const swaps = Number(import.meta.hot?.data["swaps"] ?? 0);

export function format(count: number) {
  return `count: ${count}`;
}

console.log(`format loaded, swaps: ${swaps}, ${format(0)}`);

import.meta.hot?.accept();
import.meta.hot?.dispose(data => {
  data["swaps"] = swaps + 1;
});
