import { createCounter } from "./counter.svelte.ts";
import { format } from "./format.ts";
import Panel from "./Panel.svelte";

const counter = createCounter();
counter.increment();
console.log(format(counter.count));
console.log(`Panel is a ${typeof Panel}`);
