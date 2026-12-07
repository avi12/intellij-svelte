import { defineExtensionPoint, PointType } from "intellij-svelte/entrypoints";

// Another plugin implements `com.avi12.greetings.Greeter` and registers it in its plugin.xml:
//   <depends>com.avi12.greetings</depends>
//   <extensions defaultExtensionNs="com.avi12.greetings">
//     <greeter implementation="com.example.PirateGreeter"/>
//   </extensions>
export const point = defineExtensionPoint({
  name: "greeter",
  methods: {
    greet: {
      parameters: [
        {
          name: "name",
          type: PointType.STRING
        }
      ],
      returns: PointType.STRING
    }
  }
});
