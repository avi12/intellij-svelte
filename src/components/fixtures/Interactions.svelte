<script lang="ts">
  import { List, Radio, Toolbar, Tree } from "#src/components/index.js";
  import { ItemType } from "#src/web-apis/commands/enums.js";

  let size = $state("small");
  let picked = $state<number[]>([]);
  let removed = $state("");
  let isWrapped = $state(false);
</script>

<Radio value="small" bind:group={size}>Small</Radio>
<Radio value="large" bind:group={size}>Large</Radio>
<List
  contextMenu={({ index }) => [{ title: "More", children: [{ title: `Remove ${index}`, onclick: () => (removed = `${index}`) }] }]}
  dragData={{ "text/plain": picked.join(",") }}
  draggable
  dropAccept={["Files"]}
  items={["one", "two", removed]}
  multiple
  ondrop={({ files }) => (removed = files.join())}
  bind:selectedIndices={picked}
/>
<Toolbar items={[{ title: "Wrap", type: ItemType.CHECKBOX, checked: isWrapped, onclick: ({ checked }) => (isWrapped = checked) }]}
/>
<Tree multiple nodes={[{ id: "a" }, { id: "b" }]} selectedIds={["a", "b"]} />
