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

declare global {
  var BatteryManager: typeof IdeBatteryManager;
  var FileSystemObserver: typeof IdeFileSystemObserver;
  var IdleDetector: typeof IdeIdleDetector;
  var MediaStreamTrackProcessor: typeof IdeMediaStreamTrackProcessor;
  var PasswordCredential: typeof IdePasswordCredential;
  var getScreenDetails: typeof ideGetScreenDetails;
  var queryLocalFonts: typeof ideQueryLocalFonts;
  var showDirectoryPicker: typeof ideShowDirectoryPicker;
  var showOpenFilePicker: typeof ideShowOpenFilePicker;
  var showSaveFilePicker: typeof ideShowSaveFilePicker;

  interface Navigator {
    readonly deviceMemory: typeof ideDeviceMemory;
    readonly userAgentData: typeof ideUserAgentData;
    getBattery: typeof getBattery;
  }
}
