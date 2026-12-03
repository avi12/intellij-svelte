<script lang="ts">
  import { Button, CheckBox, List, TextField } from "#src/components/index.js";
</script>

<Button icon="AllIcons.Vcs.History" label="Recent chats" />
<Button icon="AllIcons.General.Add" tooltip="New chat" />
<Button icon="AllIcons.Actions.Copy" />
<Button>Send</Button>
<CheckBox>Wrap</CheckBox>
<TextField placeholder="Search" />
<TextField />
<List items={["a"]} label="Files" />
