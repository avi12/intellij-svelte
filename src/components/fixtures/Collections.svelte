<script lang="ts">
  import { Dialog, Label, List, SearchField, Table, Tree } from "#src/components/index.js";

  interface Person {
    name: string;
    age: number;
  }

  const people: Person[] = [
    {
      name: "Ada",
      age: 36
    },
    {
      name: "Alan",
      age: 41
    }
  ];
  let isOpen = $state(true);
  let query = $state("");
</script>

<List items={["one", "two"]}>
  {#snippet row({ item, index })}<Label>{index}:{item}</Label>{/snippet}
</List>
<Tree nodes={[{ id: "src", label: "src", isExpanded: true, children: [{ id: "src/a.ts" }] }, { id: "docs" }]}
>
  {#snippet node({ id })}<Label>{id}</Label>{/snippet}
</Tree>
<Table
  columns={[
    { id: "name", title: "Name", width: 120, text: person => person.name },
    { id: "age", title: "Age", text: person => String(person.age) }
  ]}
  rows={people}
/>
<Table columns={[{ id: "name", title: "Name" }]} rows={people}>
  {#snippet cell({ row })}<Label>{row.name}</Label>{/snippet}
</Table>
<SearchField history={["a"]} bind:value={query} />
<Dialog error={query ? null : "Type something"} title="Rename" bind:isOpen>
  <Label>{query.length}</Label>
</Dialog>
