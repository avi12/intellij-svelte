// The types of the globals `installWebApis` puts there that TypeScript's DOM library does not declare. The rest it
// already does, so declaring them again would clash.

import type { getBattery, BatteryManager as IdeBatteryManager } from "./device/battery.ts";
import type { deviceMemory as ideDeviceMemory } from "./device/memory.ts";
import type { FileSystemObserver as IdeFileSystemObserver } from "./files/observer.ts";
import type {
  showDirectoryPicker as ideShowDirectoryPicker,
  showOpenFilePicker as ideShowOpenFilePicker,
  showSaveFilePicker as ideShowSaveFilePicker
} from "./files/pickers.ts";
import type { MediaStreamTrackProcessor as IdeMediaStreamTrackProcessor } from "./media/record/processor.ts";
import type { queryLocalFonts as ideQueryLocalFonts } from "./page/fonts.ts";
import type { IdleDetector as IdeIdleDetector } from "./runtime/environment/idle-detector.ts";
import type { userAgentData as ideUserAgentData } from "./runtime/environment/user-agent-data.ts";
import type { getScreenDetails as ideGetScreenDetails } from "./screens/screen-details.ts";
import type { PasswordCredential as IdePasswordCredential } from "./storage/services/credentials.ts";

// A function (not a `var`) so a library that declares the same function adds an overload instead of clashing.
declare global {
  var BatteryManager: typeof IdeBatteryManager;
  var FileSystemObserver: typeof IdeFileSystemObserver;
  var IdleDetector: typeof IdeIdleDetector;
  var MediaStreamTrackProcessor: typeof IdeMediaStreamTrackProcessor;
  var PasswordCredential: typeof IdePasswordCredential;
  function getScreenDetails(...options: Parameters<typeof ideGetScreenDetails>): ReturnType<typeof ideGetScreenDetails>;
  function queryLocalFonts(...options: Parameters<typeof ideQueryLocalFonts>): ReturnType<typeof ideQueryLocalFonts>;
  function showDirectoryPicker(
    ...options: Parameters<typeof ideShowDirectoryPicker>
  ): ReturnType<typeof ideShowDirectoryPicker>;
  function showOpenFilePicker(
    ...options: Parameters<typeof ideShowOpenFilePicker>
  ): ReturnType<typeof ideShowOpenFilePicker>;
  function showSaveFilePicker(
    ...options: Parameters<typeof ideShowSaveFilePicker>
  ): ReturnType<typeof ideShowSaveFilePicker>;

  interface Navigator {
    readonly deviceMemory: typeof ideDeviceMemory;
    readonly userAgentData: typeof ideUserAgentData;
    getBattery: typeof getBattery;
  }
}
