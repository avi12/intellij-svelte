import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Editor banners: the host sends `banner` for a file a provider covers, and `bannerActionClicked` on a click. */
export const BannerMessageType = {
  BANNER: "banner",
  BANNER_ACTION_CLICKED: "bannerActionClicked"
} as const;

/**
 * The colour and icon of an editor banner, as `EditorNotificationPanel.Status` of the IntelliJ Platform.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/notifications.html
 */
export const BannerStatus = {
  /** Generic information. */
  INFO: "info",
  /** Something went right. */
  SUCCESS: "success",
  /** Something needs the user's attention. */
  WARNING: "warning",
  /** Something is broken. */
  ERROR: "error",
  /** An offer of a feature. */
  PROMO: "promo"
} as const;

/** One of `BannerStatus`'s values. */
export type BannerStatus = (typeof BannerStatus)[keyof typeof BannerStatus];

/** A link of a banner, as the wire carries it: its function stays in the app. */
export const bannerActionSchema = z.object({ title: z.string().min(1) });

/** A banner as the app answers with it: `bannerId` names this answer, and a click sends it back. */
export const bannerSchema = z.object({
  bannerId: z.string().min(1),
  message: z.string().min(1),
  status: z.enum(BannerStatus).default(BannerStatus.INFO),
  icon: iconSchema.optional(),
  actions: z.array(bannerActionSchema).default([]),
  /** Shows a close button; a closed banner stays closed until the IDE restarts or its message changes. */
  isDismissible: z.boolean().default(false)
});

/** The banner of a document, or none. */
const bannerAnswerSchema = z.array(bannerSchema).max(1);

const bannerClickSchema = z.object({
  bannerId: z.string().min(1),
  actionIndex: nonNegativeSchema
});

/** What each message of this area carries and what answering it returns. */
export interface BannerProtocolMap {
  [BannerMessageType.BANNER]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof bannerAnswerSchema>
  >;
  [BannerMessageType.BANNER_ACTION_CLICKED]: ProtocolWithReturn<z.infer<typeof bannerClickSchema>, void>;
}

export const BANNER_SCHEMAS = {
  [BannerMessageType.BANNER]: {
    data: documentRequestSchema,
    returns: bannerAnswerSchema
  },
  [BannerMessageType.BANNER_ACTION_CLICKED]: {
    data: bannerClickSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof BannerProtocolMap, MessageSchemas>;
