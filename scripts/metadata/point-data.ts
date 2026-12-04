import { z } from "zod";

const attributeSchema = z.object({
  type: z.string(),
  enum: z.array(z.string()).optional(),
  minLength: z.number().optional()
});

/**
 * The generated extension point tables as plain data: each point's attributes, read off its schema, and its child tags.
 *
 * @returns What `tooling/crates/toolchain/data/extension-points.json` holds.
 * @example
 *   const data = await pointData();
 */
export async function pointData() {
  const tables = await import("#src/manifest/generated/extension-points.js");
  const points = Object.entries(tables.BEAN_POINT_SHAPE).map(([name, schema]) => {
    const { properties = {}, required = [] } = z.toJSONSchema(schema.unwrap().element, { io: "input" });
    return {
      name,
      attributes: Object.entries(properties).map(([attribute, value]) => {
        const { type, enum: values, minLength } = attributeSchema.parse(value);
        return {
          name: attribute,
          type,
          values,
          minLength,
          isRequired: required.includes(attribute)
        };
      }),
      tags: tables.BEAN_POINT_TAGS[name] ?? []
    };
  });
  return {
    modelBuild: tables.MODEL_BUILD,
    points
  };
}
