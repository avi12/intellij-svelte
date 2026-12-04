import { z } from "zod";

import { DownloadHttpMethod, FilenameConflictAction } from "./enums.ts";
import type { DownloadState, InterruptReason } from "./enums.ts";

const milliseconds = z.int().nonnegative().optional();

/** What `download` accepts, checked so a plain JavaScript caller hears which key is wrong. */
export const downloadOptionsSchema = z.strictObject({
  url: z.url({
    protocol: /^https?$/u,
    error: "must be an http: or https: URL"
  }),
  filename: z.string().min(1).optional(),
  saveAs: z.boolean().optional(),
  conflictAction: z.enum(FilenameConflictAction).optional(),
  method: z.enum(DownloadHttpMethod).optional(),
  headers: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        value: z.string()
      })
    )
    .optional(),
  body: z.string().optional(),
  connectTimeout: milliseconds,
  readTimeout: milliseconds,
  redirectLimit: z.int().nonnegative().optional(),
  useProxy: z.boolean().optional(),
  forceHttps: z.boolean().optional()
});

/** `chrome.downloads.DownloadOptions`, with what the IDE's `HttpRequests` adds, under its names. */
export interface DownloadOptions {
  /** The http or https address to download. */
  readonly url: string;
  /** A path relative to the Downloads folder; without it the server or the URL names the file. */
  readonly filename?: string;
  /** Whether the IDE's save dialog picks the path. */
  readonly saveAs?: boolean;
  /** What happens when the file exists; `uniquify` unless given. */
  readonly conflictAction?: FilenameConflictAction;
  /** `GET` unless given. */
  readonly method?: DownloadHttpMethod;
  /** Headers of the request. */
  readonly headers?: readonly {
    readonly name: string;
    readonly value: string;
  }[];
  /** The body of a `POST`. */
  readonly body?: string;
  /** `HttpRequests`' connect timeout, in milliseconds. */
  readonly connectTimeout?: number;
  /** `HttpRequests`' read timeout, in milliseconds. */
  readonly readTimeout?: number;
  /** `HttpRequests`' limit of redirects followed. */
  readonly redirectLimit?: number;
  /** Whether the IDE's proxy settings apply; they do unless `false`. */
  readonly useProxy?: boolean;
  /** Whether an `http:` address is upgraded to `https:`. */
  readonly forceHttps?: boolean;
}

/** `chrome.downloads.DownloadItem`, without the browser's own members. */
export interface DownloadItem {
  /** The number of the download. */
  readonly id: number;
  /** The address asked for. */
  readonly url: string;
  /** The address after redirects. */
  readonly finalUrl: string;
  /** The absolute path of the file. */
  readonly filename: string;
  /** The type the server named, or empty. */
  readonly mime: string;
  /** When it started, ISO 8601. */
  readonly startTime: string;
  /** When it completed or was interrupted, ISO 8601. */
  readonly endTime?: string;
  /** Where it stands. */
  readonly state: DownloadState;
  /** Whether it was paused. */
  readonly paused: boolean;
  /** Whether the server can continue it where it stopped. */
  readonly canResume: boolean;
  /** Why it was interrupted. */
  readonly error?: InterruptReason;
  /** How many bytes arrived. */
  readonly bytesReceived: number;
  /** The size of the whole file, -1 while unknown. */
  readonly totalBytes: number;
  /** The size of the finished file, -1 until then. */
  readonly fileSize: number;
  /** Whether the file was still there at the last `search`. */
  readonly exists: boolean;
}

/** The members `onChanged` reports; like Chrome, bytes received are not among them. */
export const DELTA_KEYS = [
  "url",
  "finalUrl",
  "filename",
  "mime",
  "startTime",
  "endTime",
  "state",
  "paused",
  "canResume",
  "error",
  "totalBytes",
  "fileSize",
  "exists"
] as const satisfies readonly (keyof DownloadItem)[];

/** `chrome.downloads.DownloadDelta`: the id, and the old and new value of each member that changed. */
export type DownloadDelta = { readonly id: number } & {
  readonly [Key in (typeof DELTA_KEYS)[number]]?: {
    readonly previous?: DownloadItem[Key];
    readonly current?: DownloadItem[Key];
  };
};

/** The members a query matches exactly. */
export const EXACT_KEYS = [
  "id",
  "url",
  "finalUrl",
  "filename",
  "mime",
  "state",
  "paused",
  "error",
  "exists",
  "bytesReceived",
  "totalBytes",
  "fileSize",
  "startTime",
  "endTime"
] as const satisfies readonly (keyof DownloadItem)[];

/** `chrome.downloads.DownloadQuery`. */
export type DownloadQuery = {
  readonly [Key in (typeof EXACT_KEYS)[number]]?: DownloadItem[Key];
} & {
  /** Terms that the URL or filename must contain, ignoring case; a term starting with `-` must be absent. */
  readonly query?: readonly string[];
  readonly urlRegex?: string;
  readonly finalUrlRegex?: string;
  readonly filenameRegex?: string;
  readonly startedBefore?: string;
  readonly startedAfter?: string;
  readonly endedBefore?: string;
  readonly endedAfter?: string;
  readonly totalBytesGreater?: number;
  readonly totalBytesLess?: number;
  /** Members to sort by; a `-` prefix sorts descending. */
  readonly orderBy?: readonly `${"" | "-"}${keyof DownloadItem}`[];
  /** 1000 unless given; 0 means no limit. */
  readonly limit?: number;
};
