# intellij-svelte API reference

The deep reference; the [README](README.md) has the quick start and the overview

- [Index of every export](#index)
- [For coding agents](#for-coding-agents)
- [Documents and decorations](#documents-and-decorations)
- [Web views](#web-views)
- [Inputs](#inputs)
- [Embeds](#embeds)
- [Actions](#actions)
- [Project gate](#project-gate)
- [Settings](#settings)
- [Styling](#styling)
- [Secrets](#secrets)
- [Progress and status bar](#progress-and-status-bar)
- [Workspace](#workspace)
- [Language features](#language-features)
- [Declarative contributions](#declarative-contributions)
- [Languages without code](#languages-without-code)
- [Testing](#testing)
- [Closed sets](#closed-sets-intellij-svelteenums)

<!-- api:index -->

## Index

Every export by name; find its entry with a search for `### \`name\``. The IDE's generated classes are not listed here: see [Reference `intellij-svelte/bridge/types`](#reference-intellij-sveltebridgetypes)

| Name                                   | Kind      | Import from                                                                             |
| -------------------------------------- | --------- | --------------------------------------------------------------------------------------- |
| `acceptedValues`                       | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `action`                               | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ActionClickInfo`                      | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ActionContext`                        | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ActionGroup`                          | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionGroup`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ActionGroupId`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionGroupOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionHandler`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionIcon`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `actionIdsFeature`                     | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `actionNamesFeature`                   | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `ActionOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionPlace`                          | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ActionPlace`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ActionShortcut`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionUpdate`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ActionUpdater`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `actionUpdatesFeature`                 | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `addEventListener`                     | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `addHighlighters`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `AddHighlighters`                      | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `AddonExports`                         | type      | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `AddonSwapListener`                    | type      | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `Alarm`                                | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `AlarmCreateInfo`                      | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `alarms`                               | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `alert`                                | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `allIndexKeys`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `applyEdits`                           | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ApplyEdits`                           | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `atReference`                          | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `AudioClip`                            | interface | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `AudioData`                            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `AudioOutput`                          | class     | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `AudioOutputOptions`                   | interface | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `AudioPlayer`                          | class     | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `AudioPlayerOptions`                   | interface | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `Banner`                               | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BannerAction`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `bannerFeature`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `BannerOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BannerStatus`                         | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BannerStatus`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `BatchBuilder`                         | interface | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `BatteryManager`                       | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `BeforeRunContext`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `beforeRunFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `BeforeRunOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BidiDirection`                        | enum      | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `bidiOf`                               | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `BlobEvent`                            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `bluetooth`                            | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothCharacteristicProperties`    | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothDevice`                      | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothLEScanFilter`                | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothRemoteGATTCharacteristic`    | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothRemoteGATTServer`            | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothRemoteGATTService`           | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothServiceUUID`                 | type      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BluetoothUUID`                        | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `BookmarkCreateArg`                    | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `BookmarkMnemonic`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `BookmarkMnemonic`                     | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `bookmarks`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `BookmarkSearchQuery`                  | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `BookmarkTreeNode`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `BookmarkUpdateArg`                    | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `bridge`                               | const     | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `BridgeValueError`                     | class     | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `BUILD_TASK_GROUP`                     | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildDependencyScope`                 | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildProblem`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildProblemSeverity`                 | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildProject`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildReload`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildStep`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildStepOptions`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildStepProgress`                    | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildStepStatus`                      | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `buildSystemFeature`                   | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `BuildSystemOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildTaskRun`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `BuildToolOptions`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `buildToolsFeature`                    | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `Button`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ButtonProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Cache`                                | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CacheQueryOptions`                    | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `caches`                               | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CallOptions`                          | interface | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `CallSpec`                             | type      | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `cancelAnimationFrame`                 | function  | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Canvas`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasDirection`                      | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasFillRule`                       | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasFontKerning`                    | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasFontStretch`                    | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasFontVariantCaps`                | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasFrame`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasGradient`                       | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasImageCanvas`                    | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasLineCap`                        | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasLineJoin`                       | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasPattern`                        | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasPatternRepetition`              | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasPointerEvent`                   | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasRenderingContext2D`             | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasTextAlign`                      | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasTextBaseline`                   | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasTextRendering`                  | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasView`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CanvasWheelEvent`                     | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Capability`                           | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Capability`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `CapabilityUnavailableError`           | class     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `CapabilityUnavailableError`           | class     | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `CapabilityWaitOptions`                | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Catalog`                              | type      | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `Catalogs`                             | type      | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `catalogSchema`                        | const     | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `changedFiles`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ChangedFilesOptions`                  | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `CheckBox`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CheckBoxProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CheckinCommit`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `checkinFeature`                       | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `CheckinOptions`                       | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `choice`                               | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `ChromeEvent`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `clearAppBadge`                        | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ClickableProps`                       | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `clickGutter`                          | function  | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `clipboard`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ClipboardItem`                        | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ClipboardMimeType`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ClipboardMimeType`                    | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ClosedEditor`                         | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `CodeActionsOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CodeLensEntry`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CodeLensOptions`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CodeStyleOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CodeVisionEntry`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `codeVisionFeature`                    | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `CodeVisionOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ColorChange`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ColorInformation`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `colorsFeature`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `ColorsOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ComboBox`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ComboBoxItem`                         | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ComboBoxProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Command`                              | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CommandOptions`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `commands`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CommitMessageRequest`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `completionFeature`                    | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `CompletionItem`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CompletionOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CompletionResult`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CompositeOperation`                   | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Config`                               | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `confirm`                              | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ConnectivityEventType`                | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ConnectivityEventType`                | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ConsoleLink`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `consoleLinksFeature`                  | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `ConsoleLinksOptions`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Constraint`                           | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ContainerProps`                       | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ContextMenuError`                     | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `contextMenus`                         | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ContextType`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ContextType`                          | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CornerRadius`                         | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CoveredFile`                          | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `CoveredLine`                          | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `CpuArchitecture`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `CpuArchitecture`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CreateDocumentParameters`             | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CreatedTest`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `createFakeIde`                        | function  | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `createImageBitmap`                    | function  | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `CreateProperties`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `createTerminal`                       | function  | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `CreateTerminalOptions`                | type      | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `CredentialRequestOptions`             | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `credentials`                          | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CredentialType`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `CredentialType`                       | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `CssCustomData`                        | interface | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `CssCustomProperty`                    | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `CssCustomProperty`                    | interface | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssCustomValues`                      | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `CssDataProperty`                      | interface | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `CssDataReference`                     | interface | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `CssDataType`                          | enum      | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `CssDataValue`                         | interface | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `cssProperties`                        | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `CssPropertiesOptions`                 | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `cssPseudoClasses`                     | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `cssPseudoElements`                    | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `cssRegistrySchema`                    | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `cssTags`                              | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `cssValueFunctionRows`                 | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssValueHover`                        | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssValueInlays`                       | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssValuePreviews`                     | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssVarCompletion`                     | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssVarDiagnostics`                    | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssVarFit`                            | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssVarReferences`                     | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cssVarValueInlays`                    | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `currentApplication`                   | function  | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `currentProject`                       | function  | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `CursorFile`                           | interface | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cursorHover`                          | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cursorInlays`                         | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cursorUrlCompletion`                  | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `CustomCursor`                         | interface | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `customEditorsFeature`                 | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `customPropertyPicture`                | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `cut`                                  | const     | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `DebugAdapter`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebugConfiguration`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Debugger`                             | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebuggerBreakpointState`              | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebuggerFactory`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebuggerFrame`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebuggerHost`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebuggerValue`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebugOutputCategory`                  | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DebugRequest`                         | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `declarationProblem`                   | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `declarationProblemSchema`             | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `declarationWarning`                   | function  | [intellij-svelte/css](#reference-intellij-sveltecss)                                    |
| `defineAction`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineBackground`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineBanner`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineBeforeRunTask`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineBuildSystem`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineBuildTool`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCheckinHandler`                 | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCodeActions`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCodeLens`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCodeStyle`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCodeVision`                     | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineColors`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCommand`                        | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCompletion`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineConfig`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineConsoleLinks`                   | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCssProperties`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineCursors`                        | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `defineDebugger`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineDiagnostics`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineEditor`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineEditorActions`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineEditorPreviews`                 | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineEditorTabs`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineErrorReporter`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineExtension`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineExtension`                      | function  | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `defineExtensionPoint`                 | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFacet`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFileDecorations`                | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFileIcons`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFileTemplate`                   | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFolding`                        | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineFormatter`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineGrammar`                        | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `defineGutterText`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineHierarchy`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineHighlighting`                   | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineHover`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineI18n`                           | function  | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `defineIconProvider`                   | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineIdeTests`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineIndex`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineInjection`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineInlayHints`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineInlays`                         | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineInlineCompletion`               | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineIntentions`                     | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineJsonSchema`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineLanguageModelTool`              | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineLogColumn`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineMarkers`                        | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineMessaging`                      | function  | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `definePanel`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `definePostfixTemplates`               | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineProjectBadges`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineProjectTemplate`                | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineRefactorings`                   | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineReferences`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineRename`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineRunAnything`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineRunConfiguration`               | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSdk`                            | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSearch`                         | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineServices`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSettings`                       | function  | [intellij-svelte/settings](#reference-intellij-sveltesettings)                          |
| `defineSettingsPage`                   | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSignatureHelp`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSourceControl`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSpelling`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineStatusBarItem`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineStatusBarWidget`                | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineStructure`                      | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSurround`                       | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSurroundTemplates`              | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineSymbolDocs`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `defineSymbols`                        | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTemplateFunctions`              | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTerminalLinks`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTests`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTheme`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineToolbarItem`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineToolbarWidget`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineToolWindow`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTreeDecorator`                  | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineTypingRules`                    | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineUriHandler`                     | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineValuePictures`                  | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineVcs`                            | const     | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `defineXmlSchema`                      | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `DetectedLanguage`                     | interface | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `detectLanguage`                       | function  | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `DeviceErrorName`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `DeviceErrorName`                      | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `deviceMemory`                         | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DiagnosedDocument`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Diagnostic`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DiagnosticFix`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DiagnosticSeverity`                   | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DiagnosticSeverity`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `diagnosticsFeature`                   | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `DiagnosticsOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DiagnosticTag`                        | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DiagnosticTag`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `Dialog`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `DialogProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `DiffRequest`                          | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `DisplayCaptureSurfaceType`            | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `DisplayCaptureSurfaceType`            | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DisplayMediaStreamOptions`            | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DocLink`                              | interface | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `DocSubject`                           | interface | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `document`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DocumentChange`                       | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `documentPictureInPicture`             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DocumentPictureInPictureEvent`        | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DocumentPictureInPictureOptions`      | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DocumentPosition`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DocumentPosition`                     | type      | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `DocumentSymbol`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `DocumentText`                         | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `DocumentVisibilityState`              | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `DocumentVisibilityState`              | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadDelta`                        | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadHttpMethod`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `DownloadHttpMethod`                   | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadItem`                         | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadOptions`                      | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadQuery`                        | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `downloads`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DownloadState`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `DownloadState`                        | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `DragEndEvent`                         | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `DropEvent`                            | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `DropPosition`                         | enum      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `DropPosition`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `EditorActionAnswer`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorActionEvent`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `editorActionsFeature`                 | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `EditorActionsOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorDocument`                       | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorPlacement`                      | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorPlacement`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `EditorPreview`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorPreviewsController`             | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorPreviewsFind`                   | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorPreviewsOptions`                | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorProps`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EditorSelection`                      | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `EditorState`                          | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `EditorTabsOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EmbedOptions`                         | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `enableCameras`                        | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `EnumValue`                            | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `ErrorReport`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `errorReporterFeature`                 | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `ErrorReporterOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `EventSource`                          | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `EventSourceInit`                      | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ExtensionBinding`                     | interface | [intellij-svelte/extensions (internal)](#internal-intellij-svelteextensions)            |
| `ExtensionDefinition`                  | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ExtensionDefinition`                  | interface | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `ExtensionImplementation`              | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `ExtensionInfo`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ExtensionInstallType`                 | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ExtensionInstallType`                 | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ExtensionOptions`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ExtensionOptions`                     | interface | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `ExtensionOs`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ExtensionPointArea`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ExtensionPointOptions`                | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `extensionsFeature`                    | function  | [intellij-svelte/extensions (internal)](#internal-intellij-svelteextensions)            |
| `ExtractionContext`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FacetOptions`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FakeIdeOptions`                       | type      | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `fetch`                                | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FILE_LIMIT`                           | const     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `FileDecorationsOptions`               | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FileIconsOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FileKind`                             | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `FilenameConflictAction`               | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FilenameConflictAction`               | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FilePickerAcceptType`                 | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileReader`                           | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemChangeRecord`               | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemChangeType`                 | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FileSystemChangeType`                 | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemDirectoryHandle`            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemFileHandle`                 | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemHandle`                     | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemHandleKind`                 | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FileSystemHandleKind`                 | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemObserver`                   | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemWritableFileStream`         | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FileSystemWriteChunk`                 | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `fileTemplatesFeature`                 | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `findFileByPath`                       | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FindFilesOptions`                     | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `findPadeSession`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `findProjectFiles`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `findUnnamedWidgets`                   | function  | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `Fix`                                  | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FixContext`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FixEdit`                              | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FixScope`                             | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FixScope`                             | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FlowControlType`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FlowControlType`                      | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `flushSchema`                          | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `foldingFeature`                       | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `FoldingOptions`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FoldingRange`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FontData`                             | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FontQueryOptions`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `FontStyle`                            | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FontStyle`                            | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `FormatContext`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `formatMessage`                        | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `FormatRangeContext`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `formatterFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `FormatterOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `FrameworkSupport`                     | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Gamepad`                              | type      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `GamepadEvent`                         | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `gamepadEvents`                        | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `GamepadMappingType`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `GamepadMappingType`                   | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `geolocation`                          | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `GeolocationPosition`                  | type      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `GeolocationPositionError`             | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `getBattery`                           | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `GetDataType`                          | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `getGamepads`                          | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `GetReturnType`                        | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `getScreenDetails`                     | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `getUILanguage`                        | function  | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `GoTo`                                 | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GoTo`                                 | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `gpu`                                  | const     | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUBufferUsage`                       | enum      | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUColorWrite`                        | enum      | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUInternalError`                     | class     | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUMapMode`                           | enum      | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUOutOfMemoryError`                  | class     | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUShaderStage`                       | enum      | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUTextureUsage`                      | enum      | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUUncapturedErrorEvent`              | class     | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `GPUValidationError`                   | class     | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `Grammar`                              | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `GrammarFormat`                        | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `GroupAnchor`                          | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GroupAnchor`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `GutterAlignment`                      | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterAlignment`                      | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `GutterAlignment`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `GutterClick`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterClick`                          | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `GutterFile`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterIcon`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterIcon`                           | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `GutterMenuEntry`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterMenuEntry`                      | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `GutterRun`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `gutterTextFeature`                    | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `GutterTextLine`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `GutterTextOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Handle`                               | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Handle`                               | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `hasCapability`                        | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HexColor`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `hid`                                  | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `HIDConnectionEvent`                   | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `HIDDevice`                            | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `HIDDeviceFilter`                      | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `hideCoverage`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HIDInputReportEvent`                  | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `hierarchyFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `HierarchyItem`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `HierarchyOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Highlight`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `HighlighterLayer`                     | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HighlighterLayer`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `HighlightersOptions`                  | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HighlightersStyle`                    | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HighlighterStyle`                     | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `highlightingFeature`                  | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `HighlightingOptions`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `HighlightRange`                       | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `HighlightStyle`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `HINT_HEIGHT`                          | const     | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `history`                              | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `HistoryItem`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Hover`                                | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `hoverFeature`                         | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `HoverOptions`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `HtmlPane`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `HtmlPaneProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `i18n`                                 | const     | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `I18nOptions`                          | interface | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `Icon`                                 | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ICON_NAMES`                           | const     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `IconedProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `IconFile`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IconName`                             | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `IconProps`                            | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `iconProviderFeature`                  | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `IconProviderOptions`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IDBCursor`                            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBCursorDirection`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `IDBCursorDirection`                   | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBDatabase`                          | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBIndex`                             | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBIndexParameters`                   | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBKeyRange`                          | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBObjectStore`                       | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBObjectStoreParameters`             | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBOpenDBRequest`                     | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBRequest`                           | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBTransaction`                       | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBTransactionMode`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `IDBTransactionMode`                   | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBValidKey`                          | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IDBVersionChangeEvent`                | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IdeGutterIcon`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IdeHighlight`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IdeNotConnectedError`                 | class     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `identity`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IdeObject`                            | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `IdeTestContext`                       | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IdeTestFile`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `IdeTests`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ideTestsFeature`                      | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `IdleDetector`                         | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IdleOptions`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ImageBitmap`                          | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ImageBox`                             | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ImageCapture`                         | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ImageData`                            | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ImageData`                            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `imageSizeAttributes`                  | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `ImageSmoothingQuality`                | const     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Implementation`                       | type      | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `indexedDB`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `IndexOccurrence`                      | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `IndexOptions`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InjectionOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Inlay`                                | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InlayHintsOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InlayPlacement`                       | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InlayPlacement`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `inlaysFeature`                        | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `InlaysOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `inlineCompletionFeature`              | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `InlineCompletionOptions`              | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InlineSuggestion`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `insertAfterNode`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `insertBeforeNode`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `InstalledDetails`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `installWebApis`                       | function  | [intellij-svelte/web-apis (internal)](#internal-intellij-svelteweb-apis)                |
| `installWebGpuGlobals`                 | function  | [intellij-svelte/web-apis/gpu](#reference-intellij-svelteweb-apisgpu)                   |
| `intellijDiagnostics`                  | function  | [intellij-svelte/preprocess](#reference-intellij-sveltepreprocess)                      |
| `intellijSvelte`                       | function  | [intellij-svelte/vite](#reference-intellij-sveltevite)                                  |
| `Intention`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `intentionsFeature`                    | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `IntentionsOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `InteractionProps`                     | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `InterruptReason`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `InterruptReason`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `isJavaObject`                         | function  | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `isProjectActive`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `isProjectTrusted`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ItemTarget`                           | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ItemType`                             | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ItemType`                             | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `javaClass`                            | function  | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `javaClassName`                        | function  | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `JavaObject`                           | interface | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `JsonObjectSchema`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `JsonSchemaObject`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `JsonSchemaOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Keymap`                               | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Keymap`                               | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `Label`                                | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `LabelProps`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `labelSvg`                             | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `labelWidth`                           | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `LanguageDocument`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `LanguageDocument`                     | type      | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `LanguageImage`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `LanguageModelToolOptions`             | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `languageModelToolsFeature`            | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `LevelOfControl`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `LevelOfControl`                       | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `license`                              | const     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `License`                              | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `LicenseState`                         | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `LicenseState`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `LightDark`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `LineMarker`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `LineStatus`                           | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `LineStatus`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `Link`                                 | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `LinkTarget`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `List`                                 | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ListProps`                            | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ListRowInfo`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `LiveMode`                             | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `loadCursorFile`                       | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `loadStorage`                          | function  | [intellij-svelte/web-apis/storage (internal)](#internal-intellij-svelteweb-apisstorage) |
| `localeChain`                          | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `localStorage`                         | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `logColumnFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `LogColumnOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `LogCommit`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `management`                           | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Manifest`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `markersFeature`                       | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `MarkersOptions`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `matchMedia`                           | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `matchRanges`                          | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `Matrix`                               | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `MatrixInit`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `MaybePromise`                         | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `mdnLabel`                             | function  | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `mdnValueUrl`                          | function  | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `mediaAnswerSchema`                    | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `MediaDeviceInfo`                      | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaDeviceKind`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MediaDeviceKind`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `mediaDevices`                         | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaQueryList`                       | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaQueryListEvent`                  | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaRecorder`                        | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaRecorderOptions`                 | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStream`                          | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStreamConstraints`               | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStreamTrack`                     | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStreamTrackKind`                 | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MediaStreamTrackKind`                 | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStreamTrackProcessor`            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaStreamTrackState`                | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MediaStreamTrackState`                | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaTrackConstraints`                | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MediaTrackSettings`                   | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MenuEntry`                            | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `MenuItemId`                           | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MergeRequest`                         | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Message`                              | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessageHandler`                       | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessageIcon`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MessageListener`                      | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `MessageSender`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Messaging`                            | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessagingClosedError`                 | class     | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessagingError`                       | class     | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessagingOptions`                     | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MessagingSetup`                       | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `MIDIAccess`                           | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIConnectionEvent`                  | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIInput`                            | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIMessageEvent`                     | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIOutput`                           | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIPortConnectionState`              | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MIDIPortConnectionState`              | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIPortDeviceState`                  | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MIDIPortDeviceState`                  | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MIDIPortType`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `MIDIPortType`                         | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `MostVisitedURL`                       | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `mountEmbed`                           | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `MoveContext`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `NAMED_TAGS`                           | const     | [intellij-svelte/testing (internal)](#internal-intellij-sveltetesting)                  |
| `nameToWords`                          | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `nameWords`                            | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `NodeText`                             | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `normalizeLocale`                      | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `noticeRestartInputs`                  | function  | [intellij-svelte/pages](#reference-intellij-sveltepages)                                |
| `Notification`                         | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `NotificationAction`                   | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `NotificationClickEvent`               | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `NotificationGroupDisplayType`         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `NotificationOptions`                  | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `NotificationType`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `NotificationType`                     | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `NumberField`                          | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `NumberFieldProps`                     | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `offerFrameworkSupport`                | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `offscreen`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `OffscreenReason`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `offsetAt`                             | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `omnibox`                              | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `onAddonSwap`                          | function  | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `onCapabilityChanged`                  | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `OnClickData`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `onDocumentChanged`                    | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `onEditorClosed`                       | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `OnInstalledReason`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `OnInstalledReason`                    | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `OnShownData`                          | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `onUILanguageChanged`                  | function  | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `open`                                 | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `openFile`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `OpenFile`                             | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `OpenFilePickerOptions`                | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `operators`                            | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `optional`                             | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `OutCollection`                        | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `PadeSendResult`                       | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PadeSendStatus`                       | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PadeSession`                          | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PadeSessionOptions`                   | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PagesOptions`                         | interface | [intellij-svelte/pages](#reference-intellij-sveltepages)                                |
| `Panel`                                | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `PanelLocation`                        | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PanelLocation`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `PanelOptions`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PanelProps`                           | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ParityType`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ParityType`                           | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `parseCatalog`                         | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `parseLcov`                            | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `parseXml`                             | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PasswordCredential`                   | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PasswordCredentialData`               | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PasteEvent`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Path2D`                               | class     | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `PcmFormat`                            | interface | [intellij-svelte/audio](#reference-intellij-svelteaudio)                                |
| `Pending`                              | interface | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `PickerOptions`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PickItem`                             | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PickOptions`                          | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `pickValue`                            | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `pickValues`                           | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `PICTURE_FONT`                         | const     | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PICTURE_FONT_FAMILY`                  | const     | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PictureInPictureEventType`            | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PictureInPictureWindow`               | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PluginChange`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `PluginChange`                         | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PluginDefinition`                     | interface | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `PluginFeature`                        | type      | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `PluginFeatureContext`                 | interface | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `PointImplementation`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PointMethod`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PointName`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PointName`                            | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `PointParameter`                       | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PointType`                            | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PointType`                            | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `PolySymbolReferenceProblemKind`       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `Popup`                                | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `PopupPlacement`                       | enum      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `PopupProps`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `positionAt`                           | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PositionOptions`                      | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `PostfixContext`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `postfixFeature`                       | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PostfixOptions`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PostfixResult`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Precedence`                           | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `PredefinedMessage`                    | enum      | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `PreviewPlacement`                     | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PreviewsChangeEvent`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `previewsFeature`                      | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `PreviewStyle`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `PrintColorType`                       | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PrintDuplexType`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Printer`                              | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PrinterSource`                        | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `printing`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PrintJobStatus`                       | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PrintOrientationType`                 | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `PrintTicket`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ProducedConfiguration`                | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ProducerFile`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Progress`                             | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ProgressBar`                          | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ProgressBarProps`                     | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ProgressLocation`                     | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ProgressLocation`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ProgressOptions`                      | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ProjectBadgesOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ProjectInfo`                          | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `projectStorage`                       | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `projectTemplatesFeature`              | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `prompt`                               | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `propertyDataTypes`                    | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `propTypeNames`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `ProtocolVersionError`                 | class     | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `ProtocolWithReturn`                   | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `provideInDevelopment`                 | function  | [intellij-svelte/dev (internal)](#internal-intellij-sveltedev)                          |
| `ProviderKind`                         | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ProviderKind`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `providersInDevelopment`               | function  | [intellij-svelte/dev (internal)](#internal-intellij-sveltedev)                          |
| `proxy`                                | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ProxyConfig`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ProxyMode`                            | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ProxyMode`                            | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ProxyScheme`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ProxyScheme`                          | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `queryIndex`                           | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `queryLocalFonts`                      | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `querySelector`                        | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `querySelectorAll`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Radio`                                | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `RadioProps`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `readDocument`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readEditor`                           | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readIcon`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readImage`                            | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readProjectInfo`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readSelection`                        | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readSyntaxTree`                       | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readThemeColors`                      | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `readUastTree`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `RecorderMimeType`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `RecorderMimeType`                     | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `RecordingState`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `RecordingState`                       | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `refactoringFeature`                   | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `RefactoringOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Reference`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ReferenceRole`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `References`                           | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `referencesFeature`                    | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `ReferencesOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `refreshProviders`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Register`                             | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Register`                             | interface | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `RelatedLocation`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ReleaseChannel`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `removeEventListener`                  | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `RemoveListener`                       | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `RenameContext`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RenameEdit`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `renameFeature`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `RenameOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RenamePreparation`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RenameTarget`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `repeat`                               | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `repeat1`                              | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `replaceActionInDevelopment`           | function  | [intellij-svelte/dev (internal)](#internal-intellij-sveltedev)                          |
| `replaceIdeTestsInDevelopment`         | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `replaceNode`                          | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `replaceRunConfigurationInDevelopment` | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `replaceSelection`                     | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `requestAnimationFrame`                | function  | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `RequestDeviceOptions`                 | type      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `RequestFrame`                         | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `requestFrameSchema`                   | const     | [intellij-svelte/messaging (internal)](#internal-intellij-sveltemessaging)              |
| `requestMIDIAccess`                    | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `RerunContext`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `resolveDocLink`                       | function  | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `resolveDocLinks`                      | function  | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `resolveReferences`                    | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ResponseFrame`                        | type      | [intellij-svelte/messaging (internal)](#internal-intellij-sveltemessaging)              |
| `responseFrameSchema`                  | const     | [intellij-svelte/messaging (internal)](#internal-intellij-sveltemessaging)              |
| `RestartInput`                         | interface | [intellij-svelte/pages](#reference-intellij-sveltepages)                                |
| `Reveal`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `RevealProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `RuleExpression`                       | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `RuleInput`                            | type      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `runAnythingFeature`                   | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `RunAnythingOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunAnythingSuggestion`                | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunCommand`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunConfigurationDefinition`           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `runConfigurationsFeature`             | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `RunContext`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunDebugger`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunEditorProps`                       | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `runForPluginLifetime`                 | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `RunGutter`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `RunOptions`                           | interface | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `runPlugin`                            | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `runPluginInDevelopment`               | function  | [intellij-svelte/dev (internal)](#internal-intellij-sveltedev)                          |
| `RunProducer`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `runProvider`                          | function  | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `RunTests`                             | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `runtime`                              | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `runtimeAddon`                         | function  | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `SaveFilePickerOptions`                | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ScrollPane`                           | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ScrollPaneProps`                      | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ScrollTarget`                         | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `scrollTo`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SdkOptions`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `search`                               | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `searchFeature`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SearchField`                          | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SearchFieldProps`                     | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SearchOptions`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SearchResult`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SearchView`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `SearchView`                           | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `selectionReference`                   | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SelectionReferenceFormat`             | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SendArguments`                        | type      | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `sendKeys`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SendOptions`                          | interface | [intellij-svelte/messaging](#reference-intellij-sveltemessaging)                        |
| `SendTextOptions`                      | interface | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `SentMessage`                          | interface | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `Separator`                            | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `seq`                                  | function  | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `serial`                               | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `SerialOptions`                        | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `SerialOutputSignals`                  | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `SerialPort`                           | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `SerialPortFilter`                     | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `servePages`                           | function  | [intellij-svelte/pages](#reference-intellij-sveltepages)                                |
| `ServiceItem`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `servicesFeature`                      | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `ServicesOptions`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Session`                              | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `sessions`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `sessionStorage`                       | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `setAppBadge`                          | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `setStatusBarMessage`                  | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SettingsDefaultsError`                | class     | [intellij-svelte/settings](#reference-intellij-sveltesettings)                          |
| `SettingsPageOptions`                  | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `settingsPagesFeature`                 | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `SettingsParent`                       | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SettingsParent`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `setUILanguage`                        | function  | [intellij-svelte/i18n (internal)](#internal-intellij-sveltei18n)                        |
| `showCoverage`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `showDiff`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `showDirectoryPicker`                  | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `showHint`                             | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `showMerge`                            | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `showOpenFilePicker`                   | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `showSaveFilePicker`                   | function  | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `sidePanel`                            | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SidePanelTarget`                      | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SignatureContext`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SignatureHelp`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `signatureHelpFeature`                 | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SignatureHelpOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `sizedImages`                          | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SKIPPED_FOLDERS`                      | const     | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Slider`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SliderProps`                          | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SourceControlOptions`                 | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `speechSynthesis`                      | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SpeechSynthesisErrorCode`             | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `SpeechSynthesisErrorCode`             | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SpeechSynthesisErrorEvent`            | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SpeechSynthesisEvent`                 | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SpeechSynthesisUtterance`             | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SpeechSynthesisVoice`                 | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `spellingFeature`                      | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SpellingOptions`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SpellingRanges`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Spinner`                              | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SpinnerProps`                         | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Splitter`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SplitterProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `StatusBarAlignment`                   | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StatusBarAlignment`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StatusBarAnchor`                      | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StatusBarAnchor`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StatusBarItemOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StatusBarPosition`                    | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StatusBarPosition`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StatusBarPriority`                    | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StatusBarPriority`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StatusBarWidget`                      | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `StatusBarWidgetOptions`               | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `statusBarWidgetsFeature`              | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `StatusBarWidgetUpdate`                | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `storage`                              | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Storage`                              | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageArea`                          | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageAreaName`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StorageAreaName`                      | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageChange`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageChanges`                       | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageItemChange`                    | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageKeys`                          | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageListener`                      | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `storageManager`                       | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `StorageScope`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `StorageScope`                         | enum      | [intellij-svelte/settings](#reference-intellij-sveltesettings)                          |
| `StorageScope`                         | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `structureFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `StructureOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `StyleEngine`                          | interface | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `stylesheetCheckSchema`                | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `stylesheetImportsSchema`              | const     | [intellij-svelte/native-addon (internal)](#internal-intellij-sveltenative-addon)        |
| `SubmitJobRequest`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SubmittedErrorReport`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Substitutions`                        | type      | [intellij-svelte/i18n](#reference-intellij-sveltei18n)                                  |
| `SuggestResult`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `SurroundComponent`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SurroundComponentsInput`              | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SurroundContext`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `surroundFeature`                      | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SurroundOptions`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SvgImage`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SvgImageProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `swatchSvg`                            | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `Switch`                               | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `SwitchProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `symbolAt`                             | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolContext`                        | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolDoc`                            | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `symbolDocHtml`                        | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolDocResolver`                    | type      | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolDocsOptions`                    | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolKind`                           | enum      | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolLink`                           | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolQuery`                          | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `symbolsFeature`                       | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `SymbolsOptions`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `SymbolValueDoc`                       | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `syncStorage`                          | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `syntaxDataTypes`                      | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `SyntaxNode`                           | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SyntaxVisitor`                        | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `SyntaxVisitors`                       | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `Tab`                                  | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Tab`                                  | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `TabChangeInfo`                        | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `TabCreateProperties`                  | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Table`                                | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TableCellInfo`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TableColumn`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TableProps`                           | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TabProps`                             | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TabQueryInfo`                         | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `tabs`                                 | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Tabs`                                 | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TabsProps`                            | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TabUpdateProperties`                  | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `TaggedMap`                            | type      | [intellij-svelte/extensions](#reference-intellij-svelteextensions)                      |
| `tapReporter`                          | function  | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TargetUIType`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `TemplateContext`                      | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TemplateFiles`                        | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TemplateFunctionContext`              | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `templateFunctionsFeature`             | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `TemplateFunctionsOptions`             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TemplateOptions`                      | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TemplateProps`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Terminal`                             | interface | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `TerminalExit`                         | interface | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `TerminalLink`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TerminalLinksOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `terminals`                            | const     | [intellij-svelte/terminal](#reference-intellij-svelteterminal)                          |
| `TestDocument`                         | interface | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `testFilesFeature`                     | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `TestFilesOptions`                     | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TestReporter`                         | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TestResult`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TestStatus`                           | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TextArea`                             | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TextAreaProps`                        | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TextEdit`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TextEdit`                             | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `TextField`                            | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TextFieldProps`                       | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TextProps`                            | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TextRange`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThemeColorKey`                        | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ThemeColorKey`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ThemeColors`                          | type      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `ThemeEditorScheme`                    | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThemeEffect`                          | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThemeOptions`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThemeParent`                          | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThemeParent`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ThemeTextAttributes`                  | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ThreadDirective`                      | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ThreadDirective`                      | enum      | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `TokenColor`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `TokenColor`                           | enum      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `TokenDefinition`                      | interface | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `Toolbar`                              | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ToolbarItemOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ToolbarPlacement`                     | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ToolbarProps`                         | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ToolbarWidgetOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `toolbarWidgetsFeature`                | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `ToolInput`                            | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ToolInputSchema`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ToolResult`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Tooltip`                              | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TooltipProps`                         | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `ToolWindowAnchor`                     | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ToolWindowAnchor`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ToolWindowExtractorMode`              | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `ToolWindowOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `Topic`                                | interface | [intellij-svelte/bridge](#reference-intellij-sveltebridge)                              |
| `topSites`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `Tree`                                 | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TreeDecoration`                       | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TreeDecoratorOptions`                 | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `treeFeature`                          | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `TreeItem`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TreeNode`                             | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `TreeNode`                             | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TreeProps`                            | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `TypedEvent`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `typingFeature`                        | function  | [intellij-svelte/language (internal)](#internal-intellij-sveltelanguage)                |
| `TypingRulesOptions`                   | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `UnknownCommandError`                  | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `UnnamedWidget`                        | interface | [intellij-svelte/testing](#reference-intellij-sveltetesting)                            |
| `UpdateProperties`                     | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `uriHandlerFeature`                    | function  | [intellij-svelte (internal)](#internal-intellij-svelte)                                 |
| `UriHandlerOptions`                    | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `usb`                                  | const     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBConnectionEvent`                   | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBControlTransferParameters`         | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBDevice`                            | class     | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBDeviceFilter`                      | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBDirection`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `USBDirection`                         | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBRecipient`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `USBRecipient`                         | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBRequestType`                       | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `USBRequestType`                       | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `USBTransferStatus`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `USBTransferStatus`                    | enum      | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `useApplyButton`                       | function  | [intellij-svelte/settings](#reference-intellij-sveltesettings)                          |
| `userAgentData`                        | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `UserAgentPlatform`                    | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `UserAgentPlatform`                    | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `UserIdleState`                        | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `UserIdleState`                        | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `ValueDecoration`                      | type      | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `ValuePage`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `valuePicture`                         | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `ValuePicture`                         | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ValuePicturesOptions`                 | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `ValuePlace`                           | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VarFit`                               | enum      | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `varValueHint`                         | function  | [intellij-svelte/css/previews](#reference-intellij-sveltecsspreviews)                   |
| `VcsAnnotatedLine`                     | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsChange`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsCommit`                            | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsCommitChange`                      | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsCommitFile`                        | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `vcsFeature`                           | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `VcsOptions`                           | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsRef`                               | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsRefKind`                           | enum      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsRefKind`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `VcsRevision`                          | interface | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `VcsStatus`                            | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `videoDocumentation`                   | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `VideoFrame`                           | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `videoImage`                           | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `videoPreview`                         | function  | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `VideoPreview`                         | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `VideoPreviewOptions`                  | interface | [intellij-svelte/web-apis/devices](#reference-intellij-svelteweb-apisdevices)           |
| `VideoTrackConstraints`                | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `wakeLock`                             | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WakeLockSentinel`                     | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WakeLockType`                         | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `WakeLockType`                         | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WalkAction`                           | enum      | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `WalkContext`                          | interface | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `walkSyntaxTree`                       | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `WebView`                              | component | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `WebViewPermission`                    | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `WebViewProps`                         | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `WebViewUnavailableEvent`              | type      | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `WellKnownDirectory`                   | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `WellKnownDirectory`                   | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `whenProjectTrusted`                   | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `WidgetProps`                          | interface | [intellij-svelte/components](#reference-intellij-sveltecomponents)                      |
| `Window`                               | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WindowCreateData`                     | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WindowQueryOptions`                   | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `windows`                              | const     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WindowState`                          | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `WindowState`                          | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WindowType`                           | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `WindowType`                           | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WindowUpdateInfo`                     | type      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `withDocReferences`                    | function  | [intellij-svelte/doc-links](#reference-intellij-sveltedoc-links)                        |
| `withProgress`                         | function  | [intellij-svelte/ide](#reference-intellij-svelteide)                                    |
| `wordAt`                               | function  | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `Worker`                               | class     | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WorkerOptions`                        | interface | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `WorkspaceSymbol`                      | type      | [intellij-svelte/entrypoints](#reference-intellij-svelteentrypoints)                    |
| `WrapStyle`                            | enum      | [intellij-svelte/grammar](#reference-intellij-sveltegrammar)                            |
| `WriteCommandType`                     | enum      | [intellij-svelte/enums](#reference-intellij-svelteenums)                                |
| `WriteCommandType`                     | enum      | [intellij-svelte/web-apis](#reference-intellij-svelteweb-apis)                          |
| `XmlAttribute`                         | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `XmlAttributeSchema`                   | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `XmlElement`                           | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `XmlElementSchema`                     | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `XmlError`                             | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |
| `XmlSchema`                            | interface | [intellij-svelte/language](#reference-intellij-sveltelanguage)                          |

<!-- /api:index -->

## For coding agents

**A plugin's layout**: `intellij-svelte.config.ts` and the folders of [Project layout](README.md#project-layout);
`examples/` holds working ones, and `intellij-svelte create <name>` writes a new one

**Entrypoints**: the file name in `entrypoints/` picks the kind, and each kind has one export, listed in
[Entrypoints](docs/guide/entrypoints.md#entrypoints). A folder named the same way holds an `index` file. A name that matches no kind is
ignored without an error, which is how `entrypoints/shared/` works, and why a misspelt suffix adds nothing

**Imports**

| From                                 | For                                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `intellij-svelte/entrypoints`        | `defineConfig` and the other `define*` helpers                                           |
| `intellij-svelte/components`         | [Components](docs/guide/entrypoints.md#components)                                       |
| `intellij-svelte/ide`, `/web-apis`   | [IDE APIs](docs/guide/web-apis.md#ide-apis), [Web APIs](docs/guide/web-apis.md#web-apis) |
| `intellij-svelte/settings`, `/enums` | [Settings](#settings), [closed sets](#closed-sets-intellij-svelteenums)                  |
| `intellij-svelte/bridge`             | [Any IDE class](#the-reflective-bridge)                                                  |
| `intellij-svelte/audio`              | [Speakers and microphones](#audio)                                                       |
| `intellij-svelte/testing`            | [Testing](#testing)                                                                      |

Every export, with its signature and an example, is in the [Index](#index) and the `Reference` sections at the end;
`Internal` sections are what the generated code calls, never a plugin

**Web view pages** under development: [`intellij-svelte/pages`](docs/guide/web-apis.md#web-view-pages)

**Building needs Rust**: `prepare`, `build` and `dev` use a Node addon that cargo compiles the first time (nothing is
prebuilt for it), so install [Rust](https://rustup.rs). It is built only when missing: after editing a crate under
`native/`, run `cargo build --release` there

**Commands**

| In a plugin               | In this repository                 | Does                                          |
| ------------------------- | ---------------------------------- | --------------------------------------------- |
| `bun run dev`             | `bun run example <name or folder>` | Installed into your IDE, edits applied live   |
| `bun run build`           | `bun run build`                    | The plugin zip; here, the framework's `dist/` |
| `intellij-svelte prepare` | `bun run check`, `bun run lint`    | Generates the host project; here, the checks  |
|                           | `bun run build && bun run test`    | The tests                                     |

`dev` and `bun run example` run until stopped and write into the user's own IDE (`--sandbox` opens a separate one
instead; agents never run them without it or `--attach <scratch folder>`); to verify a change without an IDE, write a test with
[`intellij-svelte/testing`](#testing), or pass `--dry-run` to `bun run example`

**Rules for the framework itself** are in `CLAUDE.md`; adding a feature is [Extending](docs/guide/contributing.md#extending), and the
dev server's contract is `tooling/PROTOCOL.md`

**Pitfalls**

- Plugin code runs in Node with no DOM: use the components; an HTML element (`<div>`) shows as a red `Unknown tag <div>`
- Stdout carries the protocol to the IDE: log with `console`, never `process.stdout.write`
- Style with CSS, not props, using what [Styling](docs/guide/styling.md#styling-with-css) supports
- Dialog calls (`alert`, `confirm`, `prompt`) return promises: `await` them
- Release what the IDE does not own (timers, sockets) in a `pagehide` listener (`addEventListener` of `intellij-svelte/web-apis`), since `dev` runs the plugin again after edits
- In this repository, examples import the built package: after changing `src/`, build before running them by hand

## Documents and decorations

From `intellij-svelte/ide`, for any file by its absolute path, open in an
editor or not; lines count from zero, offsets count UTF-16 code units (what a
JavaScript string's indexes are)

```ts
const document = await readDocument(path); // { text, version, languageId } or null
await applyEdits({ path, edits: [{ start: 0, end: 5, text: "Hello" }], version: document?.version });
await scrollTo({ path, line: 41 });
const stop = onDocumentChanged(({ path, version }) => {}); // and onEditorClosed(({ path }) => {})

const marks = await addHighlighters({ path, ranges: [{ startLine: 4, endLine: 6 }] });
await marks.remove();

await addHighlighters({
  path,
  ranges: [{ startLine: 4, endLine: 4 }],
  style: { gutterIcon: "AllIcons.General.Warning", tooltip: "Check", onClick: ({ line }) => {} }
});
```

- `applyEdits` is one step of Undo (named by `commandName`, `"Edit"` when left
  out); every offset is counted in the text before the edits, ranges must not
  overlap, and with a `version` the call rejects when the text has changed
  since that version was read
- A range of `addHighlighters` is `{ startLine, endLine }` (whole lines, both
  included) or `{ start, end }` (offsets); `style` is
  `{ background, gutterColor, layer }`, each colour `#rrggbb`, `#rrggbbaa`, the
  name of a colour of the theme (a `readThemeColors` key such as `accent`, or an
  editor colour key), `light-dark(a, b)` or `color-mix(in srgb, a 12%, b)` (each
  part again any of these), and with no style the ranges look like search
  results. Names, `light-dark` and `color-mix` are worked out by the host at
  every paint, so a highlighter follows the theme when the user switches it, with
  no call to `readThemeColors` (a hex read earlier goes stale); prefer
  `background: "color-mix(in srgb, accent 12%, background)"`
- `style.stripeColor` marks the overview ruler (the error stripe at the editor's right edge) in that colour.
- `style` also takes `lineStatus` (`LineStatus.ADDED`, `MODIFIED` or `DELETED`: a stripe in the colour of the editor's
  own change markers; `gutterColor` wins when both are given), and `gutterIcon` with a `tooltip`: an icon of the IDE
  (`"AllIcons.General.Warning"`) or an `.svg` or `.png` file of `public/`, drawn beside each range; `onClick({ line })`
  runs when it is pressed
- Highlighters, embeds and listeners that are still there when the plugin
  stops are removed, so a re-run under `dev` starts clean

## Web views

`WebView` from `intellij-svelte/components` shows a web page in the IDE's own
browser (JCEF); the build sees that the plugin uses it and declares the
dependency on the IDE's browser in `plugin.xml`, so there is nothing to add

```svelte
<script lang="ts">
  import { WebView } from "intellij-svelte/components";

  let view: WebView;
</script>

<WebView bind:this={view} src="C:/project/page" onmessage={({ data }) => view.postMessage({ echo: data })} />
```

- `src` is an absolute path to an HTML file, a folder that holds `index.html`,
  or an `http(s)` URL; `html` is the page itself
- A local page is served from memory, and only from `assetsRoot` (the folder
  of the page when left out): a link that leaves that folder gets a 403
- The page talks like a VS Code webview, so one written for VS Code runs as it
  is: `acquireVsCodeApi()` returns `{ postMessage, getState, setState }`, and
  what the plugin posts arrives as a `message` event on `window`; everything
  that travels is JSON (`postMessage` accepts your own interfaces, and drops
  `undefined` properties as JSON does)
- The IDE's look is on `<html>`, and follows the theme: `data-theme` (`dark`
  or `light`) and the variables `--ide-background`, `--ide-foreground`,
  `--ide-accent`, `--ide-selection`, `--ide-border`, `--ide-font-family` and
  `--ide-font-size`, with the same values under `--vscode-editor-background`,
  `--vscode-editor-foreground`, `--vscode-font-family`, `--vscode-font-size`
  and `--vscode-focusBorder`; the rest of the `--vscode-*` set a VS Code page reads (`foreground`,
  `descriptionForeground`, `widget-border`, `textLink-foreground`, `list-*`, `button-*`, `input-*`, `menu-*`,
  `errorForeground`, `editor-font-*`, `charts-*`, ...) is derived from the same colours in the host, and `<body>` has
  `vscode-dark` or `vscode-light`, so a page needs no theme CSS of its own
- Static files: put them in `<project>/public/`; the build copies the folder next to the bundle, and
  `runtime.getURL("page/index.html")` from `intellij-svelte/web-apis` is the `file:` URL of a file in it at run time (the
  folder itself under `dev`), which `<WebView src={runtime.getURL("page/index.html")} />` takes as it is
- Imported files: `import runIcon from "@/assets/run.svg"` is the absolute path of that file where the plugin runs;
  `?raw` and `?url` work in `dev` and `build`; Vite's other import queries only in `build`, so do not use them
- Bundler: `@/` is the project folder (`rootAlias: false` turns that off), the project's `tsconfig` `paths` are
  honoured, and `defineConfig({ vite: { resolve: { alias: { lib: "src/lib" } } } })` adds aliases (a relative target is
  read from the project folder) for the build and for `dev`. No other `vite` option is accepted
- Height: a web view is `height` pixels tall (240 when left out) unless its
  parent stretches it; with `isAutoHeight` it is as tall as its page, which
  the injected script reports on every change, and a page can report a height
  of its own with `window.intellijSvelte.reportHeight(pixels)`
- A local page is served from the origin `https://intellij-svelte.localhost`, so a worklet or other file beside it is
  loaded by a relative name (`new URL("mic-worklet.js", location.href)`)
- Microphone and camera: `allow="microphone"` lets a local page call `getUserMedia({ audio: true })`, `allow="camera"` `getUserMedia({ video: true })`,
  and `allow={["microphone", "camera"]}` both in one request; each is refused without it, a request for a screen or tab is always refused,
  and so is a remote `http(s)` page
- Geolocation is not offered: the IDE's browser has no hook that answers a page's location request, so `navigator.geolocation` is refused (a `localhost` server, such as a
  page's development server, is allowed)

## Inputs

- `<HtmlPane html={...} onlinkclick={({ href }) => ...}>` is read-only formatted text that wraps to its width
- `<SvgImage svg={...} label="..." />` draws an SVG with the IDE's own vector renderer (JSVG), scaled down to the width it is given and never enlarged; the `svg` carries its own colours, so render it with the colours of `readThemeColors()` and again when the theme changes; `label` is required (the picture's accessible name) and `description` can say more; `isAnimating` plays the SVG's own `<animate>` elements while true
- `<Popup bind:isOpen placement="bottom" onclose>` is the IDE's popup: `{#snippet anchor()}` is what it opens beside, its children are what is in it, sized by their own CSS
- `<Tooltip>` is the IDE's tooltip with your components in it, over the first component of its `anchor` snippet
- The `tooltip` prop wraps long text; `.name::-intellij-tooltip { max-width: 280px }` sets where
- A `Button` takes components as children and lays them out like a `Panel`; `ScrollPane` scrolls past its `max-height`
- `<ScrollPane horizontalScrollBarPolicy="never" isStickingToEnd>` wraps its content and follows what is appended
- A `TextArea` wraps its lines to its width and takes a `placeholder`. With `onsubmit`, Enter submits and
  Shift+Enter is the new line; without it Enter is the new line
- `<TextArea isReadOnly>` shows text that can be selected and copied but not edited; `font-family: monospace` (or `sans-serif`, `serif`) picks the IDE's logical font of that kind
- `TextField` and `TextArea` take the keyboard with `focus()`: `bind:this={area}`, then `area.focus()`
- `<ComboBox isSearchable>` jumps to the item matching what is typed
- `<TextField suggestions={items}>` completes what is typed from a list under the field; a choice is its `onsubmit`; the list takes the field's
  `color`, `background-color` and `::selection` colors from CSS

## Accessibility

Every component takes `label`, `description` and `live`; the host sets them on the Swing component's `AccessibleContext`

- `label` is the name a screen reader says, without the role: `label="Recent chats"`, not "Recent chats button"
- Left out, the name is the first of the component's text, `tooltip`, `placeholder` and the words of its `icon` (`AllIcons.Vcs.History` is "History"); an icon-only control should still say what it does
- `description` is what is said after the name; left out it is the `tooltip`, when the tooltip says more than the name
- `live="polite"` (or `"assertive"`) makes the IDE's screen reader announcer say the name again whenever it changes after `live` is set, without moving the focus: a status line, a progress text, an error.
- `findUnnamedWidgets(ide.ops)` from `intellij-svelte/testing` lists every button, field, list, tree, table or web view that has no label, text, tooltip, placeholder or icon: assert it is empty in a plugin's tests
- What you put inside a `Button` (labels, panels) hovers and presses it, tooltips of their own included; a button inside it is pressed on its own
- `Tabs` has `onclick` for a click on a title, the selected one included (`onchange` says only that the selection moved)
- A component's own `cursor` holds whatever its parent's is. On `Tabs`, `cursor: pointer` shows over the tab titles only
- A button the stylesheet gives a background draws a 2 px focus ring while it holds the focus, and a `Reveal` does not animate while a screen reader is active
- Keyboard: Tab and Shift+Tab move between components, Enter activates a `List`, `Tree` or `Table` row, Escape closes a `Popup`, and a `Dialog` is the IDE's own, which traps nothing and returns the focus when it closes. Components that are not controls take no focus
- `Switch` is the IDE's on/off switch for a setting that applies at once, with its child as the text beside it (`isSelected`, `onchange`)
- The accessible state (checked, expanded, selected) is Swing's own, so `CheckBox`, `ComboBox`, `Tree` and `Tabs` report it with no prop
- Colors your stylesheet sets are yours to check: the host does not adjust them; keep text at 4.5:1 against its background, and do not carry meaning in color alone

```svelte
<Button icon="AllIcons.Vcs.History" label="Recent chats" onclick={openRecents} />
<Label live="polite">{status}</Label>
```

## Embeds

`mountEmbed` from `intellij-svelte/ide` shows a component inside an editor, as
a block under a line: as wide as the editor, as tall as its content (a
`WebView` in it takes `isAutoHeight`)

```ts
const embed = await mountEmbed({ component: Note, props: { text: "Start here" }, path, afterLine: 6 });
embed.update({ text: "Next step" }); // props change in place: what reads them redraws, nothing is mounted again
await embed.dispose();
```

The file must be open in an editor (`openFile` first); the embed goes with
that editor, with `dispose()`, and when the plugin stops. `onDispose` in the
options runs when the editor closes it, so the stale handle can be dropped

## Actions

An action needs only `text` and `run`; `run` is given where the user was

```ts
// entrypoints/copy-path.action.ts
export const action = defineAction({
  text: "Copy Path",
  group: "todo", // a built-in ActionGroup, or one of the config's actionGroups; the Tools menu when left out
  shortcut: ["control alt C", "alt shift C"], // one string, or several
  icon: "AllIcons.Actions.Copy", // or an .svg / .png file, relative to the project
  run: ({ path, selectedPaths, selectionStart, selectionEnd, place }) => navigator.clipboard.writeText(path ?? "")
});
```

A part the place does not have is `null` (`selectedPaths` is empty)
`id: "CodeWalkthrough.NextStep"` keeps the id an earlier plugin gave the action, so a user's keymap entry carries over; `commands.getAll()` lists it
`isToggle: true` gives the action a check mark; `run` then gets the state the click asked for as `isSelected`

Groups of the plugin's own are declared in the config; registering the config makes `group` a checked type, so a
group that does not exist fails the type check as well as the build

```ts
// intellij-svelte.config.ts
export const config = defineConfig({
  manifest,
  actionGroups: [{ id: "todo", text: "Todo" }] // parent: the Tools menu, isPopup: true, anchor: GroupAnchor.LAST unless said
});

declare module "intellij-svelte/entrypoints" {
  interface Register {
    config: typeof config;
  }
}
```

A group of the IDE that `ActionGroup` does not list goes under `externalActionGroups`; the host then checks it
exists in the IDE it runs in and names a missing one in the log

Installed fonts are `queryLocalFonts()` and file changes `FileSystemObserver`, both from `intellij-svelte/web-apis`.
From `intellij-svelte/web-apis`:

| Call                                            | What it does                                                               |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `action.setTitle({ name: "copy-path", title })` | Renames one of the plugin's actions; `name` is its file's, `copy-path`     |
| `action.setIcon({ name, path })`                | Changes its icon                                                           |
| `action.disable(name)`, `action.enable(name)`   | Greys it out, or lets it run again                                         |
| `action.setVisible({ name, isVisible })`        | Shows or hides it                                                          |
| `action.setSelected({ name, isSelected })`      | Checks or unchecks a toggle action                                         |
| `commands.getAll()`                             | The plugin's actions, each with its id and shortcut                        |
| `commands.execute("EditorCopy")`                | Runs any action of the IDE by id (or one of its own by name), in the focus |

An action may sit in several places and show only where it fits; the host decides while the menu is drawn, with no
round trip to the plugin

```ts
export const action = defineAction({
  text: "Convert File",
  group: ["EditorPopupMenu", "CodeMenu"], // one group or a list
  enabledWhen: { hasEditor: true, filePatterns: ["*.svelte"] } // every part given must hold; otherwise it is hidden
});
```

`enabledWhen` parts: `hasEditor`, `hasSelection` (text selected in the editor), `hasSelectedFiles` (a file is chosen, in a
tree or as the editor's own file), `filePatterns` (globs on the name of the file the action runs on)

The IDE draws an action from what `action` last said, kept in the host, so a menu never waits for the plugin

## Lists, trees, tables and dialogs

`List`, `Tree` and `Table` are the IDE's own controls, so selection, keys, speed search and scrolling are the platform's.
Each draws a row as plain text, or as components of yours through a snippet; how it looks is CSS, as for every component

```svelte
<List items={names} bind:selectedIndex>
  {#snippet row({ item, index })}<Label icon="AllIcons.FileTypes.Text">{item}</Label>{/snippet}
</List>
<Tree nodes={[{ id: "src", label: "src", isExpanded: true, children: [{ id: "src/a.ts" }] }]} bind:selectedId>
  {#snippet node({ id, label })}<Label>{label ?? id}</Label>{/snippet}
</Tree>
<Table columns={[{ id: "name", title: "Name", text: row => row.name }]} rows={people} bind:selectedIndex />
<Dialog bind:isOpen title="Rename" okText="Rename" error={name ? null : "Type a name"} onok={rename}>
  <TextField bind:value={name} />
</Dialog>
<SearchField bind:value={query} history={recent} onsubmit={search} />
```

- A snippet's content is drawn in the row (a rubber stamp, as in Swing): it shows and sizes the row, but the controls inside
  it do not take clicks; select with `onselect` and act on the id or index. The row grows to what the snippet draws
- `Tree`: `nodes` is `{ id, label?, children?, isExpanded? }`; the id names a node in `selectedId`, `onselect`
  and `onactivate` (`{ id }`). What the user opened is kept when `nodes` changes; `isExpanded` applies the first time a node appears
- `Table`: a `cell({ row, rowIndex, column, columnIndex })` snippet draws a cell; without it each column's `text(row)` is shown. `onselect` and `onactivate` carry the row's index
- `Dialog` is a modal `DialogWrapper`: its children are the content, shown while `isOpen` (set to false when the user ends it). `error`
  disables OK and shows why; `onok` and `oncancel` report how it ended; `title`, `okText` and `cancelText` name it
- `SearchField` is the IDE's search field with a magnifier, a clear button and a history list (`history`; Enter adds to it)
- Under `dev` all of this applies live: the Svelte side is the framework's hot module; a host class that only changes a
  method body is swapped in, while one that adds a member (a new tag or attribute name) reloads the plugin once

## Inputs a dev server cannot apply

- `prebuild: "bun run build:web"` in the config runs in the project folder before `prepare`, `build` and `dev` generate
  anything, once at the start of `dev`; the watcher's own regeneration does not run it. A failing command stops the run
  and names itself. It is not watched: an edit of what it writes is picked up by the project watchers, not by rerunning it
- `watch: ["../shared"]` in the config names folders beside the project whose sources the plugin imports; an edit in one
  generates the host again, as an edit inside the project does
- An edit of a file inside `node_modules` (a dependency's `.js`, `.mjs`, `.cjs`, `.json`, `.ts`, `.svelte` or `.css`
  file, not `.bin`, `.cache` or `.vite`) reloads what imports it; the Rust server must be rebuilt to see this, which
  `dev` does only when it starts
- `vite.resolve.alias` in the config is the one place an alias for a `.svelte` file can live (a `tsconfig` `paths` entry
  does not reach a `.svelte` import); a target outside the project root is watched too, so an edit there is applied
  without a restart
- The generated entry accepts the `_locales` catalogs itself, so an edit of a message swaps the text in place: no
  restart of the app, no starting page. An app's own module that imports a catalog can do the same with
  `import.meta.hot?.accept(["./messages.json"], modules => ...)`; the files must be written out in the call, because
  the server reads the accepted files from it
- A popup that is open when an edit replaces the component around it stays open: the host keeps the IDE popup for a
  moment and gives it to the popup widget that takes its place at the same anchor, and the app keeps the popup's open
  state across the swap. A popup the app closes, or that no new widget takes, closes
- A JSON import written `with { type: "json" }` is served as JSON, whatever version of the module is loaded
- An edit of the framework's own `src/cli` or `src/dev` (a linked framework) is said once in one line: the running `dev`
  process has them loaded, so they apply when `dev` is started again

`dev` says one line, once, when the lockfile, the framework's Rust servers or its build script change; nothing is
reloaded. A plugin's own dev scripts can say the same with `noticeRestartInputs` from `intellij-svelte/pages`:

```ts
noticeRestartInputs({ inputs: [{ path: "scripts/dev.ts", advice: "restart `dev` to apply it" }] });
```

## Project gate

`activeWhen` in the config says in which projects the plugin is active; the host checks it once, keeps the answer until
a `package.json` (or a named file) changes, and hides the plugin's actions and tool windows and skips its providers
where it does not hold, so a file of another project never reaches Node

```ts
export const config = defineConfig({
  manifest,
  activeWhen: { dependsOn: "winui-svelte", fileExists: ["svelte.config.js", "svelte.config.ts"] }
});
```

`dependsOn` names packages in any `package.json` of the project's content roots (dependencies, dev, peer or optional);
`fileExists` paths relative to a root; each lists alternatives (any one holds) and every part given must hold
`isProjectActive()` from `intellij-svelte/ide` answers the same for the plugin's own code

## Settings

`<name>.settings.svelte` is a page of the Settings dialog, under Tools unless `parent` (a `SettingsParent`) says
otherwise; `isProjectLevel: true` marks it as the open project's
The component mounts when the page is shown and unmounts when the dialog closes
It saves as the user changes things, so there is no Apply step; `defineSettings` from `intellij-svelte/settings`
is the typed object to save through, kept in `localStorage` (or `projectStorage` with `scope: StorageScope.PROJECT`)
and checked by a zod schema whose defaults fill in what is missing

```ts
// entrypoints/shared/settings.ts: define once, import in the page, in actions, anywhere
export const settings = defineSettings({ schema: z.object({ isShowingDone: z.boolean().default(true) }) });

settings.get().isShowingDone;
settings.set({ isShowingDone: false });
const stop = settings.subscribe(({ isShowingDone }) => {}); // now, and after every set
```

A change another open project makes to an application-level object reaches `subscribe` too (as the web's `storage`
event does between tabs)

It is a Svelte store too: `<CheckBox bind:isSelected={$settings.isShowingDone}>`
A page of the IDE's settings (not project-level) is shown by the plugin of the project last worked in
While the Settings dialog is open, calls that need the IDE's main window (`openFile`, `alert`) wait for it to close

## Styling

Every component, a settings page's rows and groups included, is laid out and painted by CSS: see "Styling with CSS" in
the [README](README.md) for the supported selectors, `@media` features and properties

- `class`, `id` and `style` are the only styling props of a component, which also takes `class` as an array or object
- A `<style>` block (scoped to its component with a `svelte-<hash>` class the build adds to the component's instances)
  and an imported `.css` file (global) register the same kind of stylesheet (named by its file in every warning);
  `intellijDiagnostics()` from `intellij-svelte/preprocess` keeps the editor from calling a selector unused
- The host reads each element's resolved style from the `style` attribute (`WireKey` in `src/protocol/names/wire-keys.ts`), and
  reports the size of each root as a `resize` event, so `@media (width)` has something to compare with
- Sizes: `width`, `min-width` and `max-width` take `px` or `N%`; the layout resolves a percent against the parent's width,
  so a component never measures itself (a wrapping text pane takes its width from `width: 100%`). `align-self`
  (`auto`, `start`/`flex-start`, `center`, `end`/`flex-end`, `stretch`) overrides the parent's `align-items` for one
  child; it does not apply in a grid
- Motion is CSS and runs in the host, never per frame in the app: `transition: <property> <time> [easing] [delay]
  [allow-discrete]` (a list, or `none`) moves a change of any property, `opacity` and `transform` included; `animation`
  and its longhands run `@keyframes` (`from`, `to`, percentages), several on one element too; `@starting-style` says where
  an element comes from. A node that is off screen, or a user with a screen reader, takes the style at once. What moves
  and what does not is in [docs/css-support.md](docs/css-support.md), "Transitions and animations". Svelte's
  `transition:`, `in:`, `out:` and `animate:` are not supported (use CSS)
- To add a property: one entry in `PROPERTIES` (what it accepts, which keys it writes, its `translate`), the host's
  `ui/style/StyleKey.kt` and `Style.kt` when it is a new key, and `bun run test`, which keeps the README table in step

## Secrets

`navigator.credentials` and `PasswordCredential` keep tokens and passwords in the IDE's password store (the system
keychain or KeePass), under the plugin's id, never in a settings file or a log; `navigator.credentials.delete(id)`
forgets one

## Audio

`intellij-svelte/audio` plays sound through the machine the IDE runs on, with no web page and no browser:
the host opens the speakers with `javax.sound.sampled`, and the plugin sends 16-bit
little-endian PCM. It does not decode MP3 or any other format: decode in the plugin, play the PCM

```ts
import { AudioOutput, AudioPlayer } from "intellij-svelte/audio";

// A clip, with the surface of an HTMLAudioElement: play, pause, currentTime (assign to seek), duration, ended
const player = new AudioPlayer();
await player.load({ pcm, sampleRate: 24_000, channels: 1 });
player.addEventListener("timeupdate", () => highlight(player.currentTime));
await player.play();

// Streamed sound, such as a voice conversation: queue chunks as they arrive
const output = await AudioOutput.open({ sampleRate: 24_000, channels: 1 });
output.write(chunk);
output.flush(); // the listener spoke over it: drop what is queued
const { playedFrames, writtenFrames } = await output.status(); // counted since the last flush
```

- `AudioPlayer` feeds the speakers about two seconds ahead and asks the host how far they have got every 40 ms, so
  `currentTime` and `timeupdate` follow what is heard (a word highlight can ride on them) and a seek or a pause costs
  little. Events: `play`, `pause`, `ended`, `timeupdate`. After `ended`, `paused` is true and `play()` starts again
- `AudioOutput.write` never waits: the host queues the PCM and a daemon thread feeds the line. `close()` releases it;
  everything still open when the app ends is closed by the host
- The microphone is the web's own: `navigator.mediaDevices.getUserMedia({ audio: true })`, read as PCM with
  `MediaStreamTrackProcessor` or recorded with `MediaRecorder`, and `enumerateDevices()` lists the devices. The IDE
  shows no permission prompt of its own, so ask inside the plugin first when it wants consent

## PADE

`findPadeSession` from `intellij-svelte/ide` finds the agent session of [PADE](https://github.com/avi12/pade) that offers
the open project, when PADE opened the project in this IDE and still runs. `send` types the text into that agent's
terminal and submits it, as if the user had typed it

```ts
const session = await findPadeSession(); // undefined when PADE offers no session for the project
const result = await session?.send("Explain the selected function");
if (result?.status === PadeSendStatus.FAILED) showHint(result.message);
```

- A live session is enough on its own: an IDE that was already running when PADE opened the project never sees PADE's
  environment, so nothing else is asked of it
- Look the session up again before each send: PADE follows the user to the session they switch to, and stops offering
  one they close (`send` then answers `sessionGone`)
- The text is cleaned first (line endings as `\n`, no control character but newline and tab) and may be 64 KiB at most;
  the bridge's token never leaves the module

## Icons

`<Icon name="AllIcons.Actions.Copy" />` and the `icon` prop of `Button`, `Label`, `Link` and `Tab` take the name of an
icon of the IDE, written as code writes it; `iconSrc` takes an `.svg`, `.png` or `.gif` by absolute path
(`runtime.getURL("icons/run.svg")`, or an import from `assets/`), and the IDE picks its `_dark` sibling in a dark theme. `name` and `icon` are a union
generated from the icons the IDE declares (`bun run gen:icons --ide <IDE folder>`, `--check` in the gates), so a
mistyped name fails the type check, and at run time warns with the names it is close to

```ts
const image = await readIcon({ name: "AllIcons.Actions.Copy", size: 16 }); // { png } or null
const picture = await readImage({ source: { svg }, height: 16 }); // { image, width, height } fitted into the box
return [{ offset, image, width: 16, height: 16 }]; // an inlay, or a completion item's image
```

`readIcon` draws any icon in the IDE's theme; `readImage` fits an SVG, PNG, GIF or JPEG (not WebP) into a box for a
place that takes only `{ svg }` or `{ png }`. `ICON_NAMES` from `intellij-svelte/ide` lists the names at run time;
`examples/icon-preview` shows the icon or image a string names, in any file

## Progress and status bar

`withProgress({ title, location?, isCancellable?, signal?, notify? }, task)` from `intellij-svelte/ide` shows a platform
progress while `task` runs and returns its result; an error it throws propagates. `location` is `"statusBar"` (a
background task, the default) or `"modal"` (blocks the IDE); `notify` shows a balloon when the work succeeds. Cancel
aborts `progress.signal`; `<ProgressBar value isIndeterminate>` and `<Spinner>` are the matching components

```ts
await withProgress({ title: "Indexing", isCancellable: true }, async progress => {
  for (const [i, file] of files.entries()) {
    progress.signal.throwIfAborted();
    progress.report({ value: i / files.length, message: file }); // value is 0 to 1; leave it out for unknown length
  }
});
```

`<name>.statusbar.ts` (or `.svelte`, whose component opens in a popup on click) is a status bar widget:
`defineStatusBarWidget({ displayName?, anchor?, position?, text?, tooltip?, icon?, onClick? })` returns a widget whose
`update({ text, tooltip, icon, isVisible })` redraws the status bar at once (a part left out keeps its value, `null`
clears it); `anchor` (`"readOnly" | "position" | "encoding" | "lineSeparator"`) and `position` (`"before" | "after"`)
place it next to a built-in widget. `setStatusBarMessage(text)` sets the status bar's message slot and
`showHint(text)` shows a hint over the editor's caret; `examples/todo` has a cancellable progress, `examples/extensions-mini` a clock widget

## Workspace

Installed fonts are `queryLocalFonts()` and file changes `FileSystemObserver`, both from `intellij-svelte/web-apis`.
From `intellij-svelte/ide`:

| Call                                    | What it does                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `readThemeColors()`                     | The colours of the IDE now, as `#rrggbb` (`#rrggbbaa` when not opaque), under the keys below |
| `resolveReferences(path, options?)`     | The files a file refers to, as the IDE resolves them; it waits for the index                 |
| `sendKeys("control C", ...)`            | Types keystrokes; it injects input at the level of the operating system (`java.awt.Robot`)   |
| `hasCapability("index")`                | Whether the project has it now: its `"index"`, the IDE's `"browser"` or its `"terminal"`     |
| `onCapabilityChanged("index", changed)` | Calls `changed(isAvailable)` when the project gets it or loses it                            |

A call that takes what the project lacks rejects with `CapabilityUnavailableError`, whose `capability` names it: "could
not look" is never an empty answer. `queryIndex`, `allIndexKeys` and `resolveReferences` wait for the index up to a
minute, or as `{ timeoutMs, signal }` say, and not at all inside a provider: see
[What a project may lack](docs/capabilities-and-projects.md)

From `intellij-svelte/web-apis`:

| Call                           | What it does                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `open(url)`                    | Opens an `http` or `https` page in the user's browser                           |
| `sidePanel.open({ id })`       | Shows and focuses a tool window of the plugin (its `title`, or its file's name) |
| `addEventListener("pagehide")` | The listener runs when the plugin stops (end a process or timer it started)     |

`readThemeColors` always answers with every `ThemeColorKey`: `background`, `foreground`, `selection`, `caret`,
`lineNumber` and `gutterBackground` from the editor's colour scheme, and `accent`, `border`, `error`, `warning`,
`info` and `link` from the UI theme. `isDark` (what `prefers-color-scheme`, `data-theme` and `light-dark()` follow)
comes from the UI theme; the host tells the app (`themeChanged`) and re-reads, after the UI theme and the editor scheme
settled, whenever either changes. `readThemeColors` is not cached: call it again on `matchMedia("(prefers-color-scheme: dark)")`'s
`change`, or use theme-aware colours for highlighters

`meta` (or `win`, `cmd`) in `sendKeys` is the Windows key on Windows

`sendKeys` reaches whatever has the keyboard focus, another application included when the IDE is not in front

## Language features

Six more entrypoints give an editor what a language plugin gives it, from text alone
Each is a **provider**: it names the files it covers and answers for one of them at a time

| File                    | What it is                                                                   | `run` returns                      |
| ----------------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| `<name>.diagnostics.ts` | Problems underlined in the editor, with fixes; one inspection each           | `[{ start, end, message, fixes }]` |
| `<name>.inlays.ts`      | Small pictures inside a line (a colour swatch, an icon preview)              | `[{ offset, image }]`              |
| `<name>.completion.ts`  | Suggestions at the caret                                                     | `[{ label }]`                      |
| `<name>.hover.ts`       | Documentation for the text under the pointer, or at the caret                | `{ start, end, html }` or `null`   |
| `<name>.intentions.ts`  | Alt+Enter actions at the caret: the first is the entry, the rest its options | `[{ title, edits }]`               |
| `<name>.references.ts`  | Links to files or places in files: Ctrl+click and find usages                | `[{ start, end, target }]`         |

```ts
// entrypoints/todo.diagnostics.ts
import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

export const diagnostics = defineDiagnostics({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /TODO/ }).map(({ start, end }) => ({
      start,
      end,
      message: "A todo is left",
      fixes: [{ title: "Mark as done", edits: [{ start, end, text: "DONE" }] }]
    }))
});
```

- Only `filePatterns` and `run` are required
  `filePatterns` are globs on the file's name (`*.svelte`, `*.{ts,js}`, `README.*`), whatever its language; the IDE
  asks only about files one of them matches, and starts the app when the first such file needs an answer
- `run` gets `{ path, languageId, text, version }` (completion and hover also get `offset`) and may be async
  Offsets count UTF-16 code units, like a string's indexes; `intellij-svelte/language` has `matchRanges`,
  `positionAt`, `offsetAt` and `wordAt` so a provider never counts them by hand
- The IDE never waits for a provider on the UI thread: answers are kept per document version, an answer for text
  that has changed since is dropped, and completion waits `timeoutMs` (150 by default) before it shows without it
- A provider that throws, takes over ten seconds or returns the wrong shape is reported once in the IDE's log and
  answers nothing; under `intellij-svelte dev` an edited provider answers the next question, with no restart
- An image is `{ svg: "<svg ...>" }` or `{ png: "<base64>" }`, drawn sharp at any display scale

Several providers of one kind may cover the same file; the host merges them, in the order of their file names:

| Kind        | Rule                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------- |
| Diagnostics | Every provider's problems are shown (each provider is an inspection of its own)           |
| Inlays      | Every provider's pictures are shown                                                       |
| Completion  | The rows of all providers in one list; a row two of them offer (same label and edit) once |
| Hover       | The sections of all providers join into one popup, in provider order, divided by a rule   |
| References  | Every provider's links are known                                                          |

`refreshProviders(kind?)` from `intellij-svelte/ide` makes the IDE forget what it kept and ask again for the open files:
call it when something a provider reads changed that the text does not show (a picture that arrived, a setting)
A diagnostic fix with `scope: FixScope.FILE` is offered as an intention anywhere in the file (once, however many problems
list it) and applied in one step; for one with no problem to show, return an `information` problem, which draws nothing

What each kind adds:

- **Diagnostics**: `shortName`, `displayName`, `description`, `level` (a `DiagnosticSeverity`: `ERROR`,
  `WARNING`, `WEAK_WARNING`, `INFORMATION`) and `isEnabledByDefault` describe the inspection in Settings > Editor > Inspections; by default it
  is named after the file and is a warning
  A problem with its own `severity` keeps it; one without follows the level the user set
  Code > Inspect Code runs the provider over the whole scope
  A fix is one undo step, and does nothing if the text changed after the problem was found
- **Inlays**: `width` and `height` are logical pixels (16 by default, never taller than the line), `tooltip` shows
  on the pointer, `onClickOpen: { path, line }` opens a file on a click
- **Completion**: an item with only a `label` replaces the word that ends at the caret; `insertText`,
  `replaceStart` and `replaceEnd` say otherwise
  `detail` is the grey text, `image` the icon, `fontFamily` an icon that is a sample of that font, `documentation`
  HTML for the popup beside the list
- **Completion**: `triggerCharacters` (`["\"", ":"]`) opens the list as those are typed; a list with many rows can share
  pictures: `run` returns `{ items, images: { id: { svg } } }` and a row names `imageId`, and equal inline `image`s are
  sent once whatever the number of rows
- **Completion**: `enrich: true` on an item adds its `detail`, icon and `documentation` to the IDE's own row of the same
  `label` (an enum member after `Glyph.`) so the name shows once; with no such IDE row, the item is an ordinary row
- **Hover**: the HTML may hold `<img>` with a `data:` or a `file:` source
- **References**: a `target` is `{ path }` for a file or `{ path, start, end }` for a place in one

References are text ranges, not the IDE's own symbols, so compared with a real language plugin:

- Ctrl+click and Go to Declaration work on any text of a covered file
- Find usages of the target lists the links from every covered file in the search scope, by asking the provider
  about each of those files once per version: the first search of a large project takes a while
- Renaming the target (Shift+F6 on it, or on a link) rewrites a link that says `canRename: true`, whose range must
  then be exactly the name; other links, moving the target and Safe Delete leave the text alone, since only the
  provider knows how a link is spelled
- `isCssUsage: true` on the provider counts a link to a CSS class or id as a use of it, so WebStorm does not report
  the rule as unused; the plugin then depends on the IDE's CSS plugin
- A link is offered as a reference of the element it lies in only where that language's elements take contributed
  references (string literals, plain text, XML attribute values); navigation and find usages do not depend on that
- Highlighting of unresolved links is the provider's to do, with a diagnostics provider

`examples/language-mini` has one provider of each kind over `*.md` files

### Previews inside the editor

`defineEditorPreviews` (`<name>.previews.ts`, exported as `previews`) draws in the editors of the files `filePatterns`
matches: a picture, a colour square or characters beside the text they belong to, a styled range, and a hover. `find`
is asked again after an edit and when `onDidChange` fires; colours given as `light-dark(a, b)` or a theme colour's name
follow the theme as it switches without asking again. A hot swap detaches the old provider (its `onDidChange` is
unsubscribed) and redraws with the new one

| Registration field | Type                                                                   | Default           |
| ------------------ | ---------------------------------------------------------------------- | ----------------- |
| `filePatterns`     | `string[]`: globs on the file name, such as `["*.css"]`                | required          |
| `types`            | `Record<string, PreviewStyle>`                                         | `{ default: {} }` |
| `find`             | `(document, { hasHover }) => EditorPreview[] \| Promise<...>`          | required          |
| `onDidChange`      | `(listener) => unsubscribe`: a redraw for a reason of the plugin's own | none              |
| `hasHover`         | `boolean`                                                              | `true`            |
| `isEnabled`        | `boolean`: whether it starts drawing                                   | `true`            |
| `onPreviews`       | `(controller) => void`                                                 | none              |

| `EditorPreview` field | Type                                                                         | Meaning                                     |
| --------------------- | ---------------------------------------------------------------------------- | ------------------------------------------- |
| `range`               | `{ start, end }`: offsets of the text                                        | The text it belongs to; the hover covers it |
| `type`                | a key of `types`                                                             | Its range's style; `"default"` if not given |
| `placement`           | `PreviewPlacement`: `"before"`, `"after"`, `"range"`, `"lineEnd"`, `"above"` | Where it is drawn; `"before"` if not given  |
| `image`               | `{ svg }` or `{ png }`                                                       | A picture, fitted to the line               |
| `color`               | `#rrggbb`, `#rrggbbaa`, a theme colour, `light-dark(a, b)`                   | A square of it                              |
| `text`, `fontFamily`  | `string`                                                                     | Characters, in an installed font            |
| `hover`               | `string`: text, or HTML starting with `<html>`                               | Shown when the pointer rests on `range`     |
| `renderOptions`       | `PreviewStyle`                                                               | Merged over its type's style                |

A `PreviewStyle` is `addHighlighters`' style: `background`, `gutterColor`, `stripeColor` (a mark in the error stripe),
`gutterIcon` (`"AllIcons.…"` or a picture), `tooltip` and `layer`

`EditorPreviewsController`: `enabled` (off clears every editor and stops drawing), `refresh(document?)`,
`clear(document?)` (until the next refresh), `previewsOf(document)` (a promise of what `find` answers now) and `types`
(the styles by name)

```ts
// entrypoints/todos.previews.ts
import { defineEditorPreviews } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

import { keepTodoPreviews } from "./toggle-todos.action.ts";

export const previews = defineEditorPreviews({
  filePatterns: ["*.md"],
  types: { todo: { background: "light-dark(#ffaa0022, #ffaa0033)", stripeColor: "#ffaa00" } },
  find: ({ text }) =>
    matchRanges({ text, pattern: /TODO.*$/mu }).map(({ start, end }) => ({
      range: { start, end },
      type: "todo" as const,
      placement: "range" as const,
      hover: "Still to do"
    })),
  onPreviews: keepTodoPreviews // toggle-todos.action.ts keeps it, and its action flips `enabled`
});
```

Compared with VS Code's `defineEditorPreviews`: files are named by `filePatterns` like every other provider here, a
range is offsets rather than a `Range`, a type is a highlighter style rather than `DecorationRenderOptions`, and
`find` gets no editors or visible ranges, as the host asks per document. The IDE adds `lineEnd` and `above`
placements, gutter icons and error stripe marks, and colours that follow the theme by themselves

## Cosmetics

A table from a glob on the file name (`*`, `?`, `{a,b}`; no folders) to what the IDE shows; the first match wins. The
build writes the table for the host, so nothing runs in Node while the IDE paints, and a plugin whose `activeWhen`
does not hold in a project changes nothing there

```ts
// toy.icons.ts
export const icons = defineFileIcons({ "*.toy": "icons/toy.svg", "Dockerfile*": "AllIcons.FileTypes.Text" });
// tests.tabs.ts
export const tabs = defineEditorTabs({ "*.test.*": "#2e7d32", "*.gen.*": { color: "#8d6e63", tooltip: "Generated" } });
// tests.badges.ts
export const badges = defineProjectBadges({ "*.test.*": "test", generated: { text: "gen", color: "#8d6e63" } });
```

- **Icons** (`FileIconProvider`): an `AllIcons.` name or an `.svg` or `.png` file of the project, copied into the
  plugin; a `name_dark.svg` beside the file is used in dark themes. Tool window and action `icon` take the same values
- **Tabs** (`EditorTabColorProvider`, `EditorTabTitleProvider`): a colour alone (`#rrggbb` or `#rrggbbaa`) is the
  background of the tab, which the project view uses for the file too; `tooltip` replaces the tab's tooltip
- A tab or badge colour may be `light-dark(#light, #dark)`, which follows the IDE's theme
- **Badges** (`ProjectViewNodeDecorator`): a text after the name, optionally coloured; folders match as well
- Gutter icons and the colours of line markers are options of `addHighlighters` (above)
- A `Notification` takes `icon` (an `AllIcons.` name or an `.svg` or `.png` file of `public/`), `actions` and
  `requireInteraction: true`, which puts it in a sticky balloon group the plugin declares; import `Notification` from
  `intellij-svelte/web-apis` to have `actions` typed (the global one is the browser's type)

Not covered, because the platform keeps it out of reach of a data table: a title of the tab computed from the file
(`getEditorTabTitle`), icons chosen by file type or content

`examples/cosmetics` uses each

## Testing

`intellij-svelte/testing` needs no test runner

```ts
const ide = await createFakeIde({
  toolWindows: { Todo },
  actions: { "com.acme.todo.add": run },
  documents: { "/a.md": "hi" }
});
await ide.openSurface("Todo"); // as the host does when the tool window opens
await ide.performAction("com.acme.todo.add", { path: "/a.md" });
ide.answer(MessageType.LIST_FONTS, () => ["Fira Code"]); // answers a call the plugin makes
await ide.stop();
```

| Member                                           | What it is                                                                                   |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `commits`, `ops`, `messages`, `sent(type)`       | What the plugin drew and sent, in order                                                      |
| `files`                                          | The documents the IDE holds; `readDocument` and `applyEdits` (with the version guard) work   |
| `openSurface`, `closeSurface`, `fireEvent`       | The host's side of tool windows and component events                                         |
| `performAction`, `changeDocument`, `closeEditor` | An action run, a file typed in, an editor closed                                             |
| `host`                                           | The IDE's end of the link, for anything else: `host.sendMessage(...)`, `host.onMessage(...)` |

`runProvider({ kind, provider, document })` asks one provider over the real message and schema; `document` is `{ text }`
and optionally `path`, `languageId`, `version` and `offset` (the end of the text by default)

## Themes

`<name>.theme.ts` writes a theme in TypeScript; the build writes the `.theme.json`, the editor colour scheme `.xml` and the `plugin.xml` lines (`themeProvider`, `bundledColorScheme`)

```ts
export const theme = defineTheme({
  name: "Dusk", // no isDark: makes "Dusk Light" and "Dusk Dark"
  colors: { accent: "light-dark(#3574f0, #548af7)" },
  ui: { "Button.default.startBackground": "accent", "ProgressBar.progressColor": "accent" },
  editorScheme: { attributes: { DEFAULT_KEYWORD: { foreground: "accent", fontStyle: FontStyle.BOLD } } }
});
```

| Option                 | What it is                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                 | Required. What the IDE shows                                                                                                                                                                                                                   |
| `id`                   | The id the IDE remembers the choice by, or `{ light, dark }`; set it before renaming a published theme's file                                                                                                                                  |
| `isDark`               | `true` or `false` makes one theme; left out, a light and a dark theme, each taking its side of every `light-dark(#light, #dark)`                                                                                                               |
| `parent`               | A `ThemeParent` (`ThemeParent.DARCULA`, `ThemeParent.ISLANDS_DARK`...), or `{ light, dark }`. With an Islands parent, `Island.borderColor` follows `ToolWindow.background`                                                                     |
| `colors`               | Named colours (`#rrggbb`, `#rrggbbaa` or a `light-dark` pair) that `ui` and `editorScheme` use by name                                                                                                                                         |
| `ui`                   | The IDE's components: every key the IDE documents (buttons, progress bars, tool windows...), with its description as the hint; `"*"` sets all components                                                                                       |
| `editorScheme`         | `{ colors, attributes }`: the editor's named colours and text attributes (`foreground`, `background`, `fontStyle`, one `effects`, `errorStripe`, `inheritsFrom`) . Or an `.icls`/`.xml` file exported from the IDE, alone or `{ light, dark }` |
| `background`           | `{ image, opacity? }`: a picture of the project behind the editor and tool windows; `opacity` is 1 to 100 (15 when left out)                                                                                                                   |
| `emptyFrameBackground` | The same, for the frame with no file open                                                                                                                                                                                                      |
| `bevel`                | `{ size, width?, buttonPadding?, inputPadding? }`: buttons and inputs with the top-left and bottom-right corners cut, as CSS `corner-shape: bevel`, outlined in the theme's border colours                                                     |
| `undocumented`         | `{ ui?, editorColors?, editorAttributes? }`: keys the IDE reads but no file of it lists (Swing's own such as `Button.foreground`, or built at run time such as `Popup.Border.color`); not checked, so a typo there fails silently              |
| `iconColors`           | The IDE's icons recoloured, by palette name or default colour: `{ \"Actions.Red\": \"accent\" }`                                                                                                                                               |
| `icons`                | Icons replaced, by path: `{ \"/actions/compile.svg\": \"icons/factory.svg\" }`, the new one an `.svg` of the project                                                                                                                           |

The keys come from the IDE the plugin builds for (`IntelliJPlatform.themeMetadata.json` and the bundled themes, `DefaultColorSchemesManager.xml`), cached per build in `~/.intellij-svelte/themes`; `bun run gen:theme --ide <IDE folder>` regenerates the typings. A wrong key or colour fails `tsrs` and the build, naming the file and the key

Under `dev` an edit of a theme applies live: the running IDE reads it again and, if that theme is on screen, repaints with the new version; nothing is reloaded. Choose the theme once in the sandbox's settings

### A theme in CSS

`<name>.theme.svelte` writes the look as CSS in `<style lang="postcss">` (that `lang` keeps `svelte-check` from calling the IDE's keys unknown); the module script holds `defineTheme` with the name and the other options

```svelte
<script lang="ts" module>
  export const theme = defineTheme({ name: "Dusk" });
</script>

<style lang="postcss">
  :root { --accent: light-dark(#3574f0, #548af7); background-image: url("images/hills.png"); opacity: 0.15; }
  ToolWindow { background: var(--accent); }
  ::editor(DEFAULT_KEYWORD) { color: var(--accent); font-weight: bold; }
</style>
```

| Selector         | What it styles                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `:root`          | `--name` is a palette colour; `background-image` and `opacity` the picture behind the windows                                            |
| `Button.default` | A component: each property is added to the selector, as in `Button.default.startBackground`                                              |
| `*`              | Every component                                                                                                                          |
| `::editor`       | The editor's named colours                                                                                                               |
| `::editor(KEY)`  | A text attribute: `color`, `background-color`, `font-weight`, `font-style`, `text-decoration`, `outline`, `--error-stripe`, `--inherits` |
| `::empty-frame`  | `background-image` and `opacity` of the frame with no file open                                                                          |

Any `ui` value may be `{ light, dark }`, a palette colour may be given for one side only (`{ dark: "#00e5ff" }`), and an editor colour may be `"none"`: the key stays with no colour, so the scheme stops inheriting it (selected code keeps its syntax colours)

JetBrains recommends that a theme plugin holds themes only. See [theme structure](https://plugins.jetbrains.com/docs/intellij/theme-structure.html), [customizing](https://plugins.jetbrains.com/docs/intellij/themes-customize.html) and [Islands](https://plugins.jetbrains.com/docs/intellij/supporting-islands-theme.html)

## Declarative contributions

What a plugin says with no code goes in the config, typed from the IDE's own metadata: the editor lists the
extension points, their attributes and the values an attribute takes, and the build checks them

```ts
export const config = defineConfig({
  manifest: { ... },
  resources: ["themes", { from: "keys/Mine.xml", to: "keymaps/Mine.xml" }],
  declarative: {
    extensions: {
      "com.intellij.themeProvider": [{ id: "com.example.dusk", path: "/themes/dusk.theme.json" }],
      "com.intellij.bundledKeymap": [{ file: "Mine.xml" }]
    }
  }
});
```

| Key                                                                                                              | What it writes                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resources`                                                                                                      | Files and folders of the project, copied into the plugin's resources (`to` left out: the same path)                                                                                |
| `declarative.extensions`                                                                                         | Extensions of the 58 extension points that need no class: themes, colour schemes, keymaps, live and file templates, registry keys, notification groups, web-types...               |
| `declarative.depends`                                                                                            | A plugin id (`"com.intellij.modules.json"`) or `{ plugin, isOptional?, extensions?, configFile? }`; the `extensions` of an optional dependency go to a descriptor the build writes |
| `declarative.applicationListeners`, `projectListeners`                                                           | `<listener topic class>`                                                                                                                                                           |
| `declarative.extensionPoints`                                                                                    | Extension points of the plugin's own                                                                                                                                               |
| `declarative.resourceBundle`, `changeNotes`, `url`, `incompatibleWith`, `productDescriptor`, `isRestartRequired` | The element or root attribute of that name                                                                                                                                         |

Actions, groups and shortcuts stay with the `action` entrypoints
The types come from `src/manifest/generated`, written by `bun run gen:manifest --ide <IDE folder>` from the metadata
model of that IDE (`intellij-svelte metadata --ide <IDE folder>` prints its census); a plugin's build never runs either

## Languages without code

A language is data in the config; `{ id, fileExtensions }` alone is a whole one

```ts
languages: [
  {
    id: "Toy",
    fileExtensions: ["toy"],
    lineComment: "#",
    textMateGrammar: "syntaxes/toy.tmLanguage.json",
    lsp: { command: "toy-language-server", args: ["--stdio"] }
  }
];
```

| Key                                 | Default                           | What it gives                                                                                                               |
| ----------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `id`, `fileExtensions`, `fileNames` |                                   | The language and its file type                                                                                              |
| `displayName`, `icon`               | the id, no icon                   | The name and the SVG the IDE shows                                                                                          |
| `lineComment`, `blockComment`       | none                              | Comment with Ctrl+/, and comments highlighted                                                                               |
| `bracePairs`, `quotePairs`          | `()` `[]` `{}`, `"` `'`           | Brace matching, pairs closed as they are typed                                                                              |
| `textMateGrammar`                   | made from the comments and quotes | Highlighting from a `.tmLanguage.json`, a `.tmLanguage` or a bundle folder                                                  |
| `lsp`                               | none                              | A language server: `command` (installed) or `nodeModule` (a script the plugin ships, run with Node), `args`, `filePatterns` |

The build generates the classes that only carry data and ships the grammar as a TextMate bundle, which the IDE's
TextMate plugin reads for highlighting, comments and brackets
A language server runs in the IDEs that have the LSP API (the commercial ones); elsewhere the plugin loads without it
`examples/language-data` is a language, a theme, a live template and a keymap with no code

## Extension shims

`<name>.extension.ts` implements any extension point of the IDE in TypeScript. `export const extension` is one
`defineExtension(...)` or an array of them (ids: the file's name, `<name>-1`, `<name>-2`, or `options.id`)

```ts
import { defineExtension } from "intellij-svelte/entrypoints";

export const extension = defineExtension("com.intellij.checkinHandlerFactory", {
  beforeCheckin: ({ commitMessage }) => (/\bwip\b/iu.test(commitMessage) ? "The commit says WIP" : null)
});
```

```ts
function defineExtension<Name extends PointName>(
  point: Name, // every point an extension can be written for, completed from the IDE's metadata
  implementation: ExtensionImplementation<Name>, // the base type's methods: abstract ones required
  options?: { id?: string; attributes?: Attributes<Name>; waits?: { [method]?: WaitOverride }; needs?: "index"[] }
): ExtensionDefinition<Name>;

type WaitOverride = { wait?: "wait-cancellable" | "wait-edt-bounded" | "cached"; timeoutMs?: number };
```

- A method is `(...args) => result | Promise<result>`; a method with no parameters may be the value itself
  (`getId: "my.widget"`), which the build writes into the class, so the platform gets it at once
- Strings, numbers, booleans, enums (by name), lists and `Map`s cross by value; every other object of the IDE is a
  live `Handle<"its.class">`: `await element.getText()`, typed as in `bridge/types`, passed to any bridge call, and let
  go of once nothing holds it. A `Project` also has `name` and `basePath`, a `VirtualFile` `name` and `path`
- A method that returns an object, an array, a set or a map answers handles (`IdeObject<"its.class">`): one it was
  passed, or one a bridge call made. A collection it must fill arrives as an `OutCollection` with `add`
- While the IDE waits for the answer, calls on those objects run on the waiting thread, under its locks. Under a read
  lock nothing can be written: answer first, then write
- A `void` method is told and not waited for, unless it takes a holder, sink, collector or other object it fills
- The IDE calls an extension in a project that has no index too (while it indexes, or where it never does), unless the
  options say `needs: ["index"]`: see [What a project may lack](docs/capabilities-and-projects.md)
- `attributes` fills the other XML attributes of a point's element (a tool window's `id`); the class attribute is the build's
- Only methods the file gives are overridden; a mistake fails the build naming the file, the point and the fix: an
  unknown point lists the nearest names, an `@ApiStatus.Internal` point needs `extensions: { allowInternal: true }`,
  a `@NonExtendable` one is refused, and a method that cannot be answered names what to use instead
- `bun run gen:extensions -- [--ide <IDE>] [--check]` writes `src/extensions/generated/extension-points.ts` from the model;
  `bun run test:extensions --ide <IDE>` generates a sample of the IDE's own points and has Gradle compile them

### How a method waits

The table is filled from the signature, then refined by `tooling/crates/toolchain/src/extensions/policy/table.rs`, then by `options.waits`

| Policy             | When                                  | What happens                                                                                     |
| ------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `notify`           | `void` method                         | Returns at once; Node gets an event                                                              |
| `suspend`          | Kotlin `suspend` method               | Suspends until Node answers; nothing blocks                                                      |
| `wait-cancellable` | any other method (default)            | Polls for the answer, gives up when the progress is cancelled; on the UI thread bounded to 50 ms |
| `wait-edt-bounded` | UI-thread methods, by table or option | Waits `timeoutMs` (default 50) whatever the thread                                               |
| `cached`           | read over and over on the UI thread   | Answers the last answer and asks again behind it, at most once a second                          |
| constant           | a value instead of a function         | Written into the class                                                                           |
| `unsupported`      | the answer is an object of the IDE    | Build error naming the substitute                                                                |

When Node is late, throws or answers what the method's shape does not accept, the method answers its default (`false`,
`0`, `""`, an empty list, `null`, or the table's `defaultAnswer`), and the first failure of the extension goes to the IDE
log once; the platform never sees an error. Extensions are looked up by id on every call, so a development run that loads
them again replaces them

### Points that work

<!-- api:catalog -->

| Point                                                 | Status            | Notes                                                                                                                     |
| ----------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `com.intellij.postStartupActivity`                    | works             | execute(project) is a suspend method: Node is awaited, nothing blocks                                                     |
| `com.intellij.backgroundPostStartupActivity`          | works             | the same, after the IDE is idle                                                                                           |
| `com.intellij.editorFactoryListener`                  | works             | editorCreated and editorReleased notify Node; the event arrives as a handle                                               |
| `com.intellij.spellchecker.bundledDictionaryProvider` | works             | getBundledDictionaries answers a list of strings                                                                          |
| `com.intellij.toolWindow`                             | works with policy | shouldBeAvailable and isApplicable are cached; createToolWindowContent notifies; `id` is an attribute                     |
| `com.intellij.statusBarWidgetFactory`                 | works with policy | an adapter builds a text widget: give getId, getDisplayName and widgetText(project), cached and refreshed every 2 s       |
| `com.intellij.checkinHandlerFactory`                  | works with policy | an adapter builds the handler: beforeCheckin(commit) answers the reason to stop a commit, waited for 2 s on the UI thread |
| `com.intellij.errorHandler`                           | works with policy | submit waits cancellably and answers a boolean; the callback it is given is a handle until the bridge can call it         |
| `com.intellij.fileEditorProvider`                     | works with policy | createEditor is waited for and answers a handle of a FileEditor, which the bridge makes                                   |
| `com.intellij.configurationType`                      | works with policy | getIcon and getConfigurationFactories are waited for and answer handles of objects the bridge makes                       |
| `com.intellij.fileBasedIndex`                         | refused           | indexers run on indexing threads over every file: keep the index in Node behind a language server                         |
| `com.intellij.typedHandler`                           | refused           | called on every keystroke: use the `languages` data shims for pairs and quotes                                            |
| `com.intellij.iconProvider`                           | refused           | painting never crosses to Node: use SVG or PNG icons                                                                      |

<!-- /api:catalog -->

Refused up front, by their base type: lexers, parsers, syntax highlighters, annotators and inspections (use
`<name>.diagnostics.ts`), per-keystroke handlers, icon and cell renderers, formatting models, goto contributors and
weighers. Also refused: points that are only XML
attributes (use `declarative`), and a base type with an abstract method that returns an object of the IDE and has no adapter
`bun run test:extensions` compiles a sample of the accepted points (40 by default)

### Points of other bundled plugins

A point of any plugin the IDE bundles (JavaScript, Markdown, Git, CSS and so on) works the same way, and needs no
config: the build compiles the class against that plugin and registers it in a descriptor behind an optional
dependency on it, so the plugin still installs where it is missing. A plugin `declarative.depends` requires gets the
registration in `plugin.xml` itself

```ts
export const extension = defineExtension("org.intellij.markdown.frontMatterFoldingPolicy", {
  isFoldable: () => true
});
```

### Limits

- A `val isX` of a Kotlin type cannot be told from `fun isX()` by the model: `KOTLIN_PROPERTY_MEMBERS` lists the known
  properties, and a build that fails with "overrides nothing" on an `isX` means one more entry
- A call that waits is not cancelled in Node when the platform gives up; its answer is dropped
- Handles of notifications stay until the app session ends; the bridge's table will own them (`ExtensionMarshal` takes
  the table as a constructor argument, which is the whole reconciliation)
- A dev server picks up an edit to a method at once, but a new method, point or constant needs the build to write the
  class again

## The reflective bridge

`import { bridge, currentProject, currentApplication, javaClass } from "intellij-svelte/bridge"`; the typed classes are
`import { Project, FileEditorManager, ... } from "intellij-svelte/bridge/types"` (one module each, `intellij-svelte/bridge/types/<package path>/<Class>` too)

```ts
bridge.call<Result>(spec: CallSpec): Promise<Result>
// spec: { kind: "root" | "static" | "method" | "new" | "getField" | "setField", class?, member?, target?, args?, descriptor?, thread?, signal? }
bridge.batch<Shape>(record: (b: BatchBuilder) => Shape, options?: { signal? }): Promise<Resolved<Shape>>
bridge.subscribe<Events>(topic: Topic<Events>, listener: Partial<Events>): Promise<() => void>
bridge.on<Handle>(handle: Handle, thread: ThreadDirective): Handle // the same object, its calls on that thread
bridge.release(handle): void
currentProject(): Promise<Project>; currentApplication(): Promise<Application>
isJavaObject(value): value is JavaObject; javaClassName(handle): string | undefined
```

- **Values.** `number`, `string`, `boolean`, `null`, arrays, `Map`s and plain objects cross by value; an enum is its constant's name;
  numbers must be whole and fit the parameter (a `long` is exact up to 2^53); any other object is a **handle** (`JavaObject`),
  typed by its class when the typings have it, whose methods are calls. A function cannot be sent: use `bridge.subscribe`
- **Overloads.** The host finds the member by exact JVM descriptor when `descriptor` is given (the generated statics give it
  whenever the argument count decides); otherwise by name and arity, then by what the arguments fit, then the most specific
  (`String` over `CharSequence`); when two still fit (`abs(int)` and `abs(long)`) the error lists the descriptors to pick from
- **Threads.** `thread: "edt" | "readAction" | "writeCommand" | "background"` per call. When it is left out the host uses what
  the member's own `@RequiresEdt`, `@RequiresReadLock`, `@RequiresWriteLock` and `@RequiresBackgroundThread` say (when the
  platform keeps them at run time), the UI thread for Swing and the IDE's UI packages, else a background thread (cancellable).
  `writeCommand` is one undoable command. A call that fails for lack of the lock says which `thread` to pass
- **Batch.** Calls are recorded, not made: `b(Class).staticMethod(...)`, `b.of(handle).method(...)`, `b.call({...})`,
  `b.project()`; a recorded result has the methods of its value, so calls chain, and a result may be an argument. Only what the
  function returns comes back. A call that fails ends the batch (`call 3 of 5: ...`); calls on one thread share one hop
- **Listeners.** `bridge.subscribe` connects to the topic's message bus and delivers each call, in order, with a snapshot of its
  arguments (objects as handles that live until released or collected). Delivery is asynchronous: a listener method that must
  return something (a `boolean` question) answers `false`, `0` or `null` to the IDE; only an interface that is not
  `@NonExtendable` or final can be listened to. Everything stops when the plugin does
- **Cancellation.** `signal` on `call` and `batch`: the host stops a call that has not begun and interrupts one that blocks
- **Policy.** `@ApiStatus.Internal` (the member or its class) and `@OverrideOnly` members are refused with the way to opt in,
  `bridge: { allowInternal: true }` in `intellij-svelte.config.ts`; the host reads the annotations from the class files, since
  the JVM does not keep them. A constructor of an abstract class is refused. Errors carry the Java exception's class, its message and the member
- **Typings.** `bun run gen:bridge --ide <IDE folder>` rewrites `src/bridge/generated` from the IDE's metadata model for the
  packages in `tooling/crates/toolchain/src/bridge/curated.rs` (members hidden when `@Internal` or `OverrideOnly`, marked when deprecated);
  `bridge: { classes: ["com.example.Foo"] }` in the plugin's config writes typings for exactly those classes into
  `<outDir>/bridge/` at build (import `./.intellij-svelte/bridge/index.ts`). A class the model lacks (it holds the classes the
  extension points reach, so services like `ProjectRootManager` and `ApplicationManager` are not in it) is called with
  `bridge.call` and typed by hand

## Java and Kotlin libraries

The last resort, for what no API here reaches. A `java/` folder with `.java` or `.kt` files compiles into the plugin with
no config. `java` in `intellij-svelte.config.ts` adds more (every key optional):

| Key            | Value                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `dependencies` | Maven coordinates, `group:artifact:version[:classifier]`; no `+`, ranges, `latest.*`, snapshot |
| `jars`         | jar files, relative to the project; two may not share a file name                              |
| `sources`      | a folder of `.java` and `.kt` files, `java` by default                                         |
| `repositories` | Maven repository URLs beyond Maven Central                                                     |

- **Packaging.** The jars go into the zip's `lib/` (your sources as `user-code.jar`), with what the dependencies bring,
  except the Kotlin standard library and coroutines, which are the IDE's. Sources compile against the IDE and
  the plugins of `declarative.depends`
- **Calling.** As any class: `bridge.call`, `bridge.batch`, or the typed statics. `prepare`, `build` and `dev` write
  `<outDir>/java/index.ts` for the public classes of `sources`, `jars` and the named `dependencies`; they need `--ide`
- **Dev.** Every edit of `java`, of a source or of a local jar applies at the next call. The jars are kept out of the
  plugin's `lib/` and loaded by a class loader of their own, replaced whole, so any change of shape works. Static state
  starts over; handles made before keep their old class, and passing one to a new method fails to match. A build that
  fails is printed and the previous code keeps running
- **Registering classes.** `java/plugin.xml` holds `<extensions>`, `<extensionPoints>`, `<actions>`,
  `<applicationListeners>` and `<projectListeners>`, written as the IntelliJ Platform SDK writes them. In `dev` the host
  registers them itself and again on every edit, services included
- **Other plugins.** `declarative.depends` takes bundled and Marketplace ids; a Marketplace one is the newest the IDE
  accepts, or `{ plugin, version }`. One added while `dev` runs is loaded into the running IDE
- **Implementing interfaces.** `bridge.implement(className, functionOrMethods)` passes TypeScript where a call takes a
  `Runnable`, a `Processor` or a listener; the IDE waits for the answer. A class to subclass goes in `java/`
- **Limits.** Enums cross as names

```ts
const printable = bridge.implement("java.lang.Runnable", () => console.error("ran"));
await bridge.call({ kind: "static", class: "com.avi12.demo.Runner", member: "run", args: [printable] });
```

## Closed sets (`intellij-svelte/enums`)

Wherever an option, a prop or a call takes only a set of values, its type is exactly that set, so the editor offers
the members and refuses anything else, and the set is exported from `intellij-svelte/enums` under one name for the
value and the type (an `as const` object and its union, as the repository writes every closed set). A set the
IntelliJ Platform names keeps its names: the set is called after the platform's class and its members after the
platform's constants

```ts
import { defineToolWindow } from "intellij-svelte/entrypoints";
import { ToolWindowAnchor } from "intellij-svelte/enums";

export const toolWindow = defineToolWindow({ anchor: ToolWindowAnchor.LEFT }); // the same value as "left"
```

| Set                                     | What it is in the IntelliJ Platform                                | Taken by                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `ToolWindowAnchor`                      | `anchor` of `toolWindow`                                           | `defineToolWindow({ anchor })`                                                              |
| `SettingsParent`                        | `parentId` of a configurable                                       | `defineSettingsPage({ parent })`                                                            |
| `ActionGroup`                           | the group ids of `PlatformActions.xml`                             | `defineAction({ group })`, `parent` of `actionGroups`                                       |
| `GroupAnchor`                           | `anchor` of `add-to-group`                                         | `anchor` of `actionGroups`                                                                  |
| `ActionPlace`                           | `ActionPlaces`                                                     | `context.place` of an action's `run` (other places can appear)                              |
| `StatusBarAnchor`, `StatusBarPosition`  | the built-in widgets the `order` of `statusBarWidgetFactory` names | `defineStatusBarWidget({ anchor, position })`                                               |
| `DiagnosticSeverity`                    | the inspection `level`                                             | `defineDiagnostics({ level })`, `severity` of a diagnostic                                  |
| `ThemeParent`                           | the ids of the IDE's themes                                        | `defineTheme({ parent })`                                                                   |
| `FontStyle`                             | `fontType` of `TextAttributes` (`Font.PLAIN`, `BOLD`, `ITALIC`)    | `fontStyle` of a theme's text attributes                                                    |
| `HighlighterLayer`, `LineStatus`        | `HighlighterLayer`, the editor's change markers                    | `addHighlighters({ style: { layer } })`, `lineStatus`                                       |
| `ProgressLocation`                      | a background or a modal `Task`                                     | `withProgress({ location })`                                                                |
| `NotificationType`                      | `NotificationType`                                                 | `new Notification(title, { type })`                                                         |
| `MessageIcon`                           | the icons of `Messages`                                            | the host's `showMessage` message                                                            |
| `ThreadDirective`                       | the EDT, read and write actions, a background thread               | `thread` of a bridge call                                                                   |
| `ExtensionOs`                           | `ExtensionDescriptor.Os`                                           | `os` of `declarative.extensions` and listeners                                              |
| `ExtensionPointArea`                    | `area` of `<extensionPoint>`                                       | `area` of `declarative.extensionPoints`                                                     |
| `NotificationGroupDisplayType` and more | each Java enum an attribute of a typed extension point takes       | that attribute in `declarative.extensions`                                                  |
| The package's own                       | `FixScope`, `ProviderKind`, `StorageScope`, `ThemeColorKey`        | a fix's `scope`, `refreshProviders(kind)`, `defineSettings({ scope })`, `readThemeColors()` |

The enums of the typed extension points are generated with the rest of the typed manifest by `bun run gen:manifest`
into `src/manifest/generated/enums.ts`, one per Java enum, named after it (a nested one after its bean too:
`NotificationGroupEP.DisplayType` is `NotificationGroupDisplayType`); a constant keeps its Java spelling as the value
and is upper case as the member (`PolySymbolReferenceProblemKind.DEPRECATED_SYMBOL` is `"DeprecatedSymbol"`)

The entry only re-exports, so a plugin bundles the sets it imports and nothing more, and `import type` costs nothing;
the same sets are still exported beside the calls that take them (`ToolWindowAnchor` from `intellij-svelte/entrypoints`,
`HighlighterLayer` from `intellij-svelte/ide`)

## Internationalization (`intellij-svelte/i18n`)

Messages work as in a Chrome extension (`chrome.i18n`), so the catalogs, `getMessage` and `__MSG_name__` are the ones a web developer already knows.

```text
_locales/en/messages.json     the default locale (config: i18n.defaultLocale)
_locales/he/messages.json     { "greeting": { "message": "שלום, $NAME$", "placeholders": { "name": { "content": "$1" } } } }
```

```ts
// intellij-svelte.config.ts
i18n: {
  defaultLocale: "en";
} // dir "_locales", bundle "messages.PluginBundle"

// anywhere (Svelte or TypeScript), typed by the default catalog
import { i18n } from "intellij-svelte/i18n";
i18n.getMessage("greeting", "Avi"); // "Hello, Avi"; "" for a missing name, as in Chrome
```

| API                                                                                                          | What it does                                                                                                   |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `i18n.getMessage(name, substitutions?)`                                                                      | `$name$` placeholders, `$1`..`$9` from a string or a list, `$$` is a dollar sign                               |
| `i18n.getUILanguage()`                                                                                       | The IDE's language as a BCP 47 tag (`he`, `en-US`); it follows the IDE (`environmentChanged` carries `locale`) |
| `i18n.getAcceptLanguages()`                                                                                  | The UI language, then what it falls back to                                                                    |
| `i18n.detectLanguage(text)`                                                                                  | `{ isReliable, languages: [{ language, percentage }] }` by script and common words (a heuristic, not a model)  |
| `i18n.onLanguageChanged(listener)`                                                                           | Calls back when the host reports another language                                                              |
| `@@ui_locale`, `@@bidi_dir`, `@@bidi_reversed_dir`, `@@bidi_start_edge`, `@@bidi_end_edge`, `@@extension_id` | Predefined messages: use `@@bidi_dir` for a view's `dir`                                                       |
| `defineI18n({ catalogs, defaultLocale })`                                                                    | A separate instance (tests, libraries) with the same methods and `getMessageIn({ name, locale })`              |

- **Fallback**: per message, not per locale: a name missing from `he` is read from `he`'s parents and then from the
  default locale (the developer's own text), and a language with no catalog gets the default's. `i18n.getDefaultMessage(name)`
  reads the default locale whatever the IDE's language; a tool window is registered under its default-locale title, so
  `__MSG_name__` as a `toolWindows` key resolves the same way as in `plugin.xml`. The locale is the IDE's; a language
  change applies after the IDE restarts
- **Lookup order** is `xx_YY`, then `xx`, then the default locale, as Chrome does; names are matched without case, a `$0` or a `$name` with no closing `$` stays as written, and more than nine substitutions give an empty string
- **Same as the others**: `src/i18n/conformance.cases.ts` is the same file in `vscode-svelte` and `winui-svelte`, and each runs it over its own `chrome.i18n`, so the three agree on substitution, fallback and the `@@` names
- **Typed names**: declare `interface Register { messages: typeof import("./_locales/en/messages.json") }` in a `declare module "intellij-svelte/i18n"` block (like `Register` of `entrypoints`) and a wrong name fails `tsrs`. The build installs the catalogs for you: nothing to call.
- **Manifest strings**: write `__MSG_name__` in an action's or group's `text` and `description`, a settings page's `title`, a tool window's `title`, and the build moves it into the IDE's own mechanism: `messages/PluginBundle.properties` (default) and `PluginBundle_he.properties`, a `<resource-bundle>`, the keys `action.<id>.text`, `group.<id>.text` and `toolwindow.stripe.<title>`, and `key="name"` on a settings page. Any other `__MSG_name__` in `plugin.xml` becomes the default locale's text. A name missing from the default catalog stops the build and names it.
- **Checks**: the build fails when a locale lacks a name the default has, has one it does not, or uses a `$n` slot the default does not (a locale may leave one out).
- **Dev**: the `_locales` folder is watched; an edit regenerates the host project, the `.properties` apply as every resource does, and the entry module re-runs `i18n.configure` through the usual hot path. The language itself changes only with the IDE (Settings, Appearance, Language and Region; the IDE restarts for it), and `environmentChanged` carries it on connect.
- **Plurals and numbers**: Chrome has none, so write two names (`items_one`, `items_other`) and pick with `Intl.PluralRules`; format dates, numbers and relative times with `Intl` and `i18n.getUILanguage()`.
- **Wire**: `environmentChanged` gained `locale`, so `PROTOCOL_VERSION` is 14.

<!-- api:reference -->

## Reference `intellij-svelte/entrypoints`

### `ActionGroup`

enum. The groups of the IDE an action or a group of the plugin can be put in without saying so in the config: the group ids of `PlatformActions.xml`, as `add-to-group` names them. One of `ActionGroup`'s values.

```ts
const ActionGroup = {
  MAIN_MENU: "MainMenu",
  FILE_MENU: "FileMenu",
  EDIT_MENU: "EditMenu",
  VIEW_MENU: "ViewMenu",
  NAVIGATE_MENU: "GoToMenu",
  CODE_MENU: "CodeMenu",
  REFACTOR_MENU: "RefactoringMenu",
  TOOLS_MENU: "ToolsMenu",
  WINDOW_MENU: "WindowMenu",
  HELP_MENU: "HelpMenu",
  EDITOR_POPUP_MENU: "EditorPopupMenu",
  EDITOR_TAB_POPUP_MENU: "EditorTabPopupMenu",
  PROJECT_VIEW_POPUP_MENU: "ProjectViewPopupMenu",
  NEW_GROUP: "NewGroup",
  GENERATE_GROUP: "GenerateGroup",
  MAIN_TOOLBAR: "MainToolbarRight",
  MAIN_TOOLBAR_LEFT: "MainToolbarLeft",
  MAIN_TOOLBAR_CENTER: "MainToolbarCenter"
} as const;
```

### `ActionGroupId`

type. A group an action can be put in: any string until the plugin registers its config, then only the groups that exist.

```ts
type ActionGroupId = [RegisteredConfig] extends [never]
  ? ActionGroup | (string & Record<never, never>)
  : ActionGroup | OwnGroupId | ExternalGroupId;
```

### `ActionGroupOptions`

type. A group of the plugin as the config writes it, before the defaults are filled in.

```ts
type ActionGroupOptions = {
  id: string; // The `id` of the group.
  text: string; // The `text` of the group, as the menu shows it.
  parent?: string; // The `group-id` of the group this one is added to: an `ActionGroup`, or any other group's id (Tools menu when left out). (default: ActionGroup.TOOLS_MENU)
  isPopup?: boolean; // The `popup` attribute: the group is a submenu rather than an inline section. (default: true)
  anchor?: "first" | "last"; // Where in `parent` the group goes (`last` when left out). (default: GroupAnchor.LAST)
};
```

### `ActionHandler`

type. What an action runs: it is given where the user was, and may be asynchronous.

```ts
type ActionHandler = (context: ActionContext) => void | Promise<void>;
```

### `ActionIcon`

type. An action's icon as a plugin writes it: `"AllIcons.Actions.Refresh"`, `"icons/sync.svg"`, `{ glyph: ... }`.

```ts
type ActionIcon =
  | string
  | { svg: string }
  | { png: string }
  | {
      glyph: {
        fontFamily: string;
        codePoint: number;
        fontFile?: string | undefined;
        fontWeight?: number | "bold" | "normal" | undefined;
        fontStyle?: "normal" | "italic" | "oblique" | undefined;
        color?: string | undefined;
        size?: number | undefined;
      };
    }
  | {
      fontFamily: string;
      text: string;
      fontFile?: string | undefined;
      fontWeight?: number | "bold" | "normal" | undefined;
      fontStyle?: "normal" | "italic" | "oblique" | undefined;
      color?: string | undefined;
      size?: number | undefined;
      textDecoration?: "line-through" | "none" | "underline" | undefined;
    }
  | { dataUri: string };
```

### `ActionOptions`

type. The name of before the rename, kept for one minor version.

```ts
type ActionOptions = Omit<CommandOptions, "title" | "menus"> & {
  text: string;
  group?: ActionGroupId | readonly ActionGroupId[];
};
```

### `ActionShortcut`

type. The `shortcut` of an action as an entrypoint writes it.

```ts
type ActionShortcut =
  | string
  | readonly string[]
  | Partial<
      Record<
        | "$default"
        | "Mac OS X 10.5+"
        | "Mac OS X"
        | "macOS System Shortcuts"
        | "Default for XWin"
        | "Default for GNOME"
        | "Default for KDE"
        | "Emacs"
        | "Sublime Text"
        | "Sublime Text (Mac OS X)"
        | "Eclipse"
        | "Eclipse (Mac OS X)"
        | "NetBeans 6.5"
        | "Visual Studio"
        | "Visual Studio OSX"
        | "VSCode"
        | "VSCode OSX",
        string | readonly string[]
      >
    >;
```

### `ActionUpdate`

type. What an action's `update` returns; a part left out keeps what it had.

```ts
type ActionUpdate = {
  isEnabled?: boolean;
  isVisible?: boolean;
  isSelected?: boolean;
  text?: string;
  icon?: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | ...; // An `AllIcons` name, the absolute path of an image file, or a picture (`{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }`, `{ text }`) drawn at the size of an action's icon.
};
```

### `ActionUpdater`

type. How an action looks where it is about to be drawn; nothing keeps what it had.

```ts
type ActionUpdater = (context: ActionContext) => ActionUpdate | void | Promise<ActionUpdate | void>;
```

### `Banner`

interface. The strip above a file's editor.

```ts
interface Banner {
  message: string;
  status?: BannerStatus; // The colour and icon; `info` when left out.
  icon?: IconSource;
  actions?: readonly BannerAction[];
  isDismissible?: boolean; // Shows a close button; a closed banner stays closed until the IDE restarts or its message changes.
}
```

### `BannerAction`

interface. A link at the end of a banner: its text, and what a click does.

```ts
interface BannerAction {
  title: string;
  onClick: () => MaybePromise<unknown>;
}
```

### `BannerOptions`

type. The options of a banner provider as an entrypoint writes them.

```ts
type BannerOptions = {
  filePatterns: string[];
  run: BannerRun;
};
```

### `BannerStatus`

enum. The colour and icon of an editor banner, as `EditorNotificationPanel.Status` of the IntelliJ Platform. One of `BannerStatus`'s values.

```ts
const BannerStatus = {
  INFO: "info",
  SUCCESS: "success",
  WARNING: "warning",
  ERROR: "error",
  PROMO: "promo"
} as const;
```

### `BeforeRunContext`

interface. What a before-run task is told about the run it precedes.

```ts
interface BeforeRunContext {
  configurationName: string;
  projectPath: string | null;
}
```

### `BeforeRunOptions`

type. The options of a before-run task as an entrypoint writes them.

```ts
type BeforeRunOptions = {
  run: BeforeRun;
  name?: string; // The name under "Before launch" in a run configuration; by default the file's name in words.
  isAddedByDefault?: boolean; // Whether every new run configuration lists the task, instead of only those the user adds it to. (default: false)
};
```

### `BUILD_TASK_GROUP`

const. The group of the tasks the IDE's Build Project (Ctrl+F9) runs: give a task `group: "build"` and the Build menu runs it.

```ts
const BUILD_TASK_GROUP: "build";
```

### `BuildDependencyScope`

enum. Where a dependency is used, as the IDE names it. One of `BuildDependencyScope`'s values.

```ts
const BuildDependencyScope = {
  COMPILE: "compile",
  TEST: "test",
  RUNTIME: "runtime",
  PROVIDED: "provided"
} as const;
```

### `BuildProblem`

interface. A compiler error or warning: the Build tool window lists it under its file, and a click opens the line.

```ts
interface BuildProblem {
  message: string; // One line that says what is wrong.
  path: string; // The file, absolute or relative to the project's folder. (default: ".")
  line?: number; // The line and column, from zero.
  column?: number;
  severity?: BuildProblemSeverity; // An error when left out.
  detail?: string; // The whole text of the problem, shown beside the tree.
}
```

### `BuildProblemSeverity`

enum. How bad a problem of a build is. One of `BuildProblemSeverity`'s values.

```ts
const BuildProblemSeverity = {
  ERROR: "error",
  WARNING: "warning",
  INFO: "info"
} as const;
```

### `BuildProject`

type. What `resolve` returns: the project graph the IDE imports.

```ts
type BuildProject = {
  name: string;
  modules: readonly { name: string; path?: string | undefined; contentRoots?: readonly { path: string; sources?: readonly string[] | undefined; tests?: readonly string[] | undefined; resources?: readonly string[] | undefined; testResources?: readonly string[] | undefined; excluded?: readonly string[] | undefined; }[] | undefin...;
  libraries?: readonly { name: string; classes?: readonly string[] | undefined; sources?: readonly string[] | undefined; }[]; // (default: [])
  tasks?: readonly { name: string; description?: string | undefined; group?: string | undefined; }[]; // (default: [])
};
```

### `BuildReload`

type. What `reload` of a build tool is given: the project's folder, and whether the user asked for the reload.

```ts
type BuildReload = {
  projectPath: string;
  isExplicit: boolean;
};
```

### `BuildStep`

interface. One node of the Build tool window's tree: write to it, report its progress, and open steps under it.

```ts
interface BuildStep {
  title: string; // The text the tree shows for the step.
  signal: AbortSignal; // Aborted when the user stops the run.
  write: (text: string) => void; // Adds text to the output of this step, as it comes; end a line with `\n`.
  writeError: (text: string) => void; // Adds text to the error output of this step.
  problem: (problem: BuildProblem) => void; // Lists a problem under this step.
  progress: (progress: BuildStepProgress) => void; // Moves the step's progress bar.
  skip: () => void; // Ends the step as skipped, not as done, when its work returns.
  step: <Result>(options: BuildStepOptions<Result>) => Promise<Result>; // Opens a step under this one. It ends as done when `work` returns, and as failed when it throws, so start independent steps together with `Promise.all` to run them in parallel.
}
```

### `BuildStepOptions`

interface. What `step` is given.

```ts
interface BuildStepOptions<Result = void> {
  title: string; // The text the tree shows.
  work: (step: BuildStep) => Result | PromiseLike<Result>; // The step's work.
}
```

### `BuildStepProgress`

interface. How far a step is: `done` of `total` units.

```ts
interface BuildStepProgress {
  done: number;
  total: number;
}
```

### `BuildStepStatus`

enum. Where a step of a build is, as the Build tool window's tree shows it. One of `BuildStepStatus`'s values.

```ts
const BuildStepStatus = {
  RUNNING: "running",
  SUCCESS: "success",
  FAILURE: "failure",
  SKIPPED: "skipped"
} as const;
```

### `BuildSystemOptions`

type. The options of a build system entrypoint as it writes them.

```ts
type BuildSystemOptions = {
  name: string; // The name the IDE shows, like "Make".
  projectFile: string; // The file that marks a folder as a project of this build system, like "Makefile".
  resolve: Resolve; // Reads the project: runs when the IDE imports or reloads it, off the UI thread.
  run?: Run; // Runs one task `resolve` listed, once for each task of a run, in order. Write the output as it comes, stop when `signal` aborts, and throw to fail the run.
};
```

### `BuildTaskRun`

interface. What a build system's `run` is given for one task.

```ts
interface BuildTaskRun {
  task: string; // The task's name, as `resolve` listed it.
  args: readonly string[]; // The script parameters of the run configuration.
  env: Readonly<Record<string, string>>; // The environment variables of the run configuration, to add to `process.env`.
  projectPath: string; // The folder that holds the project file, with forward slashes.
  signal: AbortSignal; // Aborted when the user stops the run; pass it to `spawn`, `fetch` and the like.
  write: (text: string) => void; // Adds text to the run's output as it comes; end a line with `\n`.
  writeError: (text: string) => void; // Adds text to the run's error output.
  problem: (problem: BuildProblem) => void; // Lists an error or warning that opens its file and line.
  step: <Result>(options: BuildStepOptions<Result>) => Promise<Result>; // Opens a step under the task in the Build tool window's tree. It ends as done when `work` returns, and as failed when it throws.
}
```

### `BuildToolOptions`

interface. A build tool the IDE watches the files of.

```ts
interface BuildToolOptions {
  name: string; // The name the IDE shows, like "Make".
  settingsFiles: readonly string[]; // The files that define the project, relative to its folder; a change of one offers to reload.
  reload: (context: BuildReload) => MaybePromise<void>; // Reads the project again: runs when the user presses the IDE's reload button, or auto-reload does.
}
```

### `CheckinCommit`

type. A commit as a check sees it: its message and the absolute paths of the files in it.

```ts
type CheckinCommit = {
  message: string;
  files: string[];
};
```

### `CheckinOptions`

interface. What a check-in handler does, every part optional but not all left out.

```ts
interface CheckinOptions {
  commitMessage?: (request: CommitMessageRequest) => MaybePromise<string | null | undefined | void>; // The message the commit dialog starts from for a changelist, or nothing to leave it as it is. Asked as the dialog opens, so it answers quickly: the IDE waits for it half a second at most.
  beforeCheckin?: (commit: CheckinCommit) => MaybePromise<string | null | undefined | void>; // Checks a commit before it is made: return why it should not be, or nothing. May be asynchronous.
  afterCheckin?: (commit: CheckinCommit & { readonly isSuccessful: boolean }) => MaybePromise<void>; // Runs after the commit was made, or failed.
}
```

### `CodeActionsOptions`

type. The options of an intentions provider as an entrypoint writes them.

```ts
type CodeActionsOptions = {
  filePatterns: string[];
  run: IntentionsRun;
};
```

### `CodeLensEntry`

type. One piece of grey text above the line of `start`; `onClick` makes it a link.

```ts
type CodeLensEntry = TextRange & {
  readonly text: string;
  readonly tooltip?: string | undefined;
  onClick?(): MaybePromise<void>;
};
```

### `CodeLensOptions`

type. The options of a code vision provider as an entrypoint writes them.

```ts
type CodeLensOptions = {
  filePatterns: string[];
  run: CodeVisionRun;
  name?: string; // The name the IDE lists the entries under; by default the file's name in words.
};
```

### `CodeStyleOptions`

type. The options of a code style entrypoint as it writes them.

```ts
type CodeStyleOptions = {
  filePatterns: string[];
  tabWidth?: number; // The columns of one indent step and of a tab character.
  useTabs?: boolean; // Indent with tab characters instead of spaces.
  continuationWidth?: number; // The columns a continued line is indented by.
  rightMargin?: number; // The column of the editor's right margin, which Reformat Code wraps at; a formatter's `printWidth`.
};
```

### `CodeVisionEntry`

type. The name of before the rename, kept for one minor version.

```ts
type CodeVisionEntry = CodeLensEntry;
```

### `CodeVisionOptions`

type. The name of before the rename, kept for one minor version.

```ts
type CodeVisionOptions = CodeLensOptions;
```

### `ColorChange`

type. The color the user picked for a stretch of a document, which `present` writes as text.

```ts
type ColorChange = LanguageDocument & TextRange & Pick<ColorInformation, "color">;
```

### `ColorInformation`

type. A stretch of the document that stands for a color, and the color as `#rrggbb` or `#rrggbbaa`.

```ts
type ColorInformation = {
  start: number;
  end: number;
  color: `#${string}`;
};
```

### `ColorsOptions`

type. The options of a colors provider as an entrypoint writes them.

```ts
type ColorsOptions = {
  filePatterns: string[];
  run: ColorsRun;
  present?: ColorsPresent; // The text for a picked color; left out, the color as `#rrggbb` (`#rrggbbaa` when it is not opaque).
};
```

### `CommandOptions`

type. The options of a command as an entrypoint writes them; only `title` and `run` are required.

```ts
type CommandOptions = {
  id?: string; // The id the action has in the IDE, to keep the id of an earlier plugin (so a keymap entry carries over); by default the plugin's id and the file's name. `commands.getAll()` lists it.
  icon?: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | ...; // The `icon` of the action: an icon of the IDE, an `.svg`/`.png` file of the project, or a picture (`{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }`, `{ text }`) the host draws at the size of an action's icon.
  run: ActionHandler; // What the action runs, given where the user was.
  description?: string; // The `description` of the action, shown for it in the IDE.
  title: string; // The title of the command, as the menu or toolbar shows it (the action's `text`).
  enabledWhen?: { hasEditor?: boolean | undefined; hasSelection?: boolean | undefined; hasSelectedFiles?: boolean | undefined; filePatterns?: string[] | undefined; }; // Where the action is available; decided by the host as the menu is drawn, and an unavailable action is hidden.
  shortcut?: string | readonly string[] | Partial<Record<"$default" | "Mac OS X 10.5+" | "Mac OS X" | "macOS System Shortcuts" | "Default for XWin" | "Default for GNOME" | "Default for KDE" | "Emacs" | "Sublime Text" | ... 7 more ... | "VSCode OSX", string | readonly string[]>>; // A keyboard shortcut, as Chrome's `suggested_key` writes it (`"Ctrl+Alt+T"`, or `"Ctrl+K, Ctrl+C"` for two in a row; `Command` and `MacCtrl` as in `chrome.commands`), or several; they go in the default keymap unless each names the `Keymap` it goes in.
  isToggle?: boolean; // Whether the action shows a check mark (a toggle action); `run` gets the state as `context.isSelected`. (default: false)
  update?: ActionUpdater; // The IDE's `AnAction.update`: asked as a menu or toolbar is about to draw the action, with where; answer `{ isEnabled, isVisible, isSelected, text, icon }`. It has a moment to answer.
  menus?: readonly ActionGroupId[]; // The menus (`group-id` of `add-to-group`) the command is added to. Tools menu when left out. (default: [ActionGroup.TOOLS_MENU])
};
```

### `CommitMessageRequest`

type. What a `commitMessage` is given: the changelist being committed and the absolute paths of its files.

```ts
type CommitMessageRequest = {
  files: string[];
  changeList: string; // The name of the changelist the message is for, as the Commit tool window shows it.
};
```

### `CompletionItem`

type. One suggestion: only `label` is required.

```ts
type CompletionItem = {
  label: string;
  detail?: string; // Grey text at the right of the row.
  image?: { readonly svg: string; readonly png?: never; } | { readonly svg?: never; readonly png: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string...; // The icon of the row, drawn 16 by 16; identical icons are sent once, whatever the number of rows.
  imageId?: string; // The icon of the row by its id in the answer's `images`: rows that share an icon name it instead of repeating it.
  fontFamily?: string; // A font to show a sample of as the icon, when there is no image.
  documentation?: string; // HTML for the quick documentation popup of the row.
  priority?: number; // Higher rows come first; rows without it count as 0, as the IDE's own do.
  sortText?: string; // Orders rows of the same `priority`: the smaller text comes first, compared by UTF-16 code units, as the Language Server Protocol's `sortText`. When any row has one, a row without it counts as its `label`.
  enrich?: boolean; // Adds this row's `detail`, icon and `documentation` to the IDE's own row of the same `label` instead of adding a row: no second row appears. When the IDE offers no such row, this one is shown as an ordinary row.
  insertText?: string;
  replaceStart?: number;
  replaceEnd?: number;
};
```

### `CompletionOptions`

type. The options of a completion provider as an entrypoint writes them, before the defaults are filled in.

```ts
type CompletionOptions = {
  filePatterns: string[];
  run: CompletionRun;
  timeoutMs?: number; // How long the completion list waits for this provider before it shows without it. (default: 150)
  triggerCharacters?: readonly string[]; // Characters that open the list as they are typed, besides the letters that always do: `["\"", ":", " "]`.
};
```

### `CompletionResult`

type. What a completion provider's `run` returns: the suggestions, or `{ items, images }` to share pictures by id.

```ts
type CompletionResult =
  | {
      label: string;
      detail?: string | undefined;
      image?:
        | { dataUri: string }
        | { svg: string }
        | { png: string }
        | {
            glyph: {
              fontFamily: string;
              codePoint: number;
              fontFile?: string | undefined;
              fontWeight?: number | "bold" | "normal" | undefined;
              fontStyle?: "normal" | "italic" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
            };
          }
        | {
            fontFamily: string;
            text: string;
            fontFile?: string | undefined;
            fontWeight?: number | "bold" | "normal" | undefined;
            fontStyle?: "normal" | "italic" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | undefined;
      imageId?: string | undefined;
      fontFamily?: string | undefined;
      documentation?: string | undefined;
      priority?: number | undefined;
      sortText?: string | undefined;
      enrich?: boolean | undefined;
      insertText?: string | undefined;
      replaceStart?: number | undefined;
      replaceEnd?: number | undefined;
    }[]
  | {
      items: {
        label: string;
        detail?: string | undefined;
        image?:
          | { dataUri: string }
          | { svg: string }
          | { png: string }
          | {
              glyph: {
                fontFamily: string;
                codePoint: number;
                fontFile?: string | undefined;
                fontWeight?: number | "bold" | "normal" | undefined;
                fontStyle?: "normal" | "italic" | "oblique" | undefined;
                color?: string | undefined;
                size?: number | undefined;
              };
            }
          | {
              fontFamily: string;
              text: string;
              fontFile?: string | undefined;
              fontWeight?: number | "bold" | "normal" | undefined;
              fontStyle?: "normal" | "italic" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
              textDecoration?: "line-through" | "none" | "underline" | undefined;
            }
          | undefined;
        imageId?: string | undefined;
        fontFamily?: string | undefined;
        documentation?: string | undefined;
        priority?: number | undefined;
        sortText?: string | undefined;
        enrich?: boolean | undefined;
        insertText?: string | undefined;
        replaceStart?: number | undefined;
        replaceEnd?: number | undefined;
      }[];
      images?:
        | Record<
            string,
            | { dataUri: string }
            | { svg: string }
            | { png: string }
            | {
                glyph: {
                  fontFamily: string;
                  codePoint: number;
                  fontFile?: string | undefined;
                  fontWeight?: number | "bold" | "normal" | undefined;
                  fontStyle?: "normal" | "italic" | "oblique" | undefined;
                  color?: string | undefined;
                  size?: number | undefined;
                };
              }
            | {
                fontFamily: string;
                text: string;
                fontFile?: string | undefined;
                fontWeight?: number | "bold" | "normal" | undefined;
                fontStyle?: "normal" | "italic" | "oblique" | undefined;
                color?: string | undefined;
                size?: number | undefined;
                textDecoration?: "line-through" | "none" | "underline" | undefined;
              }
          >
        | undefined;
    };
```

### `Config`

type. The config as `intellij-svelte.config.ts` writes it, before the defaults are filled in.

```ts
type Config = {
  manifest: { id: string; name: string; vendor: { name: string; url?: string | undefined; email?: string | undefined; }; description: string; version?: string | undefined; sinceBuild?: string | undefined; }; // The identity of the plugin.
  i18n?: { defaultLocale?: string | undefined; dir?: string | undefined; bundle?: string | undefined; }; // Messages in `chrome.i18n` shape: `_locales/<locale>/messages.json`, `__MSG_name__` in what the manifest shows.
  entrypointsDir?: string; // The folder the entrypoints are in. (default: "entrypoints")
  rootAlias?: boolean; // Whether `@/` imports resolve from the project folder; `false` for a plugin that maps `@/` itself. (default: true)
  prebuild?: string; // A command run in the project folder before `prepare`, `build` and `dev` generate anything (web pages, shared bundles); `dev` runs it once, at start.
  watch?: readonly string[]; // Folders beside the project (relative to it) whose sources the plugin imports, such as a `shared/` folder: `dev` generates the host again when a file in one changes. (default: [])
  splitMode?: boolean; // Remote development in split mode: the screen runs on the user's machine while the app and the project stay on the host, so typing and clicking in the plugin's UI do not wait for the network. `false` by default.
  moduleFormat?: "function" | "esm"; // How `dev` holds the plugin's modules: `function` (the default) calls each as a function, so one that was replaced is freed; `esm` imports each by URL, which Node never unloads, so a long session grows with every edit. The environment variable `INTELLIJ_SVELTE_MODULE_FORMAT` wins over this.
  outDir?: string; // The folder the build writes to. (default: ".intellij-svelte")
  bridge?: { allowInternal?: boolean | undefined; classes?: readonly string[] | undefined; }; // The reflective bridge: whether `@ApiStatus.Internal` members may be called, and classes to write typings for.
  java?: { dependencies?: readonly string[] | undefined; jars?: readonly string[] | undefined; sources?: string | undefined; repositories?: readonly string[] | undefined; }; // Java and Kotlin code the plugin calls through the bridge: Maven dependencies, jars, its own sources.
  declarative?: { extensions?: { "com.intellij.additionalTextAttributes"?: { id?: string | undefined; order?: string | undefined; os?: "freebsd" | "linux" | "mac" | "unix" | "windows" | undefined; file?: string | undefined; scheme?: string | undefined; }[] | undefined; ... 62 more ...; "org.jetbrains.kotlin.supportsKotlinPluginMode...; // What the plugin says in `plugin.xml` with no code: extensions of data-only points, dependencies, listeners...
  resources?: (string | { from: string; to?: string | undefined; })[]; // Files of the project that go into the plugin's resources: themes, keymaps, templates, bundles.
  languages?: { id: string; displayName?: string | undefined; fileExtensions?: string[] | undefined; fileNames?: string[] | undefined; icon?: string | undefined; lineComment?: string | undefined; blockComment?: [...] | undefined; ... 4 more ...; lsp?: { ...; } | undefined; }[]; // Languages described by data: file type, comments, brackets, a TextMate grammar, a language server.
  extensions?: { allowInternal?: boolean | undefined; }; // Rules for `<name>.extension.ts` entrypoints: `allowInternal` admits points marked `@ApiStatus.Internal`, which the verifier rejects.
  activeWhen?: { dependsOn?: string | readonly string[] | undefined; fileExists?: string | readonly string[] | undefined; isTrusted?: true | undefined; }; // When the plugin is active: its actions, tool windows and providers are hidden in a project where this does not hold.
  actionGroups?: readonly { id: string; text: string; parent?: string | undefined; isPopup?: boolean | undefined; anchor?: "first" | "last" | undefined; }[]; // Groups of the plugin's own for its actions: each a submenu of `parent` (the Tools menu when left out). (default: [])
  externalActionGroups?: readonly string[]; // Groups of the IDE or of another plugin that are not in `ActionGroup`, which actions and groups may also be put in. (default: [])
  publish?: { channel?: "stable" | "eap" | "beta" | "alpha" | "nightly" | undefined; hidden?: boolean | undefined; }; // What `intellij-svelte publish` sends with the zip; read on every run.
  vite?: { resolve?: { alias?: Record<string, string> | undefined; } | undefined; }; // What the bundler is told beyond the project's own `tsconfig` `paths`, which it honours already.
};
```

### `ConsoleLink`

type. The name of before the rename, kept for one minor version.

```ts
type ConsoleLink = TerminalLink;
```

### `ConsoleLinksOptions`

type. The name of before the rename, kept for one minor version.

```ts
type ConsoleLinksOptions = TerminalLinksOptions;
```

### `CreatedTest`

type. A test file `createTest` writes: where, and its text.

```ts
type CreatedTest = {
  path: string; // The absolute path of the file the editor shows, with forward slashes.
  text: string;
};
```

### `CssCustomProperty`

interface. A custom property a plugin defines, such as a design token or a theme resource: its name, the `@property` `syntax` of what it holds, and its value. The framework reads one list of these for every `var()` feature: which ones fit where (completion and a diagnostic), and the picture of each (completion row, gutter, hover).

```ts
interface CssCustomProperty {
  name: string; // The name with its dashes, such as `--accent-fill`.
  syntax?: string | undefined; // What the property holds, as `@property` writes it: `<color>`, `<length>`, `<length>{1,4}`, `*`. Left out, it is unknown.
  light?: string | undefined; // The value, or the light theme's when the two themes differ.
  dark?: string | undefined; // The dark theme's value, only when it differs from {@link CssCustomProperty.light}.
  description?: string | undefined; // What it is for, shown in its completion row's popup.
}
```

Example:

```ts
const ACCENT: CssCustomProperty = { name: "--accent-fill", syntax: "<color>", light: "#005fb8", dark: "#60cdff" };
```

### `CssPropertiesOptions`

interface. What a plugin gives in `<name>.css-properties.ts`.

```ts
interface CssPropertiesOptions {
  filePatterns?: readonly string[] | undefined; // Globs on the file name; stylesheets, `.svelte`, `.html` and `.vue` when left out.
  properties: readonly CssCustomProperty[] | (() => readonly CssCustomProperty[]); // The custom properties, or a function asked on each use when they change while the plugin runs.
  hasValueHints?: boolean | (() => boolean) | undefined; // Whether a non-colour value is shown inline before each `var()`; on when left out, a function for a live setting.
}
```

### `DebugAdapter`

type. The adapter of a debug session.

```ts
type DebugAdapter =
  | DebuggerFactory
  | { command: string; args?: string[] | undefined; cwd?: string | undefined; env?: Record<string, string> | undefined }
  | { port: number; host?: string | undefined };
```

### `DebugConfiguration`

type. The adapter to debug with and what to ask of it.

```ts
type DebugConfiguration = {
  adapter:
    | DebuggerFactory
    | {
        command: string;
        args?: string[] | undefined;
        cwd?: string | undefined;
        env?: Record<string, string> | undefined;
      }
    | { port: number; host?: string | undefined };
  request?: "launch" | "attach";
  arguments?: Record<string, z.core.util.JSONType>; // The arguments of the request, as the adapter documents them (`program`, `cwd`, `stopOnEntry`...).
  adapterId?: string; // The `adapterID` of the `initialize` request, for an adapter that reads it.
};
```

### `Debugger`

interface. The parts of a debugger; only `resume` and `stack` are required, and a missing step says it is unsupported.

```ts
interface Debugger {
  start?: (args: Readonly<Record<string, unknown>>) => MaybePromise<void>; // Starts or joins the program, after its breakpoints are set; resolve once it runs, not when it ends.
  setBreakpoints?: (file: {
    path: string;
    breakpoints: readonly SourceBreakpoint[];
  }) => MaybePromise<readonly DebuggerBreakpointState[] | void>; // Replaces the breakpoints of a file; returning nothing marks all of them as set.
  resume: (threadId: number) => MaybePromise<void>;
  pause?: (threadId: number) => MaybePromise<void>;
  stepOver?: (threadId: number) => MaybePromise<void>;
  stepInto?: (threadId: number) => MaybePromise<void>;
  stepOut?: (threadId: number) => MaybePromise<void>;
  threads?: () => MaybePromise<readonly { id: number; name: string }[]>; // The program's threads; one called "main" with id 1 when left out.
  stack: (threadId: number) => MaybePromise<readonly DebuggerFrame[]>;
  stop?: () => MaybePromise<void>; // Ends the program and releases the connection to it.
}
```

### `DebuggerBreakpointState`

type. What became of one breakpoint; `false` leaves it marked as not set.

```ts
type DebuggerBreakpointState =
  | boolean
  | {
      readonly isVerified: boolean;
      readonly message?: string;
    };
```

### `DebuggerFactory`

type. Makes the debugger of one session.

```ts
type DebuggerFactory = (ide: DebuggerHost) => Debugger;
```

### `DebuggerFrame`

interface. One frame of a stack, the innermost first. Lines and columns count from zero.

```ts
interface DebuggerFrame {
  name: string;
  path?: string; // The absolute path of the frame's file; a frame without one cannot be opened.
  line?: number;
  column?: number;
  variables?: () => MaybePromise<readonly DebuggerValue[]>; // The locals of the frame.
  evaluate?: (expression: string) => MaybePromise<DebuggerValue | string>; // A watch or the Evaluate dialog, in this frame.
}
```

### `DebuggerHost`

interface. What a debugger tells the IDE as its program runs.

```ts
interface DebuggerHost {
  stopped: (stop?: { reason?: string; threadId?: number }) => void; // The program paused: the IDE then asks for `stack`. The reason is "breakpoint" unless said.
  continued: () => void; // The program runs again without the user having said so.
  output: (text: string, category?: DebugOutputCategory) => void; // Text for the Debug console, as stdout unless said.
  terminated: (exitCode?: number) => void; // The program ended.
}
```

### `DebuggerValue`

interface. A name and value in the Variables view; `children` is asked only when the user opens it.

```ts
interface DebuggerValue {
  name: string;
  value: string;
  type?: string;
  children?: () => MaybePromise<readonly DebuggerValue[]>;
}
```

### `DebugOutputCategory`

enum. Where a debuggee's text goes in the console. One of `DebugOutputCategory`'s values.

```ts
const DebugOutputCategory = {
  STDOUT: "stdout",
  STDERR: "stderr",
  CONSOLE: "console"
} as const;
```

### `DebugRequest`

enum. Whether the adapter starts the program or joins one that runs: the Debug Adapter Protocol's two requests. One of `DebugRequest`'s values.

```ts
const DebugRequest = {
  LAUNCH: "launch",
  ATTACH: "attach"
} as const;
```

### `defineAction`

function. A command, as an older plugin writes it in `<name>.action.ts`; the build reads `text` as `title` and `group` as `menus`, and says so.

```ts
function defineAction(options: ActionOptions): ActionOptions;
```

Example:

```ts
// before: export const action = defineAction({ text: "Copy", run })
export default defineCommand({ title: "Copy", run });
```

### `defineBackground`

function. What runs once when a project opens, from `background.ts`: `export default defineBackground(() => { ... })`. It is a `ProjectActivity`, which the platform registers in the `com.intellij.postStartupActivity` extension point.

```ts
function defineBackground(main: BackgroundMain): () => void | Promise<void>;
```

Example:

```ts
export default defineBackground(() => console.log("project opened"));
```

### `defineBanner`

function. A message with actions above a file's editor, from `<name>.banner.ts`: `run` returns nothing for no banner, and it runs again as the file changes, or when `refreshProviders("banner")` says something else did.

```ts
function defineBanner(options: BannerOptions): {
  filePatterns: string[];
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../../pipeline/kinds/editor/banner.js").Banner | null | undefined
  >;
};
```

Example:

```ts
export default defineBanner({
  filePatterns: ["*.env"],
  run: ({ path }) => ({
    message: "Secrets live here",
    status: "warning",
    actions: [{ title: "Learn more", onClick: () => open("https://example.com") }]
  })
});
```

### `defineBeforeRunTask`

function. A step under "Before launch" of run configurations, from `<name>.before-run.ts`. Returning `false` or throwing stops the run.

```ts
function defineBeforeRunTask(options: BeforeRunOptions): {
  name?: string | undefined;
  isAddedByDefault?: boolean | undefined;
  run: (
    context: import("../../pipeline/kinds/execution/before-run.js").BeforeRunContext
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<boolean | void>;
};
```

Example:

```ts
export default defineBeforeRunTask({
  name: "Generate types",
  run: ({ projectPath }) => generate(projectPath)
});
```

### `defineBuildSystem`

function. A build system, from `<name>.build-system.ts`: the IDE offers to load a folder that holds `projectFile`, and imports the modules, folders, libraries and tasks `resolve` returns, again when the file changes. `run` runs those tasks from the IDE's tool window and run configurations.

```ts
function defineBuildSystem(options: BuildSystemOptions): {
  name: string;
  projectFile: string;
  resolve: (context: {
    projectPath: string;
  }) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<import("./index.ts").BuildProject>;
  run?:
    | ((
        context: import("./index.ts").BuildTaskRun
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<void>)
    | undefined;
};
```

Example:

```ts
export default defineBuildSystem({
  name: "Notes",
  projectFile: "notes.json",
  resolve: () => ({ name: "notes", modules: [{ name: "notes" }], tasks: [{ name: "count" }] }),
  run: ({ task, write }) => write(`Ran ${task}\n`)
});
```

### `defineBuildTool`

function. A build tool, from `<name>.build-tool.ts`: the IDE watches its files and offers to reload the project when one changes.

```ts
function defineBuildTool(options: BuildToolOptions): BuildToolOptions;
```

Example:

```ts
export default defineBuildTool({
  name: "Make",
  settingsFiles: ["Makefile"],
  reload: ({ projectPath }) => readTargets(projectPath)
});
```

### `defineCheckinHandler`

function. A check-in handler, from `<name>.checkin.ts`: it can stop a commit with a reason, and hear how it ended.

```ts
function defineCheckinHandler(options: CheckinOptions): CheckinOptions;
```

Example:

```ts
export default defineCheckinHandler({
  beforeCheckin: ({ message }) => (message.length > 72 ? "The message is too long" : null)
});
```

### `defineCodeActions`

function. Actions of the Alt+Enter menu at the caret, from `<name>.code-actions.ts`: each is a title and the text edits it makes, in one undoable step. The first is the menu entry and the others are listed under it.

```ts
function defineCodeActions(options: CodeActionsOptions): {
  filePatterns: string[];
  run: (
    position: import("../language.ts").DocumentPosition
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../language.ts").Intention[] | null | undefined
  >;
};
```

Example:

```ts
export default defineCodeActions({
  filePatterns: ["*.md"],
  run: ({ text, offset }) =>
    text[offset] === "-" ? [{ title: "Make a task", edits: [{ start: offset, end: offset + 1, text: "- [ ]" }] }] : []
});
```

### `defineCodeLens`

function. Grey text above lines that can be clicked (code vision, a "code lens"), from `<name>.code-lens.ts`.

```ts
function defineCodeLens(options: CodeLensOptions): {
  filePatterns: string[];
  name?: string | undefined;
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../../pipeline/kinds/language/insight/code-vision.js").CodeLensEntry[] | null | undefined
  >;
};
```

Example:

```ts
export default defineCodeLens({
  filePatterns: ["*.md"],
  run: ({ text }) => matchRanges({ text, pattern: /^# .+$/m }).map(range => ({ ...range, text: "Copy", onClick: copy }))
});
```

### `defineCodeStyle`

function. The indentation of the files it covers, from `<name>.code-style.ts`: what the editor uses for Enter, Tab and Reformat Code, and what a formatter is given. A project's `.editorconfig` still wins.

```ts
function defineCodeStyle(options: CodeStyleOptions): {
  filePatterns: string[];
  tabWidth?: number | undefined;
  useTabs?: boolean | undefined;
  continuationWidth?: number | undefined;
  rightMargin?: number | undefined;
};
```

Example:

```ts
export default defineCodeStyle({
  filePatterns: ["*.toy"],
  tabWidth: 2,
  useTabs: false
});
```

### `defineCodeVision`

const. The name of before the rename, kept for one minor version.

```ts
const defineCodeVision: typeof defineCodeLens;
```

Example:

```ts
export default defineCodeLens({ filePatterns: ["*.md"], run });
```

### `defineColors`

function. The colors a document names, from `<name>.colors.ts`: each has a swatch in the gutter that opens the color picker, and `present` writes the picked color back (left out, as `#rrggbb`).

```ts
function defineColors(options: ColorsOptions): {
  filePatterns: string[];
  run: (
    document: import("./language.ts").LanguageDocument
  ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../protocol/areas/language/insight/colors.js").ColorInformation[]
  >;
  present?:
    | ((
        change: import("../pipeline/kinds/language/insight/colors.js").ColorChange
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<string | null>)
    | undefined;
};
```

Example:

```ts
export default defineColors({
  filePatterns: ["*.toy"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /#[0-9a-f]{6}\b/i }).map(({ start, end, text: color }) => ({ start, end, color }))
});
```

### `defineCommand`

function. A command (the IDE's action), from `<name>.command.ts`; only `title` and `run` are required. `menus` lists where it appears and `shortcut` is written as Chrome writes it (`"Ctrl+Alt+C"`).

```ts
function defineCommand(options: CommandOptions): CommandOptions;
```

Example:

```ts
export default defineCommand({
  title: "Copy Path",
  run: ({ path }) => navigator.clipboard.writeText(path ?? "")
});
```

### `defineCompletion`

function. Suggestions at the caret, from `<name>.completion.ts`. An item needs only a `label`: choosing it replaces the word that ends at the caret, unless it names `insertText`, `replaceStart` and `replaceEnd`. An item with `enrich: true` adds its `detail`, icon and `documentation` to the IDE's own row of the same `label` instead of a second row.

```ts
function defineCompletion(options: CompletionOptions): {
  filePatterns: string[];
  timeoutMs?: number | undefined;
  triggerCharacters?: readonly string[] | undefined;
  run: (
    position: import("../language.ts").DocumentPosition
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<import("../language.ts").CompletionResult>;
};
```

Example:

```ts
export default defineCompletion({
  filePatterns: ["*.md"],
  run: () => ["alpha", "beta"].map(label => ({ label, enrich: true, documentation: "<b>" + label + "</b>" }))
});
```

### `defineConfig`

function. The config of the project: `export default defineConfig({ manifest: { ... } })` in `intellij-svelte.config.ts`. It keeps the ids of `actionGroups` as written, so registering the config (see `Register`) types every command's `menus`.

```ts
function defineConfig<const Options extends Config>(config: Options): Options;
```

Example:

```ts
export default defineConfig({
  manifest: { id: "com.example.todo", name: "Todo", vendor: { name: "Me" }, description: "Todos in the IDE" }
});
```

### `defineConsoleLinks`

const. The name of before the rename, kept for one minor version.

```ts
const defineConsoleLinks: typeof defineTerminalLinks;
```

Example:

```ts
export default defineTerminalLinks({ run });
```

### `defineCssProperties`

function. The custom properties a plugin defines (design tokens, theme resources), each with the `@property` syntax of what it holds and its value. Exported from `<name>.css-properties.ts`, the framework makes every `var()` feature of them: completion that offers only what fits the property (`border-radius: var(--` never lists a colour), a warning on a `var()` whose type the property does not take, a picture in the gutter, the hover page, and the value inline.

```ts
function defineCssProperties({ filePatterns, properties, hasValueHints }: CssPropertiesOptions): {
  filePatterns: readonly string[];
  completion: {
    filePatterns: readonly string[];
    triggerCharacters: string[];
    run: (position: DocumentPosition) => {
      label: string;
      detail?: string | undefined;
      image?:
        | {
            glyph: {
              fontFamily: string;
              fontFile?: string | undefined;
              fontWeight?: number | undefined;
              fontStyle?: "italic" | "normal" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
              codePoint: number;
            };
          }
        | {
            fontFamily: string;
            fontFile?: string | undefined;
            fontWeight?: number | undefined;
            fontStyle?: "italic" | "normal" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            text: string;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | {
            svg: string;
          }
        | {
            png: string;
          }
        | {
            readonly svg: string;
            readonly png?: never;
          }
        | {
            readonly svg?: never;
            readonly png: string;
          }
        | undefined;
      imageId?: string | undefined;
      fontFamily?: string | undefined;
      documentation?: string | undefined;
      priority?: number | undefined;
      sortText?: string | undefined;
      enrich?: boolean | undefined;
      insertText?: string | undefined;
      replaceStart?: number | undefined;
      replaceEnd?: number | undefined;
    }[];
  };
  diagnostics: {
    filePatterns: readonly string[];
    displayName: string;
    run: ({ text, path }: LanguageDocument) => import("../../entrypoints/language.ts").Diagnostic[];
  };
  markers: {
    filePatterns: readonly string[];
    run: ({ text, path }: LanguageDocument) => {
      offset: number;
      icon: {
        svg: string;
      };
      tooltip: string;
    }[];
  };
  hover: {
    filePatterns: readonly string[];
    run: ({ text, path, offset }: DocumentPosition) =>
      | {
          start: number;
          end: number;
          html: string;
        }
      | undefined;
  };
  inlays: {
    filePatterns: readonly string[];
    run: ({ text, path }: LanguageDocument) => {
      offset: number;
      text: string;
      tooltip: string;
    }[];
  };
};
```

Example:

```ts
// src/entrypoints/tokens.css-properties.ts
export default defineCssProperties({
  properties: [{ name: "--accent-fill", syntax: "<color>", light: "#005fb8", dark: "#60cdff" }]
});
```

### `defineDebugger`

function. A debugger of a protocol of your own, given as the `adapter` of a run configuration's `debug.start`: no Debug Adapter Protocol to implement, no process and no port. Lines count from zero.

```ts
function defineDebugger(create: DebuggerFactory): DebuggerFactory;
```

Example:

```ts
const myDebugger = defineDebugger(ide => ({ resume: () => runtime.resume(), stack: () => runtime.frames() }));
// in <name>.run.ts: debug: { filePatterns: ["*.my"], start: () => ({ adapter: myDebugger }) }
```

### `defineDiagnostics`

function. Problems the editor underlines, from `<name>.diagnostics.ts`. Each provider is an inspection: it is listed in Settings > Editor > Inspections and runs in Code > Inspect Code. A problem with no `severity` has the inspection's level.

```ts
function defineDiagnostics<const Settings extends InspectionOptions = Record<never, never>>(
  options: DiagnosticsDefinition<Settings>
): DiagnosticsDefinition<Settings>;
```

Example:

```ts
export default defineDiagnostics({
  filePatterns: ["*.md"],
  run: ({ text }) => matchRanges({ text, pattern: /TODO/ }).map(range => ({ ...range, message: "A todo is left" }))
});
```

### `defineEditor`

function. Options of a custom editor tab, from the module script of `<name>.editor.svelte`. The component gets the file's document as its `document` prop (see `EditorProps`) and edits it with `applyEdits` of `intellij-svelte/ide`.

```ts
function defineEditor(options: EditorOptions): {
  title?: string | undefined;
  filePatterns: string[];
  placement?: "beside" | "replace" | undefined;
};
```

Example:

```svelte
<script lang="ts" module>
  export const entrypoint = defineEditor({ title: "Table", filePatterns: ["*.csv"] });
</script>
```

### `defineEditorActions`

function. Extend Selection, Move Statement Up/Down, Join Lines, Complete Current Statement and Paste for the files a `<name>.editor-actions.ts` covers. `selectionRanges` and `statements` answer for the whole document and the IDE reads them without waiting; `joinLines`, `smartEnter` and `paste` run after the IDE's own action, and their edits are dropped if the document changed meanwhile.

```ts
function defineEditorActions(options: EditorActionsOptions): {
  filePatterns: string[];
  selectionRanges?:
    | ((
        document: import("../language.ts").LanguageDocument
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("../language.ts").TextRange[] | null | undefined
      >)
    | undefined;
  statements?:
    | ((
        document: import("../language.ts").LanguageDocument
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("../language.ts").TextRange[] | null | undefined
      >)
    | undefined;
  joinLines?:
    | ((event: import("../language.ts").EditorActionEvent) =>
        | Promise<
            | readonly {
                start: number;
                end: number;
                text: string;
              }[]
            | {
                edits?:
                  | {
                      start: number;
                      end: number;
                      text: string;
                    }[]
                  | undefined;
                caret?: number | undefined;
              }
            | null
            | undefined
          >
        | readonly {
            start: number;
            end: number;
            text: string;
          }[]
        | {
            edits?:
              | {
                  start: number;
                  end: number;
                  text: string;
                }[]
              | undefined;
            caret?: number | undefined;
          }
        | null
        | undefined)
    | undefined;
  smartEnter?:
    | ((event: import("../language.ts").EditorActionEvent) =>
        | Promise<
            | readonly {
                start: number;
                end: number;
                text: string;
              }[]
            | {
                edits?:
                  | {
                      start: number;
                      end: number;
                      text: string;
                    }[]
                  | undefined;
                caret?: number | undefined;
              }
            | null
            | undefined
          >
        | readonly {
            start: number;
            end: number;
            text: string;
          }[]
        | {
            edits?:
              | {
                  start: number;
                  end: number;
                  text: string;
                }[]
              | undefined;
            caret?: number | undefined;
          }
        | null
        | undefined)
    | undefined;
  paste?:
    | ((event: import("../language.ts").PasteEvent) =>
        | Promise<
            | readonly {
                start: number;
                end: number;
                text: string;
              }[]
            | {
                edits?:
                  | {
                      start: number;
                      end: number;
                      text: string;
                    }[]
                  | undefined;
                caret?: number | undefined;
              }
            | null
            | undefined
          >
        | readonly {
            start: number;
            end: number;
            text: string;
          }[]
        | {
            edits?:
              | {
                  start: number;
                  end: number;
                  text: string;
                }[]
              | undefined;
            caret?: number | undefined;
          }
        | null
        | undefined)
    | undefined;
};
```

Example:

```ts
export default defineEditorActions({
  filePatterns: ["*.toy"],
  statements: ({ text }) => matchRanges({ text, pattern: /^.*;$/m }),
  paste: ({ text, start, offset }) => [{ start, end: offset, text: text.trim() }]
});
```

### `defineEditorPreviews`

function. Draws inside the editor, from `<name>.previews.ts`: a picture, a colour square or characters beside the text they belong to, a styled range (background, gutter icon, error stripe), and a hover. `find` answers for a document; drawing, keeping it current as the user types and replacing it on a hot swap are done for you.

```ts
function defineEditorPreviews<const TypeName extends string = never>(
  options: EditorPreviewsOptions<TypeName>
): EditorPreviewsOptions<TypeName>;
```

Example:

```ts
export default defineEditorPreviews({
  filePatterns: ["*.css"],
  find: ({ text }) =>
    matchRanges({ text, pattern: /#[0-9a-f]{6}/i }).map(({ start, end, text: color }) => ({
      range: { start, end },
      color,
      hover: color
    }))
});
```

### `defineEditorTabs`

function. The colour and tooltip of the editor tabs of the files whose name matches a pattern, from `<name>.tabs.ts`. A colour alone is the background of the tab (`#rrggbb` or `#rrggbbaa`).

```ts
function defineEditorTabs(options: EditorTabsOptions): Readonly<
  Record<
    string,
    | string
    | {
        color?: string | undefined;
        tooltip?: string | undefined;
      }
  >
>;
```

Example:

```ts
export default defineEditorTabs({
  "*.test.ts": "#2e7d32",
  "*.generated.*": { color: "#8d6e63", tooltip: "Generated, do not edit" }
});
```

### `defineErrorReporter`

function. The IDE's report button for errors of this plugin, from `error-reporter.ts`: `submit` is given the error, its stack, the user's comment and the versions, runs while the IDE shows progress, and may return the report's `url` and a `message` the IDE shows. A throw tells the user the report failed.

```ts
function defineErrorReporter(options: ErrorReporterOptions): {
  title?: string | undefined;
  privacyNotice?: string | undefined;
  submit: (
    report: import("../index.ts").ErrorReport
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../index.ts").SubmittedErrorReport | null | undefined | void
  >;
};
```

Example:

```ts
export default defineErrorReporter({
  submit: async report => ({
    url: (await (await fetch(ISSUES, { method: "POST", body: JSON.stringify(report) })).json()).url
  })
});
```

### `defineExtension`

function. An extension of an IDE extension point, written in TypeScript, from the module of `<name>.extension.ts`. The build generates a Kotlin class that the IDE loads as the extension and that forwards each method to this object. A method with no parameters may be a plain value instead of a function (`getId: "my.widget"`): the build writes it into the class.

```ts
function defineExtension<Name extends PointName>(
  point: Name,
  implementation: ExtensionImplementation<Name>,
  ...[options]: OptionsArgument<Name>
): ExtensionDefinition<Name>;
```

Example:

```ts
export default defineExtension("com.intellij.postStartupActivity", {
  execute: project => console.log(`opened ${project.name}`)
});
```

### `defineExtensionPoint`

function. An extension point of your own, for other plugins to implement: export it as `point` from `<name>.point.ts`. The build writes its Java interface, `<your plugin id>.<Name>`, and declares it in `plugin.xml`.

```ts
function defineExtensionPoint<const Options extends ExtensionPointOptions>(
  options: Options
): Options & {
  extensions(): Promise<PointImplementation<Options["methods"]>[]>;
};
```

Example:

```ts
export default defineExtensionPoint({ name: "greeter", methods: { greet: { returns: PointType.STRING } } });
const greeters = await point.extensions();
const greetings = await Promise.all(greeters.map(greeter => greeter.greet()));
```

### `defineFacet`

function. A facet, from `<name>.facet.ts`: a mark on a module that says it uses your framework. With `detect`, the IDE offers to add it to a module that holds a file of that name. `settings` names a `<name>.settings.svelte` page to show as the facet's tab. Read a module's facets with `intellij-svelte/bridge`.

```ts
function defineFacet(options: FacetOptions): FacetOptions;
```

Example:

```ts
export default defineFacet({
  name: "Deno",
  detect: "deno.json"
});
```

### `defineFileDecorations`

function. The badge, icon and tooltip of files and folders in the project view, from `<name>.file-decorations.ts`, which are left out, and with `children` the groups and nodes put under them. The IDE draws without waiting and redraws as answers arrive; `refreshProviders("tree")` asks again.

```ts
function defineFileDecorations(options: FileDecorationsOptions): {
  filePatterns: string[];
  run?:
    | ((
        node: import("../protocol/areas/navigation/tree-decorations.js").TreeNode
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        import("../protocol/areas/navigation/tree-decorations.js").TreeDecoration | null | undefined
      >)
    | undefined;
  children?:
    | ((
        node: import("../protocol/areas/navigation/tree-decorations.js").TreeNode
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("../protocol/areas/navigation/tree-decorations.js").TreeItem[] | null | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineFileDecorations({
  filePatterns: ["*.md"],
  children: ({ path }) => [{ label: "Related", children: [{ path: `${path}.notes` }] }]
});
```

### `defineFileIcons`

function. The icon of the files whose name matches a pattern, from `<name>.file-icons.ts`: a field of the IDE's icons (`"AllIcons.FileTypes.Json"`) or an `.svg`/`.png` file of the project. A `<name>_dark.svg` beside the file is used in dark themes.

```ts
function defineFileIcons(options: FileIconsOptions): Readonly<Record<string, string>>;
```

Example:

```ts
export default defineFileIcons({
  "*.toy": "icons/toy.svg",
  "Dockerfile*": "AllIcons.FileTypes.Text"
});
```

### `defineFileTemplate`

function. A new-file wizard, from the module script of `<name>.file-template.svelte`: an entry of the New menu that asks for values in a dialog and creates the files `generate` returns in the chosen folder.

```ts
function defineFileTemplate<Values extends object>(options: TemplateOptions<Values>): TemplateOptions<Values>;
```

Example:

```ts
export default defineFileTemplate({
  title: "Svelte store",
  values: { name: "" },
  generate: ({ values }) => ({ [`${values.name}.ts`]: "export {};" })
});
```

### `defineFolding`

function. Stretches of a file the editor can fold, from `<name>.folding.ts`: each is folded behind its `placeholder` (`...` when left out), and folded as the file opens with `isCollapsed`.

```ts
function defineFolding(options: FoldingOptions): {
  filePatterns: string[];
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../language.ts").FoldingRange[] | null | undefined
  >;
};
```

Example:

```ts
export default defineFolding({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /<!--[\s\S]*?-->/ }).map(({ start, end }) => ({ start, end, placeholder: "<!-- -->" }))
});
```

### `defineFormatter`

function. The formatter of Reformat Code, from `<name>.formatter.ts`: `run` is given the file and the IDE's code style as `tabWidth`, `useTabs` and `printWidth`, and returns the whole new text, or nothing to leave it. `formatRange` is also given the selection's `start` and `end` and returns the text that takes its place; `optimizeImports` returns the whole text for Optimize Imports. Without one, that action is not this formatter's.

```ts
function defineFormatter(options: FormatterOptions): {
  filePatterns: string[];
  name?: string | undefined;
  run: (
    context: import("../../pipeline/kinds/language/editing/formatter.js").FormatContext
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<string | null | undefined>;
  formatRange?:
    | ((
        context: import("../../pipeline/kinds/language/editing/formatter.js").FormatRangeContext
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<string | null | undefined>)
    | undefined;
  optimizeImports?:
    | ((
        context: import("../../pipeline/kinds/language/editing/formatter.js").FormatContext
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<string | null | undefined>)
    | undefined;
};
```

Example:

```ts
export default defineFormatter({
  filePatterns: ["*.md"],
  run: ({ text }) => text.replaceAll(/[ \t]+$/gm, "")
});
```

### `defineGutterText`

function. A column of text in the gutter beside the lines, from `<name>.gutter-text.ts`, as VCS blame draws one: each line may have a `tooltip`, `color`, `background`, `isBold`/`isItalic`, an `onClick({ path, line, offset })` and a right-click `menu`. It is asked again as the file changes, or when `refreshProviders("gutterText")` says so.

```ts
function defineGutterText(options: GutterTextOptions): {
  filePatterns: string[];
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../language.ts").GutterTextLine[] | null | undefined
  >;
};
```

Example:

```ts
export default defineGutterText({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    text
      .split("\n")
      .map((row, line) => ({ line, text: `${row.length}`, color: "#888888", onClick: ({ line }) => console.log(line) }))
});
```

### `defineHierarchy`

function. Type Hierarchy and Call Hierarchy, from `<name>.hierarchy.ts`: `prepare` names the item at the caret, and `type` or `call` list the items one level from it.

```ts
function defineHierarchy(options: HierarchyOptions): {
  filePatterns: string[];
  languages: string[];
  prepare: (
    position: import("../language.ts").DocumentPosition
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../language.ts").HierarchyItem | null | undefined
  >;
  type?:
    | {
        supertypes: (item: import("../language.ts").HierarchyItem) =>
          | Promise<
              | readonly {
                  name: string;
                  path: string;
                  offset: number;
                  detail?: string;
                  data?: import("zod").JSONType;
                }[]
              | null
              | undefined
            >
          | readonly {
              name: string;
              path: string;
              offset: number;
              detail?: string;
              data?: import("zod").JSONType;
            }[]
          | null
          | undefined;
        subtypes: (item: import("../language.ts").HierarchyItem) =>
          | Promise<
              | readonly {
                  name: string;
                  path: string;
                  offset: number;
                  detail?: string;
                  data?: import("zod").JSONType;
                }[]
              | null
              | undefined
            >
          | readonly {
              name: string;
              path: string;
              offset: number;
              detail?: string;
              data?: import("zod").JSONType;
            }[]
          | null
          | undefined;
      }
    | undefined;
  call?:
    | {
        incoming: (item: import("../language.ts").HierarchyItem) =>
          | Promise<
              | readonly {
                  name: string;
                  path: string;
                  offset: number;
                  detail?: string;
                  data?: import("zod").JSONType;
                }[]
              | null
              | undefined
            >
          | readonly {
              name: string;
              path: string;
              offset: number;
              detail?: string;
              data?: import("zod").JSONType;
            }[]
          | null
          | undefined;
        outgoing: (item: import("../language.ts").HierarchyItem) =>
          | Promise<
              | readonly {
                  name: string;
                  path: string;
                  offset: number;
                  detail?: string;
                  data?: import("zod").JSONType;
                }[]
              | null
              | undefined
            >
          | readonly {
              name: string;
              path: string;
              offset: number;
              detail?: string;
              data?: import("zod").JSONType;
            }[]
          | null
          | undefined;
      }
    | undefined;
};
```

Example:

```ts
export default defineHierarchy({
  filePatterns: ["*.toy"],
  languages: ["Toy"],
  prepare: ({ path, offset }) => ({ name: "main", path, offset }),
  call: { incoming: () => [], outgoing: () => [] }
});
```

### `defineHighlighting`

function. Semantic highlighting for files without a `grammar`, from `<name>.highlighting.ts`: each stretch `run` returns is painted in one of `styles`, which are keys of Settings > Editor > Color Scheme that inherit from the IDE's keys, so the user can recolor them and every theme colors them. Painted again as the user edits.

```ts
function defineHighlighting<const Styles extends Readonly<Record<string, HighlightStyle>>>(
  options: HighlightingDefinition<Styles>
): HighlightingDefinition<Styles>;
```

Example:

```ts
export default defineHighlighting({
  filePatterns: ["*.todo"],
  styles: { done: { inheritsFrom: "DEFAULT_LINE_COMMENT", fontStyle: FontStyle.ITALIC } },
  run: ({ text }) => matchRanges({ text, pattern: /^x .+$/gm }).map(range => ({ ...range, style: "done" }))
});
```

### `defineHover`

function. The documentation of the text under the pointer, or at the caret on quick documentation, from `<name>.hover.ts`: HTML for a range, or nothing.

```ts
function defineHover(options: HoverOptions): {
  filePatterns: string[];
  run: (
    position: import("../language.ts").DocumentPosition
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../language.ts").Hover | null | undefined
  >;
};
```

Example:

```ts
export default defineHover({
  filePatterns: ["*.md"],
  run({ text, offset }) {
    const word = wordAt({ text, offset });
    return word && { ...word, html: `<b>${word.text}</b>` };
  }
});
```

### `defineIconProvider`

function. Icons worked out in Node, from `<name>.file-icons.ts`: the IDE paints its own icon until `run` answers, keeps the answer until the file is saved or `refreshProviders("icons")` is called, and never waits while painting.

```ts
function defineIconProvider(options: IconProviderOptions): {
  filePatterns: string[];
  run: (
    file: import("../protocol/areas/language/document/file-icons.js").IconFile
  ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../protocol/areas/language/document/language-document.ts").IconSource | null | undefined
  >;
};
```

Example:

```ts
export default defineIconProvider({
  filePatterns: ["*.json"],
  run: ({ name }) => (name === "package.json" ? "AllIcons.Nodes.Module" : null)
});
```

### `defineIdeTests`

function. Tests of the plugin itself, from `<name>.ide-test.ts`: `intellij-svelte test` runs them in a real IDE with the plugin installed (`--watch` reruns a file as you edit it). Assert with `node:assert`.

```ts
function defineIdeTests(
  tests: IdeTests
): Readonly<
  Record<
    string,
    (context: import("../pipeline/kinds/execution/tests/ide-test-definition.js").IdeTestContext) => void | Promise<void>
  >
>;
```

Example:

```ts
export default defineIdeTests({
  "suggests TODO": async ({ openFile }) => {
    const file = await openFile({ name: "a.todo", text: "TO<caret>" });
    assert.ok((await file.complete()).includes("TODO"));
  }
});
```

### `defineIndex`

function. An index of your own, from `<name>.index.ts`: every match of a pattern in the files is kept under the text of its `key` group, and `queryIndex("<name>", key)` from `intellij-svelte/ide` finds it without reading any file. The patterns run in the IDE as it indexes, so they are data: no function runs there.

```ts
function defineIndex(options: IndexOptions): {
  filePatterns: string[];
  entries: {
    pattern: RegExp;
  }[];
};
```

Example:

```ts
export default defineIndex({
  filePatterns: ["*.md"],
  entries: [{ pattern: /^#+ (?<key>.+)$/m }]
});
```

### `defineInjection`

function. Another language inside strings or comments, from `<name>.injection.ts`: highlighted, checked and completed as that language. The pattern runs in the IDE, so it is data: no function runs there.

```ts
function defineInjection(options: InjectionOptions): {
  into: {
    filePatterns: string[];
    pattern: RegExp;
  };
  language: string;
  prefix?: string | undefined;
  suffix?: string | undefined;
};
```

Example:

```ts
export default defineInjection({
  into: { filePatterns: ["*.ts"], pattern: /\bsql`(?<code>[^`]*)`/ },
  language: "SQL"
});
```

### `defineInlayHints`

function. Small pictures inside the lines of a file, from `<name>.inlay-hints.ts`: each is an SVG or a PNG drawn before the character at `offset`, 16 by 16 unless it says otherwise. A `text` hint instead is one of the IDE's own inlay hints: Settings | Editor | Inlay Hints lists the plugin's hints under its name, with a switch, and a hint's menu turns them off.

```ts
function defineInlayHints(options: InlayHintsOptions): {
  filePatterns: string[];
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<readonly import("../language.ts").Inlay[]>;
};
```

Example:

```ts
export default defineInlayHints({
  filePatterns: ["*.css"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /#[0-9a-f]{6}\b/i }).map(({ start, text: color }) => ({
      offset: start,
      image: { svg: swatch(color) }
    }))
});
```

### `defineInlays`

const. The name of before the rename, kept for one minor version.

```ts
const defineInlays: typeof defineInlayHints;
```

Example:

```ts
export default defineInlayHints({ filePatterns: ["*.md"], run });
```

### `defineInlineCompletion`

function. Grey ghost text at the caret, taken with Tab, from `<name>.inline-completion.ts`. `run` returns the text, nothing, or an async iterable of its pieces to show them as they come; `signal` aborts when the user types on.

```ts
function defineInlineCompletion(options: InlineCompletionOptions): {
  filePatterns: string[];
  debounceMs?: number | undefined;
  run: (
    request: import("../language.ts").DocumentPosition,
    signal: AbortSignal
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../../pipeline/kinds/language/completion/inline-completion.js").InlineSuggestion
  >;
};
```

Example:

```ts
export default defineInlineCompletion({
  filePatterns: ["*.md"],
  run: ({ text, offset }) => (text.slice(0, offset).endsWith("TO") ? "DO: " : null)
});
```

### `defineIntentions`

const. The name of before the rename, kept for one minor version.

```ts
const defineIntentions: typeof defineCodeActions;
```

Example:

```ts
export default defineCodeActions({ filePatterns: ["*.md"], run });
```

### `defineJsonSchema`

function. A JSON Schema for the files it names, from `<name>.json-schema.ts`, like VS Code's `jsonValidation`: the IDE validates, completes and documents those files from it. `schema` is the schema itself or the `https` URL of one.

```ts
function defineJsonSchema(options: JsonSchemaOptions): {
  filePatterns: string[];
  schema: string | Readonly<Record<string, unknown>>;
  name?: string | undefined;
};
```

Example:

```ts
export default defineJsonSchema({
  filePatterns: ["toy.config.json"],
  schema: {
    type: "object",
    properties: { name: { type: "string", description: "The toy's name" } },
    required: ["name"]
  }
});
```

### `defineLanguageModelTool`

function. One tool the IDE's MCP server offers agents, from `<name>.language-model-tool.ts`, as VS Code's language model tools: `description` tells the model what it does, `inputSchema` (a zod object, or a JSON Schema) is the one schema of its arguments, and `run` is given them typed and checked. An object it returns reaches the agent as JSON.

```ts
function defineLanguageModelTool<const Schema extends ToolInputSchema>(
  options: LanguageModelToolOptions<Schema>
): LanguageModelToolOptions<Schema>;
```

Example:

```ts
export default defineLanguageModelTool({
  description: "Counts the TODO comments of a file",
  inputSchema: z.object({ path: z.string() }),
  run: async ({ input }) => String((await readFile(input.path, "utf8")).split("TODO").length - 1)
});
```

### `defineLogColumn`

function. A column of the VCS Log, from `<name>.vcs-log-column.ts`. `values` is given the commits the Log is about to show and returns one cell for each, in their order; the host keeps them until `refreshProviders("column")` or an edit.

```ts
function defineLogColumn(options: LogColumnOptions): {
  title: string;
  values: (
    commits: readonly import("./index.ts").LogCommit[]
  ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<readonly (string | null | undefined)[]>;
  isShownByDefault?: boolean | undefined;
};
```

Example:

```ts
export default defineLogColumn({
  title: "Ticket",
  values: commits => commits.map(({ subject }) => /[A-Z]+-\d+/.exec(subject)?.[0])
});
```

### `defineMarkers`

function. Icons in the gutter beside lines, from `<name>.markers.ts`. A click does one thing: opens the `target` (or lists several to choose from), runs `onClick({ path, line, offset })`, or shows the `popup` HTML; a right click lists the `menu`. `label` is what a screen reader says, `alignment` places the icon left, center or right.

```ts
function defineMarkers(options: MarkersOptions): {
  filePatterns: string[];
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../language.ts").LineMarker[] | null | undefined
  >;
};
```

Example:

```ts
export default defineMarkers({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /^# /m }).map(({ start }) => ({
      offset: start,
      label: "Run section",
      onClick: ({ line }) => run(line),
      menu: [{ title: "Copy", onClick: copy }]
    }))
});
```

### `definePanel`

function. Options of a panel (the IDE's tool window), from the module script of `<name>.panel.svelte`; all optional.

```ts
function definePanel(options: PanelOptions): {
  title?: string | undefined;
  location?: "bottom" | "left" | "right" | undefined;
  icon?: string | undefined;
};
```

Example:

```svelte
<script lang="ts" module>
  export const entrypoint = definePanel({ title: "Todo", location: PanelLocation.RIGHT });
</script>
```

### `definePostfixTemplates`

function. Postfix completion templates, from `<name>.postfix.ts`: typing `expression.key` and Tab turns the expression into what the key's `run` returns, as text or as `{ text, caret }`. `languages` are the IDE's ids of the files' languages.

```ts
function definePostfixTemplates(options: PostfixOptions): {
  filePatterns: string[];
  languages: string[];
  templates: Record<
    string,
    {
      example: string;
      description?: string | undefined;
      run: (
        context: import("../../pipeline/kinds/language/editing/templates/postfix.js").PostfixContext
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        string | import("../language.ts").PostfixResult | null | undefined
      >;
    }
  >;
};
```

Example:

```ts
export default definePostfixTemplates({
  filePatterns: ["*.txt"],
  languages: ["TEXT"],
  templates: { quote: { example: '"expr"', run: ({ expression }) => `"${expression}"` } }
});
```

### `defineProjectBadges`

function. A short text after the name of the files and folders in the project view whose name matches a pattern, from `<name>.badges.ts`.

```ts
function defineProjectBadges(options: ProjectBadgesOptions): Readonly<
  Record<
    string,
    | string
    | {
        text: string;
        color?: string | undefined;
      }
  >
>;
```

Example:

```ts
export default defineProjectBadges({
  "*.test.ts": "test",
  generated: { text: "generated", color: "#8d6e63" }
});
```

### `defineProjectTemplate`

function. A template of the New Project wizard, from the module script of `<name>.project-template.svelte`, in every IDE: IntelliJ IDEA lists it among its generators and gives the module a type of its own. The component is the wizard step; it gets `values` to bind to (`TemplateProps<typeof projectTemplate>`).

```ts
function defineProjectTemplate<Values extends object>(options: TemplateOptions<Values>): TemplateOptions<Values>;
```

Example:

```ts
export default defineProjectTemplate({
  title: "Todo app",
  values: { name: "todo" },
  generate: ({ values }) => ({ "README.md": `# ${values.name}` })
});
```

### `defineRefactorings`

function. Extract Variable, Extract Method, Introduce Constant, Inline, Move (`move`, given the destination) and Change Signature (`changeSignature`, given the new signature), from `<name>.refactoring.ts`. An extraction is given the selection as `start` and `end` and the `name` the user typed; `inline` is given the caret. Each returns edits as a rename does, or `{ error }`. Safe Delete needs a `grammar` language.

```ts
function defineRefactorings(options: RefactoringOptions): {
  filePatterns: string[];
  languages: string[];
  extractVariable?:
    | ((context: import("../../pipeline/kinds/language/editing/refactoring/refactoring.js").ExtractionContext) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
  extractMethod?:
    | ((context: import("../../pipeline/kinds/language/editing/refactoring/refactoring.js").ExtractionContext) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
  introduceConstant?:
    | ((context: import("../../pipeline/kinds/language/editing/refactoring/refactoring.js").ExtractionContext) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
  inline?:
    | ((position: import("../language.ts").DocumentPosition) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
  move?:
    | ((context: import("../../pipeline/kinds/language/editing/refactoring/refactoring.js").ExtractionContext) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
  changeSignature?:
    | ((context: import("../../pipeline/kinds/language/editing/refactoring/refactoring.js").ExtractionContext) =>
        | Promise<
            | readonly {
                path?: string | undefined;
                start: number;
                end: number;
                text: string;
              }[]
            | {
                readonly error: string;
              }
            | null
            | undefined
          >
        | readonly {
            path?: string | undefined;
            start: number;
            end: number;
            text: string;
          }[]
        | {
            readonly error: string;
          }
        | null
        | undefined)
    | undefined;
};
```

Example:

```ts
export default defineRefactorings({
  filePatterns: ["*.txt"],
  languages: ["TEXT"],
  extractVariable: ({ start, end, name }) => [{ start, end, text: `\${${name}}` }]
});
```

### `defineReferences`

function. Links from stretches of text to files or places in files, from `<name>.references.ts`: Ctrl+click follows one, and find usages on the target lists them, grouped by each link's `usageType`. A link's `role` (`ReferenceRole`) makes it Go to Implementation, Type Declaration or Super instead of Go to Declaration; several roles may cover the same text.

```ts
function defineReferences(options: ReferencesOptions): {
  filePatterns: string[];
  isCssUsage?: boolean | undefined;
  run: (
    document: import("../language.ts").LanguageDocument
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../language.ts").Reference[]
  >;
};
```

Example:

```ts
export default defineReferences({
  filePatterns: ["*.md"],
  run: ({ text, path }) =>
    matchRanges({ text, pattern: /\[\[(\w+)\]\]/ }).map(({ start, end, captures: [name] }) => ({
      start,
      end,
      target: { path: sibling(path, `${name}.md`) }
    }))
});
```

### `defineRename`

function. Rename (Shift+F6), from `<name>.rename.ts`: `prepare` says what is renamed at the caret (left out, the word there) and `run` returns the edits, each in this file or in the one its `path` names, or `{ error }` to refuse the name. They are made as one step to undo, and the dialog's "Preview the changes" shows them in the IDE's usage view first.

```ts
function defineRename(options: RenameOptions): {
  filePatterns: string[];
  prepare?:
    | ((
        position: import("../language.ts").DocumentPosition
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        import("../../pipeline/kinds/language/editing/refactoring/rename.js").RenamePreparation | null | undefined
      >)
    | undefined;
  run: (
    context: import("../../pipeline/kinds/language/editing/refactoring/rename.js").RenameContext
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    | readonly import("../language.ts").RenameEdit[]
    | {
        readonly error: string;
      }
    | null
    | undefined
  >;
};
```

Example:

```ts
export default defineRename({
  filePatterns: ["*.md"],
  run: ({ text, name, newName }) =>
    matchRanges({ text, pattern: new RegExp(`\\b${name}\\b`) }).map(range => ({ ...range, text: newName }))
});
```

### `defineRunAnything`

function. Commands for Run Anything (Ctrl twice), from `<name>.run-anything.ts`: typing the `prefix` (the entrypoint's name by default) and a space offers what `suggest` returns for the rest, and Enter gives the command to `run`, which the IDE does not wait for.

```ts
function defineRunAnything(options: RunAnythingOptions): {
  title?: string | undefined;
  prefix?: string | undefined;
  suggest?:
    | ((
        text: string
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("./index.ts").RunAnythingSuggestion[] | null | undefined
      >)
    | undefined;
  run: (command: string) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<void>;
};
```

Example:

```ts
export default defineRunAnything({
  suggest: text => ["staging", "production"].filter(target => target.startsWith(text)).map(command => ({ command })),
  run: command => deploy(command)
});
```

### `defineRunConfiguration`

function. A type of run configuration, from `<name>.run.ts`; only `run` is required. The options are persisted with each configuration and typed everywhere; `editor` is a Svelte component bound to them; `producer` offers configurations for files; the output of what `run` names shows in the Run tool window.

```ts
function defineRunConfiguration<Schema extends z.ZodObject>(
  definition: RunConfigurationDefinition<Schema>
): RunConfigurationDefinition<Schema>;
```

Example:

```ts
export default defineRunConfiguration({
  options: z.object({ script: z.string().default("dev") }),
  run: ({ options }) => ({ command: "npm", args: ["run", options.script] })
});
```

### `defineSdk`

function. An SDK type, from `<name>.sdk.ts`: the IDE lists it where SDKs are added, takes a folder that holds `executable` as one, and names it with the version the program prints. Everything is data, so the IDE never waits on the app.

```ts
function defineSdk(options: SdkOptions): SdkOptions;
```

Example:

```ts
export default defineSdk({
  name: "Deno",
  executable: "bin/deno",
  homes: ["~/.deno"]
});
```

### `defineSearch`

function. The plugin's own tab of Search Everywhere, from `<name>.search.ts`: `run` answers the query the user typed, and `omnibox` (from `intellij-svelte/web-apis`) adds suggestions to it; with those alone `run` may be left out.

```ts
function defineSearch(options: SearchOptions): {
  title?: string | undefined;
  run?:
    | ((search: {
        readonly query: string;
      }) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("../protocol/areas/navigation/search.js").SearchResult[]
      >)
    | undefined;
};
```

Example:

```ts
export default defineSearch({
  title: "Docs",
  run: ({ query }) => [
    { label: `Search the docs for ${query}`, url: `https://example.com/?q=${encodeURIComponent(query)}` }
  ]
});
```

### `defineServices`

function. A group of the Services tool window, from `<name>.services.ts`: `items` is asked when it shows and again after `refreshProviders("services")`; a double click opens an item's `path`, or calls `onOpen` with the item.

```ts
function defineServices(options: ServicesOptions): {
  title: string;
  items: () => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("./index.ts").ServiceItem[] | null | undefined
  >;
  onOpen?:
    | ((
        item: import("./index.ts").ServiceItem
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<void>)
    | undefined;
};
```

Example:

```ts
export default defineServices({
  title: "Dev servers",
  items: () =>
    servers.map(({ port }) => ({ id: String(port), label: `localhost:${port}`, icon: "AllIcons.Webreferences.Server" }))
});
```

### `defineSettingsPage`

function. Options of a settings page, from the module script of `<name>.settings.svelte`; all optional. The component saves as the user changes things (see `defineSettings` in `intellij-svelte/settings`), unless `hasApplyButton` is set: then it calls `useApplyButton` and saves when the user presses Apply or OK. `searchableKeywords` are words the Settings search finds the page by besides its title.

```ts
function defineSettingsPage(options: SettingsPageOptions): {
  title?: string | undefined;
  parent?: "appearance" | "build" | "build.tools" | "editor" | "language" | "project" | "root" | "tools" | undefined;
  isProjectLevel?: boolean | undefined;
  searchableKeywords?: string[] | undefined;
  hasApplyButton?: boolean | undefined;
};
```

Example:

```svelte
<script lang="ts" module>
  export const entrypoint = defineSettingsPage({
    title: "Todo",
    parent: SettingsParent.TOOLS,
    searchableKeywords: ["tasks", "reminders"],
    hasApplyButton: true
  });
</script>
```

### `defineSignatureHelp`

function. The parameter info popup (Ctrl+P, and typing `(`), from `<name>.signature-help.ts`: the signatures of the call the caret is in, with the parameter the caret is on.

```ts
function defineSignatureHelp(options: SignatureHelpOptions): {
  filePatterns: string[];
  run: (
    position: import("../language.ts").DocumentPosition
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    import("../index.ts").SignatureHelp | null | undefined
  >;
};
```

Example:

```ts
export default defineSignatureHelp({
  filePatterns: ["*.css"],
  run: () => ({ signatures: [{ label: "rgb(red, green, blue)", parameters: ["red", "green", "blue"] }] })
});
```

### `defineSourceControl`

function. A version control, from `<name>.vcs.ts`: a folder that holds `rootMarker` is a root, whose `changes` show in the Commit tool window, the gutter and the diff against `contentBefore`, and whose commits `commit` makes. `refreshProviders("vcs")` has the IDE ask again after the state changed outside the IDE.

```ts
function defineSourceControl(options: SourceControlOptions): SourceControlOptions;
```

Example:

```ts
export default defineSourceControl({
  name: "Snapshots",
  rootMarker: ".snapshots",
  changes: root => compare(root),
  contentBefore: path => readSnapshot(path),
  commit: save
});
```

### `defineSpelling`

function. What the spellchecker accepts and where it looks, from `<name>.spelling.ts`: `words` are accepted in every file, and `run` says, for the files of `filePatterns`, which stretches to check (`check`, the whole text when left out) and which to leave alone (`ignore`). Answers are kept per version of a document and never waited for on the UI thread.

```ts
function defineSpelling(options: SpellingOptions): {
  words?: readonly string[] | undefined;
  filePatterns?: string[] | undefined;
  run?:
    | ((
        document: import("../language.ts").LanguageDocument
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        import("../index.ts").SpellingRanges | null | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineSpelling({
  words: ["svelte", "runes"],
  filePatterns: ["*.md"],
  run: ({ text }) => ({ ignore: matchRanges({ text, pattern: /`[^`]*`/ }) })
});
```

### `defineStatusBarItem`

function. A status bar item, from `<name>.status-bar.ts` or the module script of `<name>.status-bar.svelte`; every option is optional. The returned item has `update`, which changes what the user sees at once (no polling).

```ts
function defineStatusBarItem(options: StatusBarItemOptions): import("../../ide/ui/status-bar.js").StatusBarWidget;
```

Example:

```ts
const statusBar = defineStatusBarItem({ text: "Todo: 0", onClick: () => sidePanel.open({ id: "Todo" }) });
statusBar.update({ text: "Todo: 3", tooltip: "3 open" });
export default statusBar;
```

### `defineStatusBarWidget`

function. A status bar item, as an older plugin writes it in `<name>.statusbar.ts`; the build reads `displayName`, `anchor` and `position` as `title`, `alignment` and `priority`.

```ts
function defineStatusBarWidget(options: StatusBarWidgetOptions): import("../ide/index.ts").StatusBarWidget;
```

Example:

```ts
// before: export const statusBar = defineStatusBarWidget({ displayName: "Todo" })
export default defineStatusBarItem({ title: "Todo" });
```

### `defineStructure`

function. The outline of a document, from `<name>.structure.ts`: the Structure tool window and the breadcrumbs show it.

```ts
function defineStructure(options: StructureOptions): {
  filePatterns: string[];
  languages?: string[] | undefined;
  run: (
    document: import("./language.ts").LanguageDocument
  ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../protocol/areas/navigation/document-symbols.js").DocumentSymbol[]
  >;
};
```

Example:

```ts
export default defineStructure({
  filePatterns: ["*.toy"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /^task (\w+)$/m }).map(({ start, end, captures: [name] }) => ({ name, start, end }))
});
```

### `defineSurround`

function. Surround With (Ctrl+Alt+T), from `<name>.surround.ts`: `templates` by key, each turning the selection into what its `run` returns (text or `{ text, caret }`), and `components`, the ones valid around the selection (the set completion offers after `<`), each becoming "Surround with <Name>", wrapping the selection in `<Name attributes>…</Name>`. A component is a name or `{ name, attributes?, label? }`.

```ts
function defineSurround(options: SurroundOptions): {
  filePatterns: string[];
  languages: string[];
  templates?:
    | Record<
        string,
        {
          description: string;
          run: (
            context: import("../../pipeline/kinds/language/editing/templates/surround.js").SurroundContext
          ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
            string | import("../language.ts").PostfixResult | null | undefined
          >;
        }
      >
    | undefined;
  components?:
    | ((
        document: import("../language.ts").DocumentPosition,
        input: import("../../pipeline/kinds/language/editing/templates/surround.js").SurroundComponentsInput
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        | readonly import("../../pipeline/kinds/language/editing/templates/surround.js").SurroundComponent[]
        | null
        | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineSurround({
  filePatterns: ["*.svelte"],
  languages: ["SvelteHTML"],
  components: () => ["Card", { name: "Button", attributes: 'variant="accent"' }]
});
```

### `defineSurroundTemplates`

function. The name of before the rename, kept for one minor version.

```ts
function defineSurroundTemplates(options: SurroundOptions): {
  filePatterns: string[];
  languages: string[];
  templates?:
    | Record<
        string,
        {
          description: string;
          run: (
            context: import("../pipeline/kinds/language/editing/templates/surround.js").SurroundContext
          ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
            string | import("./language.ts").PostfixResult | null | undefined
          >;
        }
      >
    | undefined;
  components?:
    | ((
        document: import("./language.ts").DocumentPosition,
        input: import("../pipeline/kinds/language/editing/templates/surround.js").SurroundComponentsInput
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        | readonly import("../pipeline/kinds/language/editing/templates/surround.js").SurroundComponent[]
        | null
        | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineSurround({ filePatterns: ["*.js"], templates });
```

### `defineSymbols`

function. Names for Go to Class, Symbol and File (and Search Everywhere), from `<name>.symbols.ts`. Return every name: the IDE does the matching, and asks again after files change.

```ts
function defineSymbols(options: SymbolsOptions): {
  run: () => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../protocol/areas/navigation/workspace-symbols.js").WorkspaceSymbol[]
  >;
};
```

Example:

```ts
export default defineSymbols({
  run: () => [{ name: "Alpha", path: "/notes/a.md", start: 0, goTo: GoTo.CLASS }]
});
```

### `defineTemplateFunctions`

function. Functions for the variables of live templates, from `<name>.template-functions.ts`: a template writes `expression="shout(NAME)"`. The IDE waits for the answer as the user types, so answer at once.

```ts
function defineTemplateFunctions(options: TemplateFunctionsOptions): {
  functions: Record<
    string,
    {
      signature?: string | undefined;
      run: (
        context: import("../../pipeline/kinds/language/editing/templates/template-functions.js").TemplateFunctionContext
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<string | null | undefined>;
    }
  >;
};
```

Example:

```ts
export default defineTemplateFunctions({
  functions: { shout: { run: ({ args: [text = ""] }) => text.toUpperCase() } }
});
```

### `defineTerminalLinks`

function. Links in the output of run and build consoles, from `<name>.terminal-links.ts`.

```ts
function defineTerminalLinks(options: TerminalLinksOptions): {
  contains?: string[] | undefined;
  run: (
    line: string
  ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
    readonly import("../../pipeline/kinds/execution/console-links.js").TerminalLink[] | null | undefined
  >;
};
```

Example:

```ts
export default defineTerminalLinks({
  contains: ["TODO-"],
  run: line => matchRanges({ text: line, pattern: /TODO-\d+/ }).map(({ start, end }) => ({ start, end, url: board }))
});
```

### `defineTests`

function. Which file tests which, from `<name>.tests.ts`: Navigate > Test (Ctrl+Shift+T) opens what `findTests` returns, and from a file `testPatterns` call a test, Navigate > Test Subject opens what `findSubject` returns. When nothing is found, Create New Test writes the file `createTest` returns and opens it. Paths are absolute or relative to the file's folder.

```ts
function defineTests(options: TestFilesOptions): {
  filePatterns: string[];
  testPatterns?: string[] | undefined;
  findTests?:
    | ((
        path: string
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<readonly string[] | null | undefined>)
    | undefined;
  findSubject?:
    | ((
        path: string
      ) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<readonly string[] | null | undefined>)
    | undefined;
  createTest?:
    | ((subject: {
        path: string;
      }) => import("../pipeline/kinds/language/language-kind.ts").MaybePromise<
        import("./index.ts").CreatedTest | null | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineTests({
  filePatterns: ["*.ts"],
  findTests: path => [path.replace(/\.ts$/u, ".test.ts")],
  createTest: ({ path }) => ({ path: path.replace(/\.ts$/u, ".test.ts"), text: "" })
});
```

### `defineTheme`

function. A theme of the IDE, from `<name>.theme.ts`; only `name` is required. The build writes the `.theme.json`, the editor colour scheme and the `plugin.xml` lines. Leave `isDark` out and the file makes a light and a dark theme, each taking its side of every `light-dark(#light, #dark)` colour. Under `dev` an edit applies live. `<name>.theme.svelte` writes the look as CSS instead.

```ts
function defineTheme<const Palette extends ThemePalette = ThemePalette>(
  options: ThemeOptions<Palette>
): ThemeOptions<Palette>;
```

Example:

```ts
export default defineTheme({
  name: "Dusk",
  colors: { accent: "light-dark(#3574f0, #548af7)" },
  ui: { "Button.default.startBackground": "accent" }
});
```

### `defineToolbarItem`

function. An item of the IDE's top bar, from the module script of `<name>.toolbar.svelte`; every option is optional. The component is the item, sized by its own CSS.

```ts
function defineToolbarItem(options: ToolbarItemOptions): {
  placement?: "center" | "left" | "right" | undefined;
  title?: string | undefined;
  description?: string | undefined;
};
```

Example:

```svelte
<script lang="ts" module>
  export const entrypoint = defineToolbarItem({ placement: ToolbarPlacement.CENTER, title: "Pomodoro" });
</script>
```

### `defineToolbarWidget`

function. A toolbar item, as an older plugin writes it; the build reads `text` as `title`.

```ts
function defineToolbarWidget(options: ToolbarWidgetOptions): ToolbarWidgetOptions;
```

Example:

```ts
// before: export const toolbar = defineToolbarWidget({ text: "Pomodoro" })
export const entrypoint = defineToolbarItem({ title: "Pomodoro" });
```

### `defineToolWindow`

function. A panel, as an older plugin writes it in `<name>.toolwindow.svelte`; the build reads `anchor` as `location`.

```ts
function defineToolWindow(options: ToolWindowOptions): ToolWindowOptions;
```

Example:

```ts
// before: export const toolWindow = defineToolWindow({ anchor: ToolWindowAnchor.LEFT })
export const entrypoint = definePanel({ location: PanelLocation.LEFT });
```

### `defineTreeDecorator`

const. The name of before the rename, kept for one minor version.

```ts
const defineTreeDecorator: typeof defineFileDecorations;
```

Example:

```ts
export default defineFileDecorations({ filePatterns: ["*.md"], run });
```

### `defineTypingRules`

function. What the editor does as you type, from `<name>.typing.ts`. The rules run inside the IDE, so typing never waits; `onTyped` runs in Node afterwards and its edits are dropped if you typed on.

```ts
function defineTypingRules(options: TypingRulesOptions): {
  filePatterns: string[];
  autoClosingPairs?:
    | readonly {
        open: string;
        close: string;
      }[]
    | undefined;
  replacements?:
    | readonly {
        typed: string;
        insert: string;
      }[]
    | undefined;
  onEnterRules?:
    | readonly {
        beforeText: RegExp;
        appendText: string;
      }[]
    | undefined;
  triggerCharacters?: readonly string[] | undefined;
  onTyped?:
    | ((
        event: import("../language.ts").TypedEvent,
        signal: AbortSignal
      ) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<
        readonly import("../language.ts").TextEdit[] | null | undefined
      >)
    | undefined;
};
```

Example:

```ts
export default defineTypingRules({
  filePatterns: ["*.md"],
  autoClosingPairs: [{ open: "**", close: "**" }],
  onEnterRules: [{ beforeText: /^\s*> /, appendText: "> " }]
});
```

### `defineUriHandler`

function. The plugin's links, from `uri-handler.ts`: the IDE opens `jetbrains://<ide>/<plugin id>/<path>?<query>` (from a browser, a terminal or another app) and `run` is given it as a `URL`, as VS Code's `window.registerUriHandler` is given `vscode://<publisher>.<name>/...`. A throw shows its message to the user.

```ts
function defineUriHandler(options: UriHandlerOptions): {
  run: (url: URL) => import("../../pipeline/kinds/language/language-kind.ts").MaybePromise<void>;
};
```

Example:

```ts
export default defineUriHandler({
  run(url) {
    if (url.pathname.endsWith("/open")) openTodo(url.searchParams.get("id"));
  }
});
```

### `defineValuePictures`

function. `<name>.values.ts`: one page per value of an attribute, shown everywhere the value is: the hover page, the documentation of its completion row and, with the value's picture, the row's icon and a gutter icon beside each line that writes it, all composed by one path from what the plugin supplies per value (an SVG, a description, a link). A value without an SVG is listed text-only. The file is the hover, completion and markers provider of those values at once; its pages read like {@link defineSymbolDocs } value pages.

```ts
function defineValuePictures({ filePatterns, picture, values }: ValuePicturesOptions): {
  filePatterns: readonly string[];
  pageAt: ({ text, offset }: { text: string; offset: number }) =>
    | {
        start: number;
        end: number;
        value: string;
        svg?: string;
        html: string;
      }
    | undefined;
  hover: {
    filePatterns: readonly string[];
    run: ({ text, offset }: { text: string; offset: number }) => {
      start: number;
      end: number;
      html: string;
    } | null;
  };
  completion: {
    filePatterns: readonly string[];
    triggerCharacters: readonly ['"', "'", " "];
    run: ({ text, offset }: { text: string; offset: number }) => {
      label: string;
      image?: {
        svg: string;
      };
      documentation: string;
      enrich: boolean;
      insertText: string;
      replaceStart: number;
      replaceEnd: number;
    }[];
  };
  markers: {
    filePatterns: readonly string[];
    run: ({ text }: { text: string }) => {
      offset: number;
      icon: {
        svg: string;
      };
      tooltip: string;
      popup: string;
    }[];
  };
};
```

Example:

```ts
// entrypoints/stretch.values.ts
const STRETCH = { Fill: { svg: FILL_SVG, url: "https://learn.microsoft.com/…/stretch" }, None: { svg: NONE_SVG } };
export default defineValuePictures({
  filePatterns: ["*.svelte"],
  picture: ({ attribute, value }) => (attribute === "stretch" ? STRETCH[value] : undefined),
  values: ({ attribute }) => (attribute === "stretch" ? Object.keys(STRETCH) : [])
});
```

### `defineVcs`

const. The name of before the rename, kept for one minor version.

```ts
const defineVcs: typeof defineSourceControl;
```

Example:

```ts
export default defineSourceControl({ name: "Toy", root });
```

### `DiagnosedDocument`

type. A document with the values the user gave the inspection's settings.

```ts
type DiagnosedDocument<Options = Record<string, InspectionValue>> = LanguageDocument & {
  readonly options: InspectionValues<Options>;
};
```

### `Diagnostic`

type. One problem in a document, as a provider writes it.

```ts
type Diagnostic = {
  message: string;
  start: number;
  end: number;
  severity?: "warning" | "error" | "weakWarning" | "information";
  tags?: ("unused" | "deprecated")[];
  related?: { start: number; end: number; message: string; path?: string | undefined }[];
  fixes?: readonly DiagnosticFix[];
};
```

### `DiagnosticFix`

type. A way to repair a problem, as a provider writes it: a fix, and where it is offered.

```ts
type DiagnosticFix = Fix & {
  readonly scope?: FixScope;
};
```

### `DiagnosticSeverity`

enum. How serious a problem is, as the editor shows it: the inspection `level` of the IntelliJ Platform. One of `DiagnosticSeverity`'s values.

```ts
const DiagnosticSeverity = {
  ERROR: "error",
  WARNING: "warning",
  WEAK_WARNING: "weakWarning",
  INFORMATION: "information"
} as const;
```

### `DiagnosticsOptions`

type. The options of a diagnostics provider as an entrypoint writes them, before the defaults are filled in.

```ts
type DiagnosticsOptions = {
  filePatterns: string[]; // Globs naming the files the inspection covers, for example `["*.md"]`.
  run: (document: DiagnosedDocument<Record<string, string | number | boolean>>) => MaybePromise<readonly Diagnostic[]>; // Checks a document and returns its problems.
  shortName?: string; // The `shortName` of the inspection, unique in the IDE; by default the plugin's id and the file's name.
  displayName?: string; // The `displayName` in Settings > Editor > Inspections; by default the file's name in words.
  description?: string; // HTML shown beside the inspection in the settings: its inspection description.
  level?: "warning" | "error" | "weakWarning" | "information"; // The `level` of the inspection: the severity of a problem that names none, until the user changes it in the settings. (default: DiagnosticSeverity.WARNING)
  isEnabledByDefault?: boolean; // The `enabledByDefault` of the inspection: whether it is on until the user turns it off in the settings. (default: true)
  options?: Record<
    string,
    | string
    | number
    | boolean
    | { value: string | number | boolean; label?: string | undefined; choices?: string[] | undefined }
  >; // The inspection's own settings, shown beside it in Settings > Editor > Inspections; `run` reads the user's values from `document.options`.
};
```

### `DiagnosticTag`

enum. How the editor draws a problem beyond its severity, as LSP's `DiagnosticTag` names them: unused code is greyed out, deprecated code struck through (`ProblemHighlightType.LIKE_UNUSED_SYMBOL` and `LIKE_DEPRECATED`). One of `DiagnosticTag`'s values.

```ts
const DiagnosticTag = {
  UNUSED: "unused",
  DEPRECATED: "deprecated"
} as const;
```

### `DocumentPosition`

type. A document and a place in it: what the `run` of a completion or hover provider is given.

```ts
type DocumentPosition = LanguageDocument & {
  readonly offset: number;
};
```

### `DocumentSymbol`

type. A part of a document that has a name (a heading, a block, a function) and the parts inside it. `start..end` is the whole part, which breadcrumbs follow the caret by; `nameStart` is where navigating to it puts the caret.

```ts
type DocumentSymbol = TextRange & {
  readonly name: string;
  readonly detail?: string | undefined;
  readonly icon?: IconSource | undefined;
  readonly nameStart?: number | undefined;
  readonly children?: readonly DocumentSymbol[] | undefined;
};
```

### `EditorActionAnswer`

type. What an editor action returns: the edits, and where the caret goes once they are in.

```ts
type EditorActionAnswer = {
  edits?: { start: number; end: number; text: string }[]; // (default: [])
  caret?: number;
};
```

### `EditorActionEvent`

type. What `joinLines` and `smartEnter` are given: the document after the IDE's own action, and the caret.

```ts
type EditorActionEvent = LanguageDocument & {
  readonly offset: number;
};
```

### `EditorActionsOptions`

type. The editor actions of an entrypoint as it writes them.

```ts
type EditorActionsOptions = {
  filePatterns: string[];
  selectionRanges?: Ranges; // Every stretch Extend Selection (Ctrl+W) may grow to, in any order; the IDE picks those around the caret.
  statements?: Ranges; // The statements of the document: Move Statement Up/Down swaps the one at the caret with its neighbour.
  joinLines?: (event: EditorActionEvent) => Answer; // After the IDE's Join Lines; `offset` is where the lines met.
  smartEnter?: (event: EditorActionEvent) => Answer; // On Complete Current Statement (Ctrl+Shift+Enter), with the caret where it was.
  paste?: (event: PasteEvent) => Answer; // After a paste, with the pasted text in the document from `start` to `offset`.
};
```

### `EditorDocument`

interface. The document of the file a custom editor shows, as the IDE holds it, unsaved changes included.

```ts
interface EditorDocument {
  path: string; // The absolute path of the file: what `applyEdits` and `scrollTo` of `intellij-svelte/ide` take.
  text: string; // The whole text; empty for a file that has none (a binary one).
  version: number; // Changes with every change of the text; pass it to `applyEdits` so edits counted in an old text are refused.
  languageId: string; // The IDE's id of the file's language; empty for a file that has no text.
}
```

### `EditorOptions`

type. The options of a custom editor as an entrypoint writes them.

```ts
type EditorOptions = {
  filePatterns: string[]; // Globs on the name of the files the editor opens, for example `["*.csv"]`.
  title?: string; // The name of the editor, shown on its tab (the file's name when left out).
  placement?: "replace" | "beside"; // Whether the component replaces the text editor or sits beside it (`beside` when left out). (default: EditorPlacement.BESIDE)
};
```

### `EditorPlacement`

enum. How a custom editor stands next to the text editor of a file. One of `EditorPlacement`'s values.

```ts
const EditorPlacement = {
  REPLACE: "replace",
  BESIDE: "beside"
} as const;
```

### `EditorPreview`

interface. One thing drawn inside the editor: give `image`, `color` or `text` for an attachment beside `range`; with none of them, only the type's styling and the hover show.

```ts
interface EditorPreview<TypeName extends string = string> {
  range: TextRange; // The text the preview belongs to, as offsets of the document's text; the hover covers it.
  type?: TypeName | typeof DEFAULT_PREVIEW_TYPE | undefined; // Which of the provider's `types` styles the range; `"default"` when not given.
  placement?: PreviewPlacement | undefined; // Where the attachment goes; `"before"` when not given.
  image?: LanguageImage | undefined; // A picture: `{ svg }`, `{ png }`, `{ dataUri }`, `{ glyph }` or `{ text, fontFamily }` (see `LanguageImage`).
  color?: string | undefined; // A colour, drawn as a square of it: `#rrggbb`, `#rrggbbaa`, a theme colour's name or `light-dark(a, b)`.
  text?: string | undefined; // Characters, such as an emoji or a glyph of an icon font.
  fontFamily?: string | undefined; // The font of `text`, which must be installed on the machine; the editor's font when not given.
  hover?: string | undefined; // Text, or HTML starting with `<html>`, shown while the pointer rests on the range or the attachment.
  renderOptions?: PreviewStyle | undefined; // This preview's own style, merged over its type's.
}
```

### `EditorPreviewsController`

interface. Drives the previews of one provider from the plugin's own code.

```ts
interface EditorPreviewsController<TypeName extends string = string> {
  types: ReadonlyMap<TypeName | typeof DEFAULT_PREVIEW_TYPE, PreviewStyle>; // The styles, by the names in `types` (and `"default"`).
  enabled: boolean; // Off clears every editor and stops drawing until it is on again.
  refresh: (document?: Pick<LanguageDocument, "path">) => void; // Asks `find` again: for the document at this path, or every open one.
  clear: (document?: Pick<LanguageDocument, "path">) => void; // Clears the previews of the document at this path, or of every one, until the next `refresh`.
  previewsOf: (document: LanguageDocument) => Promise<readonly EditorPreview<TypeName>[]>; // What `find` answers for the document now, through the same filters as a drawing.
}
```

### `EditorPreviewsFind`

interface. What `find` is given besides the document.

```ts
interface EditorPreviewsFind {
  hasHover: boolean; // Whether hovers are answered at all (`hasHover`); `find` may skip working them out when not.
}
```

### `EditorPreviewsOptions`

interface. What to draw inside the editors of some files, from `<name>.previews.ts`.

```ts
interface EditorPreviewsOptions<TypeName extends string = string> {
  filePatterns: readonly string[]; // Globs on the file name (`*.css`, `*.{ts,js}`): the files to draw in.
  types?: Readonly<Record<TypeName, PreviewStyle>> | undefined; // The styles of the ranges, by name; `"default"` is unstyled unless given.
  find: (document: LanguageDocument, found: EditorPreviewsFind) => MaybePromise<readonly EditorPreview<TypeName>[]>; // The previews of a document. Asked again after an edit, and when `onDidChange` fires.
  onDidChange?: PreviewsChangeEvent | undefined; // Fires when `find` would answer differently for a reason of the plugin's own, such as `settings.subscribe`.
  hasHover?: boolean | undefined; // Whether the previews' hovers are shown; on when not given.
  isEnabled?: boolean | undefined; // Whether it starts drawing; on when not given.
  onPreviews?: (controller: EditorPreviewsController<TypeName>) => void; // Gets the controller, to refresh, clear or turn off the previews from actions and settings.
}
```

### `EditorProps`

interface. The props of a custom editor's component.

```ts
interface EditorProps {
  document: EditorDocument; // The document of the tab's file; it changes in place as the text does.
}
```

### `EditorTabsOptions`

type. What an editor tabs entrypoint exports: file-name patterns, each mapped to a colour or `{ color, tooltip }`.

```ts
type EditorTabsOptions = {
  readonly [x: string]: string | { color?: string | undefined; tooltip?: string | undefined };
};
```

### `ErrorReport`

type. An error the user reports, as `submit` is given it.

```ts
type ErrorReport = {
  message: string; // The error's message, as the IDE's error list shows it. (default: null)
  stack: string; // The error's stack trace, every cause included.
  comment: string; // What the user wrote about what they were doing; empty when they wrote nothing.
  pluginVersion: string;
  ideVersion: string; // The IDE's name and full version, as `WebStorm 2026.3 (WS-263.1234)`.
};
```

### `ErrorReporterOptions`

type. The options of `error-reporter.ts`.

```ts
type ErrorReporterOptions = {
  submit: Submit; // Sends one report, off the UI thread while the IDE shows progress; a throw tells the user it failed.
  title?: string; // The text of the IDE's report button; "Report to <plugin name>" when left out.
  privacyNotice?: string; // A line the error dialog shows under the button, such as what is sent and where.
};
```

### `ExtensionDefinition`

interface. An extension, as `defineExtension` returns it and the build reads it.

```ts
interface ExtensionDefinition<Name extends PointName = PointName> {
  point: Name;
  implementation: ExtensionImplementation<Name>;
  options: ExtensionOptions<Name> | undefined;
}
```

### `ExtensionOptions`

interface. What an extension may say besides its methods.

```ts
interface ExtensionOptions<Name extends PointName> {
  id?: string; // The id of the extension in logs and `plugin.xml`; by default the file's name.
  attributes?: AttributesOf<Name>; // XML attributes of the point's element, such as a tool window's `id`.
  waits?: MethodWaits<Name>;
  needs?: readonly ExtensionNeed[]; // What the methods have nothing useful to say without: `["index"]` when they search the project by name, resolve a reference or call `queryIndex`. The names are those of `hasCapability`. Without it the IDE may also call the extension in a project that has no index, because the IDE is still building it or never will. With it, a point that looks at this leaves the extension out there. A method that merely does better with an index asks `hasCapability("index")` instead. A point whose base type always runs without an index refuses `["index"]`.
}
```

### `ExtensionPointOptions`

interface. What `<name>.point.ts` says about the point other plugins extend.

```ts
interface ExtensionPointOptions {
  name: string; // The short name: other plugins register under `<name implementation="..."/>`, in your plugin id's namespace.
  area?: ExtensionPointArea; // One set of implementations for the IDE (the default), or one per project.
  methods: Readonly<Record<string, PointMethod>>; // What each implementation has, by method name.
}
```

### `ExtractionContext`

type. What an extraction is given: the document, the selection as `start` and `end`, and the name the user typed.

```ts
type ExtractionContext = DocumentPosition &
  TextRange & {
    readonly name: string;
  };
```

### `FacetOptions`

interface. What a facet says of itself.

```ts
interface FacetOptions {
  name: string; // The name the IDE shows the facet under: `"Deno"`.
  detect?: string; // A file name that marks a module of this kind: the IDE then offers to add the facet to it.
  icon?: string; // An icon of the IDE (`"AllIcons.Nodes.Module"`) or an `.svg`/`.png` file of the project.
  settings?: string; // The name of a `<name>.settings.svelte` entrypoint to show as the facet's tab.
}
```

### `FileDecorationsOptions`

type. The options of a tree decorator as an entrypoint writes them.

```ts
type FileDecorationsOptions = {
  filePatterns: string[]; // Globs on the name of a file or folder, such as `*.md` or `*`.
  run?: TreeRun;
  children?: TreeChildren; // The nodes put under a file or folder: groups, its own files moved into them, or nodes of your own.
};
```

### `FileIconsOptions`

type. What a file icons entrypoint exports: file-name patterns, each mapped to an icon; the first match wins.

```ts
type FileIconsOptions = { readonly [x: string]: string };
```

### `Fix`

interface. A fix as a provider writes it: its title in the Alt+Enter menu, the edits it makes in one undoable step (in any files), where the caret or selection goes after, and a `command` run once the edits are made.

```ts
interface Fix {
  title: string; // The entry in the Alt+Enter menu.
  edits?: readonly FixEdit[]; // The replacements, the offsets of the offered file's edits counted in the text the provider was given. (default: [])
  selection?: { readonly start: number; readonly end?: number }; // Where the caret goes in the offered file after the edits, counted in the text they leave; `end` selects.
  command?: (context: FixContext) => unknown; // Runs in the app once the edits are made (or alone): a dialog, a request, a follow-up edit.
}
```

### `FixContext`

interface. The file a fix was offered in, which its `command` is given.

```ts
interface FixContext {
  path: string; // The absolute path of the file.
}
```

### `FixEdit`

type. One replacement a fix makes: in the file the fix was offered in, or with `path` in another one.

```ts
type FixEdit = TextEdit & {
  readonly path?: string;
};
```

### `FixScope`

enum. Where a fix is offered: on the problem it belongs to (the default), or anywhere in the file. One of `FixScope`'s values.

```ts
const FixScope = {
  RANGE: "range",
  FILE: "file"
} as const;
```

### `FoldingOptions`

type. The options of a folding provider as an entrypoint writes them.

```ts
type FoldingOptions = {
  filePatterns: string[];
  run: FoldingRun;
};
```

### `FoldingRange`

type. A stretch of the document the editor can fold, from `start` up to but not including `end`.

```ts
type FoldingRange = {
  start: number;
  end: number;
  placeholder?: string; // What stands for the text while it is folded. (default: "...")
  isCollapsed?: boolean; // Folded when the file opens. (default: false)
};
```

### `FontStyle`

enum. The font style of text, as the `fontType` of `TextAttributes` (`Font.PLAIN`, `BOLD`, `ITALIC` and both) in the CSS words. One of `FontStyle`'s values: each colour of a text attribute is a hex colour or a name of `colors`.

```ts
const FontStyle = {
  PLAIN: "normal",
  BOLD: "bold",
  ITALIC: "italic",
  BOLD_ITALIC: "bold italic"
} as const;
```

### `FormatContext`

type. What a formatter's `run` is given: the document and the IDE's code style for its file.

```ts
type FormatContext = LanguageDocument & Readonly<FormatStyle>;
```

### `FormatRangeContext`

type. What `formatRange` is given: the formatter's context and the selection, as `start` and `end`.

```ts
type FormatRangeContext = FormatContext & TextRange;
```

### `FormatterOptions`

type. The options of a formatter entrypoint as it writes them.

```ts
type FormatterOptions = {
  filePatterns: string[];
  run: FormatterRun;
  name?: string; // What the IDE calls the formatter in its messages; left out, the entrypoint's name.
  formatRange?: FormatterRangeRun;
  optimizeImports?: FormatterRun;
};
```

### `GoTo`

enum. Which of the IDE's Go to lists a symbol is in. A class is in Go to Symbol too, as the IDE's own are. One of `GoTo`'s values.

```ts
const GoTo = {
  SYMBOL: "symbol",
  CLASS: "class",
  FILE: "file"
} as const;
```

### `GroupAnchor`

enum. Where in its parent a group of the plugin goes: the `anchor` of `add-to-group`. One of `GroupAnchor`'s values.

```ts
const GroupAnchor = {
  FIRST: "first",
  LAST: "last"
} as const;
```

### `GutterAlignment`

enum. Where in the gutter an icon stands, as `GutterIconRenderer.Alignment` of the IntelliJ Platform: on the left, in the middle beside the line numbers, or on the right next to the text. One of `GutterAlignment`'s values.

```ts
const GutterAlignment = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right"
} as const;
```

### `GutterClick`

type. A click in the gutter, as an `onClick` gets it: the file, and the line (from zero) and offset clicked.

```ts
type GutterClick = Omit<GutterClickMessage, "clickId">;
```

### `GutterFile`

interface. The file a gutter provider looks at.

```ts
interface GutterFile extends ProducerFile {
  text: string;
}
```

### `GutterIcon`

type. A gutter icon as an author writes it.

```ts
type GutterIcon = {
  icon: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | { ...; } | { ...; };
  tooltip?: string;
  label?: string;
  alignment?: "left" | "center" | "right";
  popup?: string; // HTML shown under the pointer on a click; an `<img>` may name `AllIcons.…`, a `data:` picture or a `public/` file.
  onClick?: GutterClickFunction;
  menu?: { title: string; onClick: GutterClickFunction; icon?: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | ... 2 more ... | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?:...; // (default: [])
};
```

### `GutterMenuEntry`

type. An entry of a gutter icon's right-click menu.

```ts
type GutterMenuEntry = {
  title: string;
  onClick: GutterClickFunction;
  icon?: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | { ...; } | { ...; };
};
```

### `GutterRun`

interface. A run icon beside the line of `offset`, and the configuration a click runs.

```ts
interface GutterRun<Input> extends ProducedConfiguration<Input> {
  offset: number;
  test?: readonly string[]; // The suites and name of the test on this line: the icon then shows its last result.
}
```

### `GutterTextLine`

type. One line of a gutter text column, as a provider writes it.

```ts
type GutterTextLine = {
  line: number;
  text: string;
  tooltip?: string;
  color?: string;
  background?: string;
  isBold?: boolean;
  isItalic?: boolean;
  onClick?: GutterClickFunction;
  menu?: { title: string; onClick: GutterClickFunction; icon?: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | ... 2 more ... | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?:...; // (default: [])
};
```

### `GutterTextOptions`

type. The options of a gutter text provider as an entrypoint writes them.

```ts
type GutterTextOptions = {
  filePatterns: string[];
  run: GutterTextRun;
};
```

### `Handle`

type. An object of the IDE the platform passes to a method, live: its methods are bridge calls that answer with a promise, and it can be passed to any other call or answered back. While the IDE waits for the method's answer those calls run on the waiting thread, under its locks. The object is let go of when nothing holds the handle. A class without generated typings is called with `bridge.call({ kind: "method", target, member })`.

```ts
type Handle<Type extends string> = ClassTyping<Type> &
  (Type extends keyof HandleProjections ? HandleProjections[Type] : unknown);
```

Example:

```ts
isAvailable: async (file: Handle<"com.intellij.psi.PsiFile">) => (await file.getName()).endsWith(".md");
```

### `HexColor`

type. A colour as the IDE reads it: `#rrggbb`, or `#rrggbbaa` where the IDE allows transparency.

```ts
type HexColor = `#${string}`;
```

### `HierarchyItem`

type. One node of a hierarchy: a name and the place it opens.

```ts
type HierarchyItem = {
  name: string;
  path: string; // The file the item is in, by its full path.
  offset: number; // Where in that file; opening the node puts the caret there.
  detail?: string; // Shown beside the name, such as the module.
  data?: string | number | boolean | z.core.util.JSONType[] | { [key: string]: z.core.util.JSONType }; // Anything the next step needs; it comes back with the item.
};
```

### `HierarchyOptions`

type. The options of a hierarchy entrypoint as it writes them.

```ts
type HierarchyOptions = {
  filePatterns: string[];
  languages: string[]; // The IDE's ids of the files' languages (`TEXT`, `Markdown`, a `grammar` language's id).
  prepare: Prepare; // The item at the caret, which is the root of the hierarchy.
  type?: { supertypes: Expand; subtypes: Expand }; // Type Hierarchy (Ctrl+H).
  call?: { incoming: Expand; outgoing: Expand }; // Call Hierarchy (Ctrl+Alt+H).
};
```

### `Highlight`

type. One stretch of text in one of the provider's styles, or in one of the IDE's keys as it is.

```ts
type Highlight<StyleName extends string = string> = TextRange & {
  readonly style: StyleName | TextAttributesKeyName;
};
```

### `HighlightingOptions`

type. The options of a highlighting provider as an entrypoint writes them.

```ts
type HighlightingOptions = {
  filePatterns: string[]; // Globs naming the files it paints, for example `["*.todo"]`.
  run: (document: LanguageDocument) => MaybePromise<readonly Highlight<string>[] | null | undefined>; // The stretches of a document to paint, each in a style of `styles`.
  styles?: Record<string, { displayName?: string | undefined; inheritsFrom?: "AI_INLAY_BUTTON_DEFAULT" | "AI_INLAY_BUTTON_FOCUSED" | "AI_INLAY_BUTTON_HOVERED" | "ANNOTATION_ATTRIBUTE_NAME_ATTRIBUTES" | ... 314 more ... | undefined; foreground?: string | undefined; background?: string | undefined; fontStyle?: "bold" | ... 3 mor...; // Its own styles, by name; each is a key of Settings > Editor > Color Scheme. Without any, `run` paints in the IDE's keys alone (`style: "DEFAULT_KEYWORD"`).
};
```

### `HighlightStyle`

type. How one kind of text looks, as an entrypoint writes it.

```ts
type HighlightStyle = {
  displayName?: string; // Its name on the color settings page; by default the style's name in words.
  inheritsFrom?: "AI_INLAY_BUTTON_DEFAULT" | "AI_INLAY_BUTTON_FOCUSED" | "AI_INLAY_BUTTON_HOVERED" | "ANNOTATION_ATTRIBUTE_NAME_ATTRIBUTES" | "ANNOTATION_NAME_ATTRIBUTES" | "ATTR_INTERNAL_CALL_ID" | ... 311 more ... | "YAML_ANCHOR"; // The key it takes what it does not say from, like `DEFAULT_KEYWORD`; none is plain text.
  foreground?: string; // The text's colour: `#rrggbb`, a theme colour's name or `light-dark(#a, #b)`.
  background?: string; // The colour behind the text, written as `foreground` is.
  fontStyle?: "bold" | "normal" | "italic" | "bold italic"; // Bold, italic, both or neither (`FontStyle.PLAIN`).
};
```

### `Hover`

type. The documentation of a stretch of text: `{ start, end, html }`.

```ts
type Hover = {
  start: number;
  end: number;
  html: string;
};
```

### `HoverOptions`

type. The options of a hover provider as an entrypoint writes them.

```ts
type HoverOptions = {
  filePatterns: string[];
  run: HoverRun;
};
```

### `IconFile`

type. The file or folder an icon provider's `run` is asked about.

```ts
type IconFile = {
  name: string;
  path: string; // The absolute path of the file or folder, with forward slashes.
  isDirectory: boolean;
};
```

### `IconProviderOptions`

type. The options of a computed icon provider as an entrypoint writes them.

```ts
type IconProviderOptions = {
  filePatterns: string[];
  run: IconRun;
};
```

### `IdeGutterIcon`

interface. One icon in the gutter.

```ts
interface IdeGutterIcon {
  tooltip: string;
  start: number;
}
```

### `IdeHighlight`

interface. One thing the IDE underlines or flags in a file.

```ts
interface IdeHighlight {
  message: string;
  severity: string; // The IDE's name of the severity: `ERROR`, `WARNING`, `WEAK_WARNING`, `INFORMATION`.
  start: number;
  end: number;
}
```

### `IdeTestContext`

interface. What each test is given.

```ts
interface IdeTestContext {
  openFile: (file: { name: string; text?: string }) => Promise<IdeTestFile>; // Writes a file into the project and opens it; `<caret>` in the text places the caret.
  waitFor: <Value>(assertion: () => Value | Promise<Value>) => Promise<Value>; // Runs the assertion again until it passes, or fails with its last error after 10 seconds.
}
```

### `IdeTestFile`

interface. A file of a test, open in a real editor.

```ts
interface IdeTestFile {
  path: string;
  text: () => Promise<string>; // The text as it is in the editor.
  type: (text: string) => Promise<void>; // Presses the keys at the caret, so typing and Enter handlers run.
  runAction: (id: string) => Promise<void>; // Runs an action by its id with this editor focused.
  complete: () => Promise<readonly string[]>; // The suggestions of completion at the caret.
  highlights: () => Promise<readonly IdeHighlight[]>; // What is underlined so far; highlighting takes a moment, so assert inside `waitFor`.
  gutterIcons: () => Promise<readonly IdeGutterIcon[]>; // The gutter icons so far; assert inside `waitFor`.
}
```

### `IdeTests`

type. The tests of one file, by title.

```ts
type IdeTests = Readonly<Record<string, (context: IdeTestContext) => void | Promise<void>>>;
```

### `IndexOptions`

type. The options of an index as an entrypoint writes them.

```ts
type IndexOptions = {
  filePatterns: string[]; // Globs on the file name, such as `*.md`.
  entries: { pattern: RegExp }[]; // Every match of each pattern is one occurrence, found by the text of its `key` group.
};
```

### `InjectionOptions`

type. The options of a language injection as an entrypoint writes them.

```ts
type InjectionOptions = {
  into: { filePatterns: string[]; pattern: RegExp };
  language: string; // The id of the IDE's language, such as `SQL`, `RegExp` or `JSON`; letter case does not matter.
  prefix?: string; // Text the language reads before each fragment, which the file does not show.
  suffix?: string; // Text the language reads after each fragment.
};
```

### `Inlay`

type. A picture or a hint, as a provider writes it: `offset` and either `image` or `text` are required.

```ts
type Inlay =
  | {
      offset: number;
      image:
        | { dataUri: string }
        | { svg: string }
        | { png: string }
        | {
            glyph: {
              fontFamily: string;
              codePoint: number;
              fontFile?: string | undefined;
              fontWeight?: number | "bold" | "normal" | undefined;
              fontStyle?: "normal" | "italic" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
            };
          }
        | {
            fontFamily: string;
            text: string;
            fontFile?: string | undefined;
            fontWeight?: number | "bold" | "normal" | undefined;
            fontStyle?: "normal" | "italic" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          };
      tooltip?: string | undefined;
      onClickOpen?: { path: string; line?: number | undefined } | undefined;
      width?: number | undefined;
      height?: number | undefined;
      text?: undefined;
    }
  | {
      offset: number;
      text: string;
      tooltip?: string | undefined;
      onClickOpen?: { path: string; line?: number | undefined } | undefined;
      placement?: "inline" | "lineEnd" | "above" | undefined;
      image?: undefined;
      width?: undefined;
      height?: undefined;
    };
```

### `InlayHintsOptions`

type. The options of an inlays provider as an entrypoint writes them.

```ts
type InlayHintsOptions = {
  filePatterns: string[];
  run: InlaysRun;
};
```

### `InlayPlacement`

enum. Where a text hint is drawn: inside the line, after its last character, or on a line of its own above it. One of `InlayPlacement`'s values.

```ts
const InlayPlacement = {
  INLINE: "inline",
  LINE_END: "lineEnd",
  ABOVE: "above"
} as const;
```

### `InlaysOptions`

type. The name of before the rename, kept for one minor version.

```ts
type InlaysOptions = InlayHintsOptions;
```

### `InlineCompletionOptions`

type. The options of an inline completion provider as an entrypoint writes them, before the defaults are filled in.

```ts
type InlineCompletionOptions = {
  filePatterns: string[];
  run: InlineCompletionRun;
  debounceMs?: number; // How long typing must pause before `run` is asked; asking by shortcut does not wait. (default: 150)
};
```

### `InlineSuggestion`

type. The ghost text: all of it, nothing, or the pieces of it as they are made.

```ts
type InlineSuggestion = string | null | undefined | AsyncIterable<string>;
```

### `Intention`

type. One action of the Alt+Enter menu: a title, the replacements it makes (in this file or others), where the caret goes after and a `command` to run, as a provider writes it.

```ts
type Intention = Fix;
```

### `IntentionsOptions`

type. The name of before the rename, kept for one minor version.

```ts
type IntentionsOptions = CodeActionsOptions;
```

### `JsonObjectSchema`

interface. A JSON Schema of an object, the shape MCP takes a tool's input in.

```ts
interface JsonObjectSchema {
  readonly [keyword: string]: unknown;
  type: "object";
  properties?: Readonly<Record<string, unknown>>;
  required?: readonly string[]; // (default: [])
}
```

### `JsonSchemaObject`

type. A JSON Schema written inline, as an object: `{ type: "object", properties: { ... } }`.

```ts
type JsonSchemaObject = Readonly<Record<string, unknown>>;
```

### `JsonSchemaOptions`

type. The options of a JSON Schema mapping as an entrypoint writes them.

```ts
type JsonSchemaOptions = {
  filePatterns: string[];
  schema: string | Readonly<Record<string, unknown>>; // The schema as an object, or the `http(s)` URL the IDE downloads it from, as VS Code's `jsonValidation` `url`.
  name?: string; // What the schema picker in the status bar calls it; the entrypoint's name when left out.
};
```

### `Keymap`

enum. The keymaps of the IDE an action's shortcut can be put in, by the name `keyboard-shortcut` gives them. Every other keymap inherits from `DEFAULT`. The Eclipse, NetBeans, Visual Studio and VS Code ones come with their plugins. One of `Keymap`'s values.

```ts
const Keymap = {
  DEFAULT: "$default",
  MAC_OS: "Mac OS X 10.5+",
  INTELLIJ_CLASSIC_MAC_OS: "Mac OS X",
  MACOS_SYSTEM: "macOS System Shortcuts",
  XWIN: "Default for XWin",
  GNOME: "Default for GNOME",
  KDE: "Default for KDE",
  EMACS: "Emacs",
  SUBLIME_TEXT: "Sublime Text",
  SUBLIME_TEXT_MAC_OS: "Sublime Text (Mac OS X)",
  ECLIPSE: "Eclipse",
  ECLIPSE_MAC_OS: "Eclipse (Mac OS X)",
  NETBEANS: "NetBeans 6.5",
  VISUAL_STUDIO: "Visual Studio",
  VISUAL_STUDIO_MAC_OS: "Visual Studio OSX",
  VS_CODE: "VSCode",
  VS_CODE_MAC_OS: "VSCode OSX"
} as const;
```

### `LanguageDocument`

type. The text of one file at one version: what a provider's `run` is given.

```ts
type LanguageDocument = {
  path: string; // The absolute path of the file, with forward slashes.
  languageId: string; // The id of the IDE's language for the file, in lower case (`markdown`, `typescript`, `text`).
  text: string;
  version: number; // Changes whenever the text does; an answer for an older version is dropped by the host.
};
```

### `LanguageImage`

type. A picture as a provider writes it: `{ svg }`, `{ png }` (any raster format, base64), `{ dataUri }`, `{ glyph: { fontFamily, codePoint, color? } }` or `{ text, fontFamily, color? }`.

```ts
type LanguageImage =
  | { svg: string }
  | { png: string }
  | {
      glyph: {
        fontFamily: string;
        codePoint: number;
        fontFile?: string | undefined;
        fontWeight?: number | "bold" | "normal" | undefined;
        fontStyle?: "normal" | "italic" | "oblique" | undefined;
        color?: string | undefined;
        size?: number | undefined;
      };
    }
  | {
      fontFamily: string;
      text: string;
      fontFile?: string | undefined;
      fontWeight?: number | "bold" | "normal" | undefined;
      fontStyle?: "normal" | "italic" | "oblique" | undefined;
      color?: string | undefined;
      size?: number | undefined;
      textDecoration?: "line-through" | "none" | "underline" | undefined;
    }
  | { dataUri: string };
```

Example:

```ts
const icon: LanguageImage = { glyph: { fontFamily: "Segoe Fluent Icons", codePoint: 0xe700 } };
const label: LanguageImage = { text: "4.5:1", fontFamily: "Inter", color: "#2e7d32" };
const photo: LanguageImage = { dataUri: "data:image/webp;base64,UklGR..." };
```

### `LanguageModelToolOptions`

interface. The options of a `<name>.language-model-tool.ts`, typed by its `inputSchema`.

```ts
interface LanguageModelToolOptions<Schema extends ToolInputSchema = ToolInputSchema> {
  title?: string; // The name people read in the IDE's MCP settings; the entrypoint's `<name>` when left out.
  description: string; // What the tool does and when to call it, for the model (VS Code's `modelDescription`).
  inputSchema?: Schema; // The tool's arguments; none when left out.
  run: (context: { input: ToolInput<Schema> }) => MaybePromise<ToolResult>; // Runs one call, given the arguments `inputSchema` checked; a throw is answered as a failed call with its message.
}
```

### `LightDark`

type. Two colours for one value, CSS-shaped: `light-dark(#ffffff, #1e1f22)` is the first in the light theme, the second in the dark one.

```ts
type LightDark = `light-dark(${string}, ${string})`;
```

### `LineMarker`

type. An icon in the gutter beside a line, with what a click, a right click and the pointer over it do.

```ts
type LineMarker = {
  offset: number; // Any place in the line the icon stands beside.
  tooltip?: string;
  label?: string;
  alignment?: "left" | "center" | "right";
  popup?: string;
  onClick?: import("./gutter-icon.ts").GutterClickFunction;
  menu?: { title: string; onClick: GutterClickFunction; icon?: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | ... 2 more ... | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?:...;
  icon?: string | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | { ...; } | { ...; };
  colors?: string[]; // A swatch instead of `icon`, painted as the IDE paints a CSS color: `#rrggbb` or `#rrggbbaa`, one to fill the square or several side by side, the first on the left.
  target?: { path: string; start?: number | undefined; end?: number | undefined; } | { path: string; start?: number | undefined; end?: number | undefined; }[];
};
```

### `LinkTarget`

type. A place a link leads: a file, and where in it.

```ts
type LinkTarget = {
  path: string;
  start?: number; // (default: 0)
  end?: number; // (default: 0)
};
```

### `LogColumnOptions`

type. The options of a column entrypoint as it writes them.

```ts
type LogColumnOptions = {
  title: string; // The header, and the name in the Log's column menu.
  values: ColumnValues; // One cell per commit, in their order.
  isShownByDefault?: boolean; // Shown without the user turning it on; true unless said otherwise. (default: true)
};
```

### `LogCommit`

type. A commit of the VCS Log, as a column's `values` is given it.

```ts
type LogCommit = {
  hash: string;
  root: string; // The repository's folder, with forward slashes.
  author: string;
  email: string;
  subject: string;
  time: number; // When it was committed, in milliseconds since 1970.
};
```

### `Manifest`

type. The manifest once checked, with every default filled in.

```ts
type Manifest = {
  id: string; // The `id` of the plugin, dotted and unique.
  name: string; // The `name` of the plugin, as the Marketplace shows it.
  vendor: { name: string; url?: string | undefined; email?: string | undefined }; // The `vendor` of the plugin: its `name`, and optionally the `url` and `email`.
  description: string; // The `description` of the plugin.
  sinceBuild: string; // The `since-build` of the plugin: the first IDE build branch it works in. (default: "262")
  version?: string; // The `version` of the plugin, semantic.
};
```

### `MarkersOptions`

type. The options of a line markers provider as an entrypoint writes them.

```ts
type MarkersOptions = {
  filePatterns: string[];
  run: MarkersRun;
};
```

### `MoveContext`

type. What a move is given: the caret or selection, and the destination the user typed as `name`.

```ts
type MoveContext = ExtractionContext;
```

### `PanelLocation`

enum. The side of the screen a tool window is displayed on: the `anchor` attribute of the `toolWindow` extension. One of `PanelLocation`'s values.

```ts
const PanelLocation = {
  LEFT: "left",
  RIGHT: "right",
  BOTTOM: "bottom"
} as const;
```

### `PanelOptions`

type. The options of a tool window as an entrypoint writes them, before the defaults are filled in.

```ts
type PanelOptions = {
  title?: string; // The `id` of the tool window: the text displayed on the tool window button.
  location?: "left" | "right" | "bottom"; // The side of the screen the tool window is displayed on (`right` when left out). (default: PanelLocation.RIGHT)
  icon?: string; // The `icon` to display on the tool window button: an `AllIcons.` name, or an `.svg` or `.png` file relative to the project (a `name_dark.svg` beside it is used in dark themes).
};
```

### `PasteEvent`

type. What `paste` is given: the document with the pasted text in, that text, and where it starts and ends.

```ts
type PasteEvent = EditorActionEvent & {
  readonly pasted: string;
  readonly start: number;
};
```

### `PointImplementation`

type. An implementation another plugin registered, as Node calls it: every method runs in the IDE and is awaited.

```ts
type PointImplementation<Methods extends ExtensionPointOptions["methods"]> = {
  readonly [Name in keyof Methods]: (...args: ArgumentsOf<Methods[Name]>) => Promise<ResultOf<Methods[Name]>>;
};
```

### `PointMethod`

interface. One method an implementation of the point has.

```ts
interface PointMethod {
  parameters?: readonly PointParameter[]; // In the order they are passed.
  returns?: PointType; // `PointType.VOID` when left out.
}
```

### `PointName`

type. The name of an extension point the IDE has and an extension can implement.

```ts
type PointName = keyof ExtensionPoints;
```

### `PointParameter`

interface. One parameter of a method; the name is what the generated interface calls it.

```ts
interface PointParameter {
  name: string;
  type: Exclude<PointType, typeof PointType.VOID>;
}
```

### `PointType`

enum. What a parameter or a result of a method of the plugin's own extension point is, as `defineExtensionPoint` says. One of `PointType`'s values.

```ts
const PointType = {
  STRING: "string",
  BOOLEAN: "boolean",
  INT: "int",
  DOUBLE: "double",
  STRING_LIST: "string[]",
  PROJECT: "project",
  FILE: "file",
  VOID: "void"
} as const;
```

### `PostfixContext`

type. What a template's `run` is given: the document, and the expression before `.key`, which ends at `offset`.

```ts
type PostfixContext = DocumentPosition & {
  readonly expression: string;
  readonly start: number;
};
```

### `PostfixOptions`

type. The options of a postfix entrypoint as it writes them.

```ts
type PostfixOptions = {
  filePatterns: string[];
  languages: string[]; // Ids of the IDE's languages the files have, such as `TEXT`, `JavaScript` or a language of the config.
  templates: Record<string, { example: string; run: PostfixRun; description?: string | undefined }>;
};
```

### `PostfixResult`

type. What takes the expression's place: the text, and where in it the caret goes.

```ts
type PostfixResult = {
  text: string;
  caret?: number; // Where the caret goes, counted from the start of `text`; left out, at its end.
  insertions?: { offset: number; text: string }[]; // Text inserted elsewhere in the same undoable command, at offsets of the file as it was (such as an import).
};
```

### `PreviewPlacement`

enum. Where a preview's attachment (`image`, `color` or `text`) is drawn relative to its range. One of `PreviewPlacement`'s values.

```ts
const PreviewPlacement = {
  BEFORE: "before",
  AFTER: "after",
  RANGE: "range",
  LINE_END: "lineEnd",
  ABOVE: "above"
} as const;
```

### `PreviewsChangeEvent`

type. Calls the listener whenever something changes, and returns what stops it: a Svelte store's `subscribe` is one.

```ts
type PreviewsChangeEvent = (listener: () => void) => () => void;
```

### `PreviewStyle`

type. How a type of preview styles its range, as `addHighlighters` does: `background`, `gutterColor`, `stripeColor` (the error stripe at the right edge), `gutterIcon`, `tooltip` and `layer`. Colours follow the theme as it switches.

```ts
type PreviewStyle = Omit<HighlighterStyle, "gutter">;
```

### `ProducedConfiguration`

interface. The configuration a producer offers for a file; options left out take their defaults.

```ts
interface ProducedConfiguration<Input> {
  name: string; // The name of the type; the file's name when left out.
  options?: Input; // The persisted options, a zod object with a default for each. (default: z.object({}))
}
```

### `ProducerFile`

interface. The file a producer is asked about.

```ts
interface ProducerFile {
  path: string;
  projectPath: string | null;
}
```

### `ProjectBadgesOptions`

type. What a project badges entrypoint exports: file-name patterns, each mapped to a text or `{ text, color }`.

```ts
type ProjectBadgesOptions = { readonly [x: string]: string | { text: string; color?: string | undefined } };
```

### `RefactoringOptions`

type. The options of a refactoring entrypoint as it writes them.

```ts
type RefactoringOptions = {
  filePatterns: string[];
  languages: string[]; // The IDE's ids of the files' languages (`TEXT`, `Markdown`, a `grammar` language's id).
  extractVariable?: Extraction;
  extractMethod?: Extraction;
  introduceConstant?: Extraction;
  inline?: Inlining;
  move?: Extraction;
  changeSignature?: Extraction;
};
```

### `Reference`

type. A link from a stretch of the document to a file, or to a stretch of one.

```ts
type Reference = {
  start: number; // (default: 0)
  end: number; // (default: 0)
  target: { path: string; start?: number | undefined; end?: number | undefined };
  canRename?: boolean; // Renaming the target replaces `start..end` with the new name; for a link whose whole range is that name. (default: false)
  role?: "declaration" | "implementation" | "typeDeclaration" | "super"; // Which navigation follows the link; several links of different roles may cover the same text. (default: ReferenceRole.DECLARATION)
  usageType?: string; // The group Find Usages lists a `declaration` link under, such as "Import" or "Call"; the IDE's own when left out.
};
```

### `ReferencesOptions`

type. The options of a references provider as an entrypoint writes them.

```ts
type ReferencesOptions = {
  filePatterns: string[];
  run: ReferencesRun;
  isCssUsage?: boolean; // The links count as uses of the CSS classes and ids they lead to, which are then not reported as unused. (default: false)
};
```

### `Register`

interface. What a plugin tells the types about itself, so its entrypoints are checked against its own config. Add the config to it once, in `intellij-svelte.config.ts`:

```ts
interface Register {}
```

### `RelatedLocation`

type. Another place that explains a problem: a link in its tooltip.

```ts
type RelatedLocation = {
  start: number;
  end: number;
  message: string;
  path?: string;
};
```

### `RenameContext`

type. What `run` is given: the document, what is renamed and the name the user typed.

```ts
type RenameContext = DocumentPosition &
  RenameTarget & {
    readonly newName: string;
  };
```

### `RenameEdit`

type. One replacement a rename makes, in the renamed file or, with `path`, in another one.

```ts
type RenameEdit = {
  start: number;
  end: number;
  text: string;
  path?: string; // The absolute path of another file; left out, the file the rename was asked in.
};
```

### `RenameOptions`

type. The options of a rename entrypoint as it writes them.

```ts
type RenameOptions = {
  filePatterns: string[];
  run: RenameRun;
  prepare?: RenamePrepare; // What is renamed at the caret; left out, the word there. Nothing means it cannot be renamed.
};
```

### `RenamePreparation`

type. What `prepare` answers: the range that is renamed, and the name the dialog starts with (the range's text).

```ts
type RenamePreparation = TextRange & {
  readonly placeholder?: string;
};
```

### `RenameTarget`

type. What can be renamed at the caret: its range and the name the dialog starts with.

```ts
type RenameTarget = {
  start: number;
  end: number;
  name: string;
};
```

### `RerunContext`

interface. What `rerunFailed` is given: as `run`, and the suites and name of each failed test.

```ts
interface RerunContext<Options> extends RunContext<Options> {
  failed: readonly (readonly string[])[];
}
```

### `RunAnythingOptions`

type. The options of a Run Anything entrypoint as it writes them.

```ts
type RunAnythingOptions = {
  run: Run; // Runs the picked or typed command (the text after the prefix); the IDE does not wait for it.
  title?: string; // The heading of its commands in the list; the plugin's name by default.
  prefix?: string; // The word typed first, as `npm` or `docker`: what follows it is this provider's. The entrypoint's name by default.
  suggest?: Suggest; // The commands to offer for what follows the prefix; none when left out.
};
```

### `RunAnythingSuggestion`

type. A command Run Anything offers: what `run` is given, and a description shown after it.

```ts
type RunAnythingSuggestion = {
  command: string; // The command, written after the prefix: what `run` is given when it is picked.
  description?: string; // Grey text after the command.
};
```

### `RunCommand`

type. What a run starts: the program, its arguments, its working directory (the project's) and extra environment.

```ts
type RunCommand = {
  command: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
};
```

### `RunConfigurationDefinition`

interface. A run configuration as `<name>.run.ts` writes it; only `run` is required.

```ts
interface RunConfigurationDefinition<Schema extends z.ZodObject = z.ZodObject> {
  name?: string; // The name of the type in the Run/Debug Configurations dialog; the file's name when left out.
  description?: string; // The description of the type.
  icon?: string; // An icon of the IDE (`"AllIcons.Actions.Execute"`) or an `.svg`/`.png` file, relative to the project.
  options?: Schema; // The persisted options of a configuration, as a zod object in which every option has a default. (default: z.object({}))
  editor?: Component<RunEditorProps<z.output<Schema>>>; // The settings editor of a configuration; its props are `RunEditorProps`.
  validate?: (options: z.output<Schema>) => string | undefined; // Why the configuration cannot run, shown in the dialog; `undefined` when it can.
  run: (context: RunContext<z.output<Schema>>) => MaybePromise<RunCommand>; // What the Run button starts, with its output in the Run tool window.
  producer?: RunProducer<Partial<z.input<Schema>>>; // Offers configurations for files.
  gutter?: RunGutter<Partial<z.input<Schema>>>; // Run icons beside lines of files.
  tests?: RunTests<z.output<Schema>>; // Makes a run of this type a test run, with a results tree.
  debug?: RunDebugger<z.output<Schema>>; // What the Debug button does; without it the type cannot be debugged.
  coverage?: RunCoverage<z.output<Schema>>; // What "Run with Coverage" does; without it the type is not offered it.
}
```

### `RunContext`

interface. What `run` and `debug` are given: the configuration's options, checked, and the folder of the project.

```ts
interface RunContext<Options> {
  options: Options; // The persisted options, a zod object with a default for each. (default: z.object({}))
  projectPath: string | null;
}
```

### `RunDebugger`

interface. Debugs configurations with a Debug Adapter Protocol adapter: breakpoints, stepping, frames and variables.

```ts
interface RunDebugger<Options> {
  filePatterns: readonly string[]; // Globs on the names of the files a breakpoint can be set in (`*.py`).
  start: (context: RunContext<Options>) => MaybePromise<DebugConfiguration>; // The adapter to start or join for a configuration, and the arguments of its `launch` or `attach`.
}
```

### `RunEditorProps`

interface. The props of a run configuration's editor component.

```ts
interface RunEditorProps<Options> {
  options: Writable<Options>; // The options as a store: bind a field to `$options.name`, and the dialog hears every change. (default: z.object({}))
}
```

### `RunGutter`

interface. Puts run icons in the gutter, as the IDE does beside a `main` or a test.

```ts
interface RunGutter<Input> {
  filePatterns: readonly string[]; // Globs on the file's name.
  run: (file: GutterFile) => MaybePromise<readonly GutterRun<Input>[]>; // The icons of a file.
}
```

### `RunProducer`

interface. Offers a configuration for a file: "Run 'x'" in its context menu and gutter.

```ts
interface RunProducer<Input> {
  filePatterns: readonly string[]; // Globs on the file's name (`package.json`, `*.todo`); the IDE asks only about files one of them matches.
  produce: (file: ProducerFile) => MaybePromise<ProducedConfiguration<Input> | null>; // What to offer for the file, or `null` for nothing.
}
```

### `RunTests`

interface. Shows a run as a test results tree. `{}` is enough for a runner that prints TeamCity service messages.

```ts
interface RunTests<Options> {
  reporter?: (context: RunContext<Options>) => TestReporter; // Reads the runner's output, one reporter per run: `() => tapReporter()`, or your own `line => result`.
  rerunFailed?: (context: RerunContext<Options>) => MaybePromise<RunCommand>; // What "Rerun Failed Tests" starts; without it the button is not offered.
}
```

### `SdkOptions`

interface. What an SDK type says of itself: how the IDE recognizes an installation folder and reads its version.

```ts
interface SdkOptions {
  name: string; // The name the IDE lists the SDK under: `"Deno"`.
  executable: string; // The program inside an SDK folder, without `.exe`: `"bin/deno"`. A folder that holds it is an SDK.
  homes?: string[]; // Folders to suggest, `~` being the user's home: `["~/.deno"]`. (default: [])
  versionArguments?: string[]; // What makes the program print its version; the first version number it prints is the SDK's. (default: ["--version"])
  icon?: string; // An icon of the IDE (`"AllIcons.Nodes.PpJdk"`) or an `.svg`/`.png` file of the project.
}
```

### `SearchOptions`

type. The options of a search provider as an entrypoint writes them.

```ts
type SearchOptions = {
  title?: string; // The tab's name in Search Everywhere; left out, the file's name in words.
  run?: SearchRun; // Left out, the tab shows only what `omnibox` suggests.
};
```

### `SearchResult`

type. A result of a search: choosing it opens a file at `start`, or a URL in the browser.

```ts
type SearchResult =
  | {
      label: string;
      path: string;
      detail?: string | undefined;
      icon?:
        | string
        | { dataUri: string }
        | { svg: string }
        | { png: string }
        | {
            glyph: {
              fontFamily: string;
              codePoint: number;
              fontFile?: string | undefined;
              fontWeight?: number | "bold" | "normal" | undefined;
              fontStyle?: "normal" | "italic" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
            };
          }
        | {
            fontFamily: string;
            text: string;
            fontFile?: string | undefined;
            fontWeight?: number | "bold" | "normal" | undefined;
            fontStyle?: "normal" | "italic" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | undefined;
      start?: number | undefined;
    }
  | {
      label: string;
      url: string;
      detail?: string | undefined;
      icon?:
        | string
        | { dataUri: string }
        | { svg: string }
        | { png: string }
        | {
            glyph: {
              fontFamily: string;
              codePoint: number;
              fontFile?: string | undefined;
              fontWeight?: number | "bold" | "normal" | undefined;
              fontStyle?: "normal" | "italic" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
            };
          }
        | {
            fontFamily: string;
            text: string;
            fontFile?: string | undefined;
            fontWeight?: number | "bold" | "normal" | undefined;
            fontStyle?: "normal" | "italic" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | undefined;
    };
```

### `ServiceItem`

type. An item of the Services view: `id` names it to `onOpen` and keeps it selected across refreshes, `label` is its text, and the look (badge, colour, tooltip, icon) is the project view's; `path` opens a file on a double click.

```ts
type ServiceItem = TreeLook & {
  id: string;
  label: string;
  path?: string | undefined;
  children?: ServiceItem[] | undefined;
};
```

### `ServicesOptions`

type. The options of a services entrypoint as it writes them.

```ts
type ServicesOptions = {
  title: string; // The group's name in the Services tool window.
  items: Items; // The items of the group, asked when it shows and again after `refreshProviders("services")`.
  onOpen?: OnOpen; // Runs on a double click or Jump to Source of an item that has no `path`.
};
```

### `SettingsPageOptions`

type. The options of a settings page as an entrypoint writes them; all optional.

```ts
type SettingsPageOptions = {
  title?: string; // The `displayName` of the page: its name in the Settings tree (the file's name when left out).
  parent?: "build" | "language" | "root" | "project" | "appearance" | "editor" | "build.tools" | "tools"; // The `parentId` of the page: the section it appears under (Tools when left out). (default: SettingsParent.TOOLS)
  isProjectLevel?: boolean; // Whether the page is a `projectConfigurable` (settings of the open project) instead of an `applicationConfigurable` (the IDE's). (default: false)
  searchableKeywords?: string[]; // Words the Settings search finds the page by, besides its title, for example `["theme", "colors"]`. Hits on them open the page; they are not shown on it. (default: [])
  hasApplyButton?: boolean; // Whether the page holds changes until the user presses Apply or OK, instead of saving as they are made. The page then calls `useApplyButton` of `intellij-svelte/settings`. (default: false)
};
```

### `SettingsParent`

enum. The section of the Settings dialog a page appears under: the `parentId` of the configurable. One of `SettingsParent`'s values.

```ts
const SettingsParent = {
  ROOT: "root",
  APPEARANCE: "appearance",
  EDITOR: "editor",
  PROJECT: "project",
  BUILD: "build",
  BUILD_TOOLS: "build.tools",
  LANGUAGES: "language",
  TOOLS: "tools"
} as const;
```

### `SignatureContext`

type. What a change of signature is given: the caret, and the new signature the user typed as `name`.

```ts
type SignatureContext = ExtractionContext;
```

### `SignatureHelp`

type. What `run` of a signature help provider returns: only the signatures' labels are required.

```ts
type SignatureHelp = {
  signatures: { label: string; parameters?: string[] | undefined }[];
  start?: number; // Where the arguments begin; the popup stays while the caret is past it. The caret when left out.
  activeSignature?: number; // (default: 0)
  activeParameter?: number; // (default: 0)
};
```

### `SignatureHelpOptions`

type. The options of a signature help provider as an entrypoint writes them.

```ts
type SignatureHelpOptions = {
  filePatterns: string[];
  run: SignatureHelpRun;
};
```

### `SourceControlOptions`

interface. What a `.vcs` entrypoint says. Throwing from any function shows the message in the IDE.

```ts
interface SourceControlOptions {
  name: string; // The name the IDE shows and stores in the project's version control settings.
  rootMarker: string; // The file or folder whose presence makes a folder a root, `.snapshots`.
  changes: (root: string) => MaybePromise<readonly VcsChange[]>; // What differs under `root` since the last commit.
  contentBefore: (path: string, root: string) => MaybePromise<string | null | undefined>; // The file's content as of the last commit; null for a file it does not track.
  commit: (changes: readonly VcsCommitChange[], message: string) => MaybePromise<void>;
  update?: (root: string) => MaybePromise<readonly string[] | void>; // Brings `root` up to date and returns the files that changed. Left out, the IDE offers no Update.
  history?: (path: string, root: string) => MaybePromise<readonly VcsRevision[]>; // The commits of a file, newest first. Left out, the IDE offers no Show History.
  rollback?: (changes: readonly VcsCommitChange[]) => MaybePromise<void>; // Puts changed files back as of the last commit. Left out, the IDE offers no Rollback.
  annotate?: (path: string, root: string) => MaybePromise<readonly VcsAnnotatedLine[]>; // One entry per line of the file, top first. Left out, the IDE offers no Annotate with Blame.
  log?: (root: string) => MaybePromise<readonly VcsCommit[]>; // The commits of `root`, newest first. Left out, there is no Log tab.
  commitChanges?: (id: string, root: string) => MaybePromise<readonly VcsCommitFile[]>; // The files a commit of `log` changed.
}
```

### `SpellingOptions`

type. The options of a spelling entrypoint as it writes them.

```ts
type SpellingOptions = {
  words?: readonly string[]; // Words the spellchecker accepts in every file, as a dictionary of the plugin; case does not matter. (default: [])
  filePatterns?: string[]; // The files `run` is asked about; needed with `run`.
  run?: SpellingRun; // Where the spellchecker looks in one document: `check` (the whole text when left out) minus `ignore`.
};
```

### `SpellingRanges`

type. What a spelling provider's `run` returns: the stretches to check, the ones to leave alone, or both.

```ts
type SpellingRanges = {
  check?: { start: number; end: number }[]; // (default: null)
  ignore?: { start: number; end: number }[]; // (default: [])
};
```

### `StatusBarAlignment`

enum. A built-in status bar widget a new widget is placed next to. One of `StatusBarAlignment`'s values.

```ts
const StatusBarAlignment = {
  READ_ONLY: "readOnly",
  POSITION: "position",
  ENCODING: "encoding",
  LINE_SEPARATOR: "lineSeparator"
} as const;
```

### `StatusBarAnchor`

enum. The name of before the rename, kept for one minor version.

```ts
const StatusBarAnchor = {
  READ_ONLY: "readOnly",
  POSITION: "position",
  ENCODING: "encoding",
  LINE_SEPARATOR: "lineSeparator"
} as const;
```

### `StatusBarItemOptions`

type. The options of a status bar widget as an entrypoint writes them; all optional.

```ts
type StatusBarItemOptions = {
  title?: string; // The name in the status bar's context menu, where the user hides the item (the file's name when left out).
  alignment?: "readOnly" | "position" | "encoding" | "lineSeparator"; // The built-in widget this one is aligned with.
  priority?: "before" | "after"; // Which side of `alignment` it goes (`after` when left out).
  text?: string; // The text it starts with; `update` changes it.
  tooltip?: string; // The tooltip it starts with.
  icon?: string; // The icon it starts with: a field of the IDE's icons (`"AllIcons.General.Information"`) or an `.svg` or `.png` file.
  onClick?: () => void | Promise<void>; // Runs when the user clicks it (a `.statusbar.ts` widget; a `.statusbar.svelte` widget opens its component instead).
};
```

### `StatusBarPosition`

enum. The name of before the rename, kept for one minor version.

```ts
const StatusBarPosition = {
  BEFORE: "before",
  AFTER: "after"
} as const;
```

### `StatusBarPriority`

enum. Which side of the anchor the widget goes. One of `StatusBarPriority`'s values.

```ts
const StatusBarPriority = {
  BEFORE: "before",
  AFTER: "after"
} as const;
```

### `StatusBarWidgetOptions`

type. The name of before the rename, kept for one minor version.

```ts
type StatusBarWidgetOptions = Omit<StatusBarItemOptions, "title" | "alignment" | "priority"> & {
  displayName?: string;
  anchor?: StatusBarAlignment;
  position?: StatusBarPriority;
};
```

### `StructureOptions`

type. The options of a structure provider as an entrypoint writes them.

```ts
type StructureOptions = {
  filePatterns: string[];
  run: StructureRun;
  languages?: string[]; // The IDE's ids of the languages of those files (`Markdown`, `JSON`), which the Structure tool window finds an outline by, and its breadcrumbs appear by. Left out, plain text and TextMate files. (default: ["TEXT", "textmate"])
};
```

### `SubmittedErrorReport`

type. What `submit` may return: where the report can be seen, and a line the IDE shows.

```ts
type SubmittedErrorReport = {
  url?: string; // (default: null)
  message?: string; // The error's message, as the IDE's error list shows it. (default: null)
};
```

### `SurroundComponent`

type. A component the Surround With list offers: its name, or the name with the `attributes` written after it (such as `variant="accent"`) and the `label` the list shows instead of `Surround with <name>`.

```ts
type SurroundComponent =
  | string
  | {
      readonly name: string;
      readonly attributes?: string;
      readonly label?: string;
      readonly import?: {
        readonly from: string;
        readonly isDefault?: boolean;
      };
    };
```

### `SurroundComponentsInput`

interface. What `components` is told about the selection: its text as `context.selection`, and where it is as `range`.

```ts
interface SurroundComponentsInput {
  context: { readonly selection: string };
  range: { readonly start: number; readonly end: number };
}
```

### `SurroundContext`

type. What a template's `run` is given: the document, and the selection, which starts at `start` and ends at `offset`.

```ts
type SurroundContext = DocumentPosition & {
  readonly selection: string;
  readonly start: number;
};
```

### `SurroundOptions`

type. The options of a surround entrypoint as it writes them.

```ts
type SurroundOptions = {
  filePatterns: string[];
  languages: string[]; // Ids of the IDE's languages the files have, such as `TEXT`, `JavaScript` or a language of the config.
  templates?: Record<string, { description: string; run: SurroundRun }>;
  components?: SurroundComponents; // Asked for every non-empty selection; each component it names becomes a "Surround with <Name>" entry.
};
```

### `SymbolsOptions`

type. The options of a symbols provider as an entrypoint writes them.

```ts
type SymbolsOptions = {
  run: SymbolsRun; // Asked again after a file changes, and after `refreshProviders("symbols")`.
};
```

### `tapReporter`

function. Reads TAP, as `node --test --test-reporter=tap` and many runners print it, with its subtests and YAML details.

```ts
function tapReporter({ file }?: { file?: string | undefined }): (line: string) =>
  | {
      test: readonly string[];
      status: TestStatus;
      message?: string;
      stack?: string;
      expected?: string;
      actual?: string;
      durationMs?: number;
      line?: number;
      file?: string;
    }
  | undefined;
```

Example:

```ts
tests: {
  reporter: ({ options }) => tapReporter({ file: options.file });
}
```

### `TemplateContext`

interface. What `generate` is given: what the user chose in the step, and the folder the files go into.

```ts
interface TemplateContext<Values> {
  values: Values;
  directory: string;
}
```

### `TemplateFiles`

type. The files a template creates: each key is a path relative to the folder, each value the text of the file.

```ts
type TemplateFiles = Readonly<Record<string, string>>;
```

### `TemplateFunctionContext`

interface. What a function is given: what the arguments of the expression read, and the file when there is one.

```ts
interface TemplateFunctionContext {
  args: readonly string[];
  path?: string;
}
```

### `TemplateFunctionsOptions`

type. The options of a template functions entrypoint as it writes them.

```ts
type TemplateFunctionsOptions = {
  functions: Record<string, { run: TemplateFunctionRun; signature?: string | undefined }>;
};
```

### `TemplateOptions`

interface. What every template says: its name in the wizard, the values its step starts with and what it creates.

```ts
interface TemplateOptions<Values extends object = Record<string, unknown>> {
  title: string; // The name the wizard lists the template under.
  description?: string; // The line under the name.
  icon?: string; // An icon of the IDE (`"AllIcons.Nodes.Module"`) or an `.svg`/`.png` file of the project.
  values: Values; // What the step starts with; the component gets a reactive copy as its `values` prop and binds to it.
  validate?: (values: Values) => string | null | undefined; // Why the user cannot continue yet, or nothing when the values are fine.
  generate: (context: TemplateContext<Values>) => MaybePromise<TemplateFiles>; // The files to create; may be asynchronous.
}
```

### `TemplateProps`

interface. The props of a template's step component.

```ts
interface TemplateProps<
  Template extends {
    values: object;
  }
> {
  values: Template["values"];
}
```

Example:

```ts
export default defineFileTemplate({ title: "Store", values: { name: "" }, generate: () => ({}) });
let { values }: TemplateProps<typeof fileTemplate> = $props();
```

### `TerminalLink`

interface. A link inside a printed line: `start` and `end` within it, and what a click opens or does.

```ts
interface TerminalLink {
  start: number;
  end: number;
  url?: string | undefined;
  path?: string | undefined;
  line?: number | undefined; // From zero, like `column`.
  column?: number | undefined;
  onClick?: () => MaybePromise<void>;
}
```

### `TerminalLinksOptions`

type. The options of a console links provider as an entrypoint writes them.

```ts
type TerminalLinksOptions = {
  run: ConsoleLinksRun;
  contains?: string[]; // Only lines holding one of these are asked about, which keeps a noisy build fast; every line when left out.
};
```

### `TestFilesOptions`

type. The options of a tests entrypoint as it writes them.

```ts
type TestFilesOptions = {
  filePatterns: string[]; // The files Navigate > Test works in: the subjects and their tests alike.
  testPatterns?: string[]; // Which of those files are tests; Navigate > Test Subject works from these. (default: ["*.test.*", "*.spec.*"])
  findTests?: FindFiles; // The tests of a file: absolute paths, or relative to its folder.
  findSubject?: FindFiles; // What a test file tests: absolute paths, or relative to its folder.
  createTest?: CreateTest; // The test Create New Test writes for a file; the IDE opens it, or only opens it when it exists.
};
```

### `TestReporter`

type. Reads the output of one run, a line at a time; the last line it is given is empty.

```ts
type TestReporter = (line: string) => TestResult | readonly TestResult[] | undefined;
```

### `TestResult`

interface. One thing a test runner said about one test.

```ts
interface TestResult {
  test: readonly string[]; // The names of the suites around the test, then its own.
  status: TestStatus;
  message?: string; // Why it failed or was skipped.
  stack?: string;
  expected?: string; // With `actual`, the results tree offers "click to see difference".
  actual?: string;
  durationMs?: number;
  file?: string; // The file of the test: a double click opens it, and the gutter icon of the test shows its last result.
  line?: number; // The line of the test, from zero.
}
```

### `TestStatus`

enum. The states a test is reported in. One of `TestStatus`.

```ts
const TestStatus = {
  RUNNING: "running",
  PASSED: "passed",
  FAILED: "failed",
  SKIPPED: "skipped"
} as const;
```

### `TextEdit`

type. One replacement of `applyEdits`: the range it replaces, and the text that goes there.

```ts
type TextEdit = {
  start: number;
  end: number;
  text: string;
};
```

### `TextRange`

type. A stretch of a document, from `start` up to but not including `end`.

```ts
type TextRange = {
  start: number;
  end: number;
};
```

### `ThemeEditorScheme`

interface. The editor colour scheme of a theme.

```ts
interface ThemeEditorScheme<Color extends string> {
  colors?: Partial<Record<EditorColorKey, Color | "none">>; // The named colours of the editor: `{ SELECTION_BACKGROUND: "#3d4b6b" }`.
  attributes?: Partial<Record<TextAttributesKeyName, ThemeTextAttributes<Color>>>; // The text attributes: `{ DEFAULT_KEYWORD: { foreground: "#cf8e6d", fontStyle: "bold" } }`.
}
```

### `ThemeEffect`

type. The effect drawn with the text; give one: `{ underline: "#ff0000" }`, `{ wave: "#ff0000" }`, `{ boxed }`, `{ strikeout }`, `{ boldUnderline }` or `{ dotted }`, each with its colour.

```ts
type ThemeEffect<Color extends string> =
  | {
      readonly underline: Color;
    }
  | {
      readonly wave: Color;
    }
  | {
      readonly boxed: Color;
    }
  | {
      readonly strikeout: Color;
    }
  | {
      readonly boldUnderline: Color;
    }
  | {
      readonly dotted: Color;
    };
```

### `ThemeOptions`

interface. What `defineTheme` takes; only `name` is required.

```ts
interface ThemeOptions<Palette extends ThemePalette = ThemePalette> {
  name: string; // The name the IDE shows; a theme that makes both variants gets " Light" and " Dark" after it.
  isDark?: boolean; // Whether the theme is dark. Left out, the file makes both: a light and a dark theme, each picking its side of every `light-dark(#light, #dark)` pair.
  parent?: PerSide<ThemeParent>; // The theme to build on; left out, the IDE's own default for the kind of theme. A file that makes both themes can name one for each: `{ light: "Islands Light", dark: "Islands Dark" }`.
  id?: PerSide<string>; // The id the IDE remembers the user's choice by; `<plugin id>.<file name>` when left out. Set it before renaming the file of a published theme. A file that makes both themes adds `-light` and `-dark` to a single id, or takes one for each: `{ light: "CyberpunkLight", dark: "CyberpunkDark" }`.
  bevel?: ThemeBevel; // Buttons and inputs with two opposite corners cut on the diagonal, as CSS `corner-shape: bevel`: the top-left and bottom-right corners, outlined in the theme's border colours.
  author?: string; // The author the IDE shows; the plugin's vendor when left out.
  colors?: Palette; // Named colours, for `ui` and `editorScheme` to refer to by name.
  ui?: ThemeUiOptions<ThemeColorRef<Palette>>; // The look of the IDE's own components (buttons, progress bars, tool windows).
  editorScheme?: ThemeEditorScheme<ThemeColorRef<Palette>> | PerSide<`${string}.${"icls" | "xml"}`>; // The editor colour scheme: written here, or a scheme file of the project exported from the IDE (`"schemes/Dusk.icls"`).
  undocumented?: ThemeUndocumented<ThemeColorRef<Palette>>; // Keys the IDE reads but does not list (see `ThemeUndocumented`); unchecked, so kept apart from `ui`.
  background?: ThemeBackground; // A picture behind the editor and the tool windows.
  emptyFrameBackground?: ThemeBackground; // A picture on the empty frame, shown when no file is open.
  iconColors?: Readonly<Partial<Record<IconColorKey, ThemeColorRef<Palette>>>>; // The IDE's icons recoloured: `{ "Actions.Red": "accent", "#db5860": "#d61a26" }`.
  icons?: Readonly<Record<string, string>>; // The IDE's icons replaced, by their path: `{ "/actions/compile.svg": "icons/factory.svg" }`. The new icon is an `.svg` file of the project, copied into the plugin; one that starts with `/` is already among its resources.
}
```

### `ThemeParent`

enum. One of the themes of the IDE a theme can build on, by its id: what the theme does not say, the parent says. One of `ThemeParent`'s values.

```ts
const ThemeParent = {
  DARCULA: "Darcula",
  INTELLIJ: "IntelliJ",
  EXPERIMENTAL_DARK: "ExperimentalDark",
  EXPERIMENTAL_LIGHT: "ExperimentalLight",
  JETBRAINS_LIGHT: "JetBrainsLightTheme",
  JETBRAINS_HIGH_CONTRAST: "JetBrainsHighContrastTheme",
  ISLANDS_DARK: "Islands Dark",
  ISLANDS_LIGHT: "Islands Light",
  ISLANDS_DARCULA: "Islands Darcula"
} as const;
```

### `ThemeTextAttributes`

interface. What one text attribute of the editor looks like.

```ts
interface ThemeTextAttributes<Color extends string> {
  foreground?: Color;
  background?: Color;
  fontStyle?: FontStyle;
  effects?: ThemeEffect<Color>;
  errorStripe?: Color; // The colour of the mark in the scroll bar's error stripe.
  inheritsFrom?: TextAttributesKeyName; // The attribute this one takes what it does not say from.
}
```

### `ToolbarItemOptions`

type. The options of a toolbar widget as `<name>.toolbar.svelte` writes them, before the defaults are filled in.

```ts
type ToolbarItemOptions = {
  placement?: "left" | "center" | "right"; // Where in the top bar it sits (`right` when left out). (default: ToolbarPlacement.RIGHT)
  title?: string; // Its name, as the toolbar's Customize dialog and screen readers say it (the file's name when left out).
  description?: string; // What it is for, shown where the IDE describes actions.
};
```

### `ToolbarPlacement`

enum. Where in the IDE's top bar (the main toolbar of the new UI) a toolbar widget sits. One of `ToolbarPlacement`'s values.

```ts
const ToolbarPlacement = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right"
} as const;
```

### `ToolbarWidgetOptions`

type. The name of before the rename, kept for one minor version.

```ts
type ToolbarWidgetOptions = Omit<ToolbarItemOptions, "title"> & {
  text?: string;
};
```

### `ToolInput`

type. What `run` is given as `input`: the zod object's output, or any object for a JSON Schema.

```ts
type ToolInput =
  Schema extends z.ZodType<unknown, unknown, z.core.$ZodTypeInternals<unknown, unknown>>
    ? z.output<Schema>
    : Readonly<Record<string, unknown>>;
```

### `ToolInputSchema`

type. A tool's input: a zod object, which also types and checks `input`, or a JSON Schema of an object.

```ts
type ToolInputSchema = z.ZodObject | JsonObjectSchema;
```

### `ToolResult`

type. What `run` returns: text for the agent, or an object it gets both as JSON text and as structured content.

```ts
type ToolResult = string | Readonly<Record<string, unknown>> | undefined | void;
```

### `ToolWindowAnchor`

enum. The name of before the rename, kept for one minor version.

```ts
const ToolWindowAnchor = {
  LEFT: "left",
  RIGHT: "right",
  BOTTOM: "bottom"
} as const;
```

### `ToolWindowOptions`

type. The name of before the rename, kept for one minor version.

```ts
type ToolWindowOptions = Omit<PanelOptions, "location"> & {
  anchor?: PanelLocation;
};
```

### `TreeDecoration`

type. How one file or folder looks in the project view; what is left out stays as the IDE has it.

```ts
type TreeDecoration = {
  badge?: string; // A short text after the name.
  color?: string; // The colour of the badge: `#rrggbb` or `#rrggbbaa`.
  tooltip?: string;
  icon?: string | { readonly svg: string; readonly png?: never; } | { readonly svg?: never; readonly png: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; ... 4 more ...; size?: number | undefined; }; } | { ...; };
  isHidden?: boolean; // Leaves the file or folder out of the project view.
};
```

### `TreeDecoratorOptions`

type. The name of before the rename, kept for one minor version.

```ts
type TreeDecoratorOptions = FileDecorationsOptions;
```

### `TreeItem`

type. A node put under a file or folder: `{ path }` alone is that file or folder itself, moved here when it stood beside the group; with a `label` it is a node of your own, which groups its `children` and opens `path` on a double click.

```ts
type TreeItem =
  | (TreeLook & {
      label: string;
      path?: string | undefined;
      children?: TreeItem[] | undefined;
    })
  | {
      path: string;
      label?: undefined;
    };
```

### `TreeNode`

type. A file or folder of the project view: what the `run` of a tree decorator is given.

```ts
type TreeNode = {
  path: string; // The absolute path of the file or folder, with forward slashes.
  name: string;
  isDirectory: boolean;
};
```

### `TypedEvent`

type. What an `onTyped` is given: the document right after the character, the caret and the character.

```ts
type TypedEvent = {
  text: string;
  path: string;
  version: number;
  languageId: string;
  offset: number;
  typed: string; // The character just typed; `offset` is where the caret is, after it.
};
```

### `TypingRulesOptions`

type. The typing rules as an entrypoint writes them.

```ts
type TypingRulesOptions = {
  filePatterns: string[];
  autoClosingPairs?: readonly { open: string; close: string }[]; // Typing `open` writes `close` after the caret; one-character pairs also surround a selection. (default: [])
  replacements?: readonly { typed: string; insert: string }[]; // Once `typed` is in front of the caret it becomes `insert`. (default: [])
  onEnterRules?: readonly { beforeText: RegExp; appendText: string }[]; // (default: [])
  triggerCharacters?: readonly string[]; // The characters `onTyped` is asked after; every character when left out.
  onTyped?: OnTyped; // Runs in Node after the character is in; its edits are dropped if the document changed meanwhile.
};
```

### `UriHandlerOptions`

type. The options of `uri-handler.ts`.

```ts
type UriHandlerOptions = {
  run: HandleUri; // Runs for each `jetbrains://<ide>/<plugin id>/<path>?<query>` link the IDE opens, given the link as a `URL`; a throw shows its message to the user.
};
```

### `ValuePage`

interface. A value with its picture, its range and the page every surface shows for it.

```ts
interface ValuePage {
  start: number;
  end: number;
  value: string;
  svg?: string; // The value's picture; undefined for a value listed text-only.
  html: string; // The page as HTML: the picture above the value's name, description and links.
}
```

### `ValuePicture`

interface. The picture of one value, and what its page says beside it.

```ts
interface ValuePicture {
  svg?: string; // A 16 by 16 SVG of the value; draw it in `currentColor` and the IDE paints it in the editor's text colour. Without one the value is listed text-only: its completion row and hover page, with no icon and no gutter mark.
  description?: string; // What the value means; "A value of <attribute>." when left out.
  url?: string; // A link to the value's reference.
  label?: string; // The text of that link; "Documentation" when left out.
  links?: readonly SymbolLink[]; // More links, shown with `url` in one row.
}
```

### `ValuePicturesOptions`

interface. The options of {@link defineValuePictures}.

```ts
interface ValuePicturesOptions {
  filePatterns: readonly string[]; // The files whose values get pictures, as every language provider names them: `["*.svelte"]`.
  picture: (value: ValuePlace & { value: string }) => ValuePicture | undefined; // The page of a value of an attribute, its picture optional; undefined where the attribute or value has none.
  values?: (place: ValuePlace) => readonly string[]; // The values completion offers for an attribute (an enum's members); none when left out.
}
```

### `ValuePlace`

interface. Where a value is written: the tag and the attribute it belongs to.

```ts
interface ValuePlace {
  tag: string;
  attribute: string;
}
```

### `VcsAnnotatedLine`

interface. Who last changed one line of a file.

```ts
interface VcsAnnotatedLine {
  revision: string;
  author: string;
  time: number; // In milliseconds since 1970.
  message?: string | undefined;
}
```

### `VcsChange`

interface. A file that differs from the last commit. Paths are absolute, or relative to the root.

```ts
interface VcsChange {
  path: string;
  status: VcsStatus;
  previousPath?: string | undefined; // Where a moved file was.
}
```

### `VcsCommit`

interface. One commit of the Log tab.

```ts
interface VcsCommit {
  id: string;
  parents?: readonly string[] | undefined; // The ids of the commits it follows; none for the first one.
  author: string;
  email?: string | undefined;
  time: number; // In milliseconds since 1970.
  message: string; // The first line is the subject.
  refs?: readonly VcsRef[] | undefined; // The branches and tags that point at it.
}
```

### `VcsCommitChange`

interface. A change as `commit` is given it: absolute paths with forward slashes, and the root it belongs to.

```ts
interface VcsCommitChange extends VcsChange {
  root: string;
}
```

### `VcsCommitFile`

interface. A file one commit changed, with its content on both sides for the diff.

```ts
interface VcsCommitFile extends VcsChange {
  before?: string | null | undefined;
  after?: string | null | undefined;
}
```

### `VcsOptions`

type. The name of before the rename, kept for one minor version.

```ts
type VcsOptions = SourceControlOptions;
```

### `VcsRef`

interface. A branch or tag that points at a commit.

```ts
interface VcsRef {
  name: string;
  type: VcsRefKind;
}
```

### `VcsRefKind`

enum. What a name in the log points at. One of `VcsRefKind`'s values.

```ts
const VcsRefKind = {
  HEAD: "head",
  BRANCH: "branch",
  REMOTE: "remote",
  TAG: "tag"
} as const;
```

### `VcsRevision`

interface. One commit of a file's history.

```ts
interface VcsRevision {
  revision: string;
  author: string;
  time: number; // When it was committed, in milliseconds since 1970.
  message: string;
  content?: string | undefined; // The file as of this commit, for the diff of the history; left out, there is nothing to compare.
}
```

### `WorkspaceSymbol`

type. One entry of Go to Class, Symbol or File: a name, and the place in a file it leads to.

```ts
type WorkspaceSymbol = {
  name: string;
  path: string;
  start?: number; // (default: 0)
  container?: string; // What it is part of (a module, a section), shown beside the name.
  icon?: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | ...;
  goTo?: "symbol" | "file" | "class"; // (default: GoTo.SYMBOL)
};
```

## Reference `intellij-svelte/components`

### `Button`

component. A push button.

```ts
// props: ButtonProps, plus every WidgetProps
{
  isDefault?: boolean; // Whether Enter presses it.
  onclick?: () => void; // Called when the user presses it.
  children?: Snippet; // What is inside it.
  icon?: IconName; // An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant.
  iconSrc?: string; // An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes.
}
```

Example:

```svelte
<Button isDefault onclick={save}>Save</Button>
```

### `ButtonProps`

interface. The props of `Button`; `isDefault` marks the one Enter presses.

```ts
interface ButtonProps extends ClickableProps {
  isDefault?: boolean; // Whether Enter presses it.
}
```

### `cancelAnimationFrame`

function. The web's `cancelAnimationFrame`.

```ts
function cancelAnimationFrame(frame: number): void;
```

Example:

```ts
cancelAnimationFrame(frame);
```

### `Canvas`

component. A 2D drawing surface painted by the IDE, with the web's canvas API.

```ts
// props: CanvasProps, plus every WidgetProps
{
  width?: number; // In CSS pixels, as the web's `canvas.width`; the IDE draws as sharp as the screen is. 300 when left out. (default: 300)
  height?: number; // 150 when left out. (default: 150)
  draw?: (frame: CanvasFrame) => void; // Paints the whole picture. It runs again when the state it reads changes, on a new size and after an edit under `dev`, each time on a cleared context.
  isAnimating?: boolean; // Whether `draw` runs every animation frame. (default: false)
  onpointerdown?: (event: CanvasPointerEvent) => void; // A button went down on the canvas.
  onpointerup?: (event: CanvasPointerEvent) => void; // A button came up.
  onpointermove?: (event: CanvasPointerEvent) => void; // The pointer moved, with or without a button held.
  onpointerenter?: (event: CanvasPointerEvent) => void; // The pointer came over the canvas.
  onpointerleave?: (event: CanvasPointerEvent) => void; // The pointer left it.
  onwheel?: (event: CanvasWheelEvent) => void; // The wheel turned over it; a notch is 100 CSS pixels.
  oncontextrestored?: () => void; // The picture was lost (the window moved to a screen of another density): paint it again.
}
// bind:this gives: getContext(contextId: "2d")
// bind:this gives: getContext(contextId: "webgpu")
// bind:this gives: getContext(contextId: "2d" | "webgpu")
```

Example:

```svelte
<Canvas label="Load" width={200} height={40} draw={({ context }) => context.fillRect(0, 0, load * 200, 40)} />
```

### `CanvasDirection`

const. `direction`. A value of `direction`.

```ts
const CanvasDirection: readonly [
    "inherit",
    "ltr",
    "rtl"
];
```

### `CanvasFillRule`

const. `fill` and `clip`'s rule. A fill rule.

```ts
const CanvasFillRule: readonly [
    "nonzero",
    "evenodd"
];
```

### `CanvasFontKerning`

const. `fontKerning`. A value of `fontKerning`.

```ts
const CanvasFontKerning: readonly [
    "auto",
    "normal",
    "none"
];
```

### `CanvasFontStretch`

const. `fontStretch`, from the narrowest. A value of `fontStretch`.

```ts
const CanvasFontStretch: readonly [
    "ultra-condensed",
    "extra-condensed",
    "condensed",
    "semi-condensed",
    "normal",
    "semi-expanded",
    "expanded",
    "extra-expanded",
    "ultra-expanded"
];
```

### `CanvasFontVariantCaps`

const. `fontVariantCaps`, in the order the host numbers them. A value of `fontVariantCaps`.

```ts
const CanvasFontVariantCaps: readonly [
    "normal",
    "small-caps",
    "all-small-caps",
    "petite-caps",
    "all-petite-caps",
    "unicase",
    "titling-caps"
];
```

### `CanvasFrame`

interface. What `draw` is given: the context, and the time of the frame in milliseconds.

```ts
interface CanvasFrame {
  context: CanvasRenderingContext2D; // What to draw on, cleared for this frame.
  time: number; // The time of the frame in milliseconds, as `requestAnimationFrame` gives it.
}
```

### `CanvasGradient`

class. The web's `CanvasGradient`. Java2D draws a radial gradient around one circle, so the first circle of `createRadialGradient` gives the focus and the share of the radius where the stops start.

```ts
class CanvasGradient {
  version: number;
  constructor(shape: { kind: (typeof GradientKind)[keyof typeof GradientKind]; points: readonly number[] });
  addColorStop(offset: number, color: string): void;
  encode(): number[];
}
```

Example:

```ts
const fade = context.createLinearGradient(0, 0, 0, 100);
fade.addColorStop(0, "#00e5ff");
fade.addColorStop(1, "transparent");
```

### `CanvasImageCanvas`

interface. What `drawImage` and `createPattern` take beside an `ImageBitmap`: a `Canvas`, or a context's `canvas`.

```ts
interface CanvasImageCanvas {
  getContext: (contextId: "2d") => ImageDrawing;
}
```

### `CanvasLineCap`

const. `lineCap`, in the order the host numbers them. A value of `lineCap`.

```ts
const CanvasLineCap: readonly [
    "butt",
    "round",
    "square"
];
```

### `CanvasLineJoin`

const. `lineJoin`. A value of `lineJoin`.

```ts
const CanvasLineJoin: readonly [
    "miter",
    "round",
    "bevel"
];
```

### `CanvasPattern`

class. The web's `CanvasPattern`, from `createPattern`: a picture repeated as a paint.

```ts
class CanvasPattern {
  constructor({ image, repetition }: { image: number; repetition: CanvasPatternRepetition });
  setTransform(transform?: MatrixInit): void;
  encode(): number[];
}
```

Example:

```ts
const tiles = context.createPattern(image, "repeat");
tiles?.setTransform({ a: 2, d: 2 });
```

### `CanvasPatternRepetition`

const. `createPattern`'s repetition. A repetition of a pattern.

```ts
const CanvasPatternRepetition: readonly [
    "repeat",
    "repeat-x",
    "repeat-y",
    "no-repeat"
];
```

### `CanvasPointerEvent`

type. The payload of a canvas's pointer events.

```ts
type CanvasPointerEvent = {
  offsetX: number;
  offsetY: number;
  button: number;
  buttons: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};
```

### `CanvasProps`

interface. The props of `Canvas`: a picture the plugin draws.

```ts
interface CanvasProps extends WidgetProps {
  label: string; // What a screen reader calls the picture.
  width?: number; // In CSS pixels, as the web's `canvas.width`; the IDE draws as sharp as the screen is. 300 when left out.
  height?: number; // 150 when left out.
  draw?: (frame: CanvasFrame) => void; // Paints the whole picture. It runs again when the state it reads changes, on a new size and after an edit under `dev`, each time on a cleared context.
  isAnimating?: boolean; // Whether `draw` runs every animation frame.
  onpointerdown?: (event: CanvasPointerEvent) => void; // A button went down on the canvas.
  onpointerup?: (event: CanvasPointerEvent) => void; // A button came up.
  onpointermove?: (event: CanvasPointerEvent) => void; // The pointer moved, with or without a button held.
  onpointerenter?: (event: CanvasPointerEvent) => void; // The pointer came over the canvas.
  onpointerleave?: (event: CanvasPointerEvent) => void; // The pointer left it.
  onwheel?: (event: CanvasWheelEvent) => void; // The wheel turned over it; a notch is 100 CSS pixels.
  oncontextrestored?: () => void; // The picture was lost (the window moved to a screen of another density): paint it again.
}
```

### `CanvasRenderingContext2D`

class. The web's `CanvasRenderingContext2D`, painted by the IDE. `measureText` and `getImageData` return promises.

```ts
class CanvasRenderingContext2D extends ImageDrawing {
  constructor(batch: CommandBatch, reader: CanvasReader);
  fillRect(x: number, y: number, width: number, height: number): void;
  strokeRect(x: number, y: number, width: number, height: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient;
  createConicGradient(startAngle: number, x: number, y: number): CanvasGradient;
  getContextAttributes(): {
    readonly alpha: true;
    readonly colorSpace: "srgb";
    readonly desynchronized: false;
    readonly willReadFrequently: false;
  };
  isContextLost(): boolean;
  measureText(text: string): Promise<{
    width: number;
    actualBoundingBoxAscent: number;
    actualBoundingBoxDescent: number;
    fontBoundingBoxAscent: number;
    fontBoundingBoxDescent: number;
    actualBoundingBoxLeft: number;
    actualBoundingBoxRight: number;
    emHeightAscent: number;
    emHeightDescent: number;
    hangingBaseline: number;
    alphabeticBaseline: number;
    ideographicBaseline: number;
  }>;
  getImageData(x: number, y: number, width: number, height: number): Promise<ImageData>;
}
```

Example:

```ts
context.fillStyle = "#00e5ff";
context.fillRect(0, 0, 100, 20);
const { width } = await context.measureText("done");
```

### `CanvasTextAlign`

const. `textAlign`. A value of `textAlign`.

```ts
const CanvasTextAlign: readonly [
    "start",
    "end",
    "left",
    "right",
    "center"
];
```

### `CanvasTextBaseline`

const. `textBaseline`. A value of `textBaseline`.

```ts
const CanvasTextBaseline: readonly [
    "alphabetic",
    "top",
    "hanging",
    "middle",
    "ideographic",
    "bottom"
];
```

### `CanvasTextRendering`

const. `textRendering`. A value of `textRendering`.

```ts
const CanvasTextRendering: readonly [
    "auto",
    "optimizeSpeed",
    "optimizeLegibility",
    "geometricPrecision"
];
```

### `CanvasView`

interface. A context's `canvas`: its size, and its context again.

```ts
interface CanvasView extends CanvasImageCanvas {
  width: number;
  height: number;
}
```

### `CanvasWheelEvent`

type. The payload of a canvas's `onwheel`.

```ts
type CanvasWheelEvent = {
  offsetX: number;
  offsetY: number;
  button: number;
  buttons: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  deltaX: number;
  deltaY: number;
};
```

### `CheckBox`

component. A check box with its text.

```ts
// props: CheckBoxProps, plus every WidgetProps
{
  isSelected?: boolean; // Whether the box is checked. (default: false) (bindable)
  isRequired?: boolean; // Whether it must be checked: an unchecked one is `:required` and `:invalid` to a stylesheet.
  onchange?: (event: SelectedEvent) => void; // Called when the user checks or unchecks the box.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<CheckBox bind:isSelected={isDone}>Done</CheckBox>
```

### `CheckBoxProps`

interface. The props of `CheckBox`; its child is the text beside the box.

```ts
interface CheckBoxProps extends TextProps {
  isSelected?: boolean; // Whether the box is checked.
  isRequired?: boolean; // Whether it must be checked: an unchecked one is `:required` and `:invalid` to a stylesheet.
  onchange?: (event: SelectedEvent) => void; // Called when the user checks or unchecks the box.
}
```

### `ClickableProps`

interface. What a component the user presses takes; `Link` takes exactly this.

```ts
interface ClickableProps extends TextProps, IconedProps {
  onclick?: () => void; // Called when the user presses it.
}
```

### `ComboBox`

component. A drop-down that picks one item by index.

```ts
// props: ComboBoxProps, plus every WidgetProps
{
  items: readonly (string | ComboBoxItem)[]; // Each item: its text, or an object with an icon or a group's heading.
  selectedIndex?: number; // The index of the selected item, from zero. (default: 0) (bindable)
  isRequired?: boolean; // Whether an item must be chosen: one with none (`selectedIndex` of -1) is `:required` and `:invalid` to a stylesheet.
  isSearchable?: boolean; // Typing in the box jumps to the item that matches.
  onchange?: (event: SelectedIndexEvent) => void; // Called when the user selects another item.
  isCutOffValueInTooltip?: boolean; // While the box is too narrow for the chosen item's text, its tooltip starts with that text.
  hasOwnPopup?: boolean; // The box shows no list of its own: show yours from `onopen`, usually in a `Popup` anchored on the box.
  onopen?: () => void; // With `hasOwnPopup`, called when the user opens the box.
}
```

Example:

```svelte
<ComboBox items={["All", "Open"]} bind:selectedIndex />
```

### `ComboBoxItem`

interface. An item of a `ComboBox` that shows more than text.

```ts
interface ComboBoxItem {
  text: string; // What it shows.
  icon?: string; // An `AllIcons` name, shown before the text.
  iconSrc?: string; // An image file by absolute path or `file:` URL, shown before the text.
  heading?: string; // The title of a group that starts at this item: the list draws it above the item, with a separator.
}
```

### `ComboBoxProps`

interface. The props of `ComboBox`: a drop-down the user picks one item from, by index.

```ts
interface ComboBoxProps extends WidgetProps {
  items: readonly (string | ComboBoxItem)[]; // Each item: its text, or an object with an icon or a group's heading.
  selectedIndex?: number; // The index of the selected item, from zero.
  isRequired?: boolean; // Whether an item must be chosen: one with none (`selectedIndex` of -1) is `:required` and `:invalid` to a stylesheet.
  isSearchable?: boolean; // Typing in the box jumps to the item that matches.
  onchange?: (event: SelectedIndexEvent) => void; // Called when the user selects another item.
  isCutOffValueInTooltip?: boolean; // While the box is too narrow for the chosen item's text, its tooltip starts with that text.
  hasOwnPopup?: boolean; // The box shows no list of its own: show yours from `onopen`, usually in a `Popup` anchored on the box.
  onopen?: () => void; // With `hasOwnPopup`, called when the user opens the box.
}
```

### `CompositeOperation`

const. The values of `globalCompositeOperation` Java2D can do. A value of `globalCompositeOperation`.

```ts
const CompositeOperation: readonly [
    "source-over",
    "source-in",
    "source-out",
    "source-atop",
    "destination-over",
    "destination-in",
    "destination-out",
    "destination-atop",
    "copy",
    "xor"
];
```

### `ContainerProps`

interface. A component with other components inside it.

```ts
interface ContainerProps extends WidgetProps {
  children?: Snippet; // What is inside it.
}
```

### `CornerRadius`

interface. A corner radius of `roundRect`.

```ts
interface CornerRadius {
  x?: number;
  y?: number;
}
```

### `createImageBitmap`

function. The web's `createImageBitmap`, for a PNG, JPEG, GIF, BMP, WebP, ICO or SVG with a size: the runtime addon reads the size from the file's header.

```ts
function createImageBitmap(source: Blob): Promise<ImageBitmap>;
```

Example:

```ts
const image = await createImageBitmap(blob);
```

### `Dialog`

component. The IDE's modal dialog.

```ts
// props: DialogProps, plus every WidgetProps
{
  title: string; // The title of the dialog window.
  isOpen?: boolean; // Whether it is shown; the dialog sets it to false when the user ends it, so `bind:isOpen` follows. (default: false) (bindable)
  okText?: string; // The text of the OK button; "OK" when left out.
  cancelText?: string; // The text of the Cancel button; "Cancel" when left out.
  error?: string | null; // Why OK cannot be pressed yet, shown in the dialog; null or an empty text means the input is valid. (default: null)
  onok?: () => void; // Called when the user presses OK, which is only possible while there is no `error`.
  oncancel?: () => void; // Called when the user cancels, with Cancel, Escape or the window's close button.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Dialog title="Rename" bind:isOpen onok={rename}><TextField bind:value={name} /></Dialog>
```

### `DialogProps`

interface. The props of `Dialog`: the IDE's modal dialog around your components, shown while `isOpen`.

```ts
interface DialogProps extends ContainerProps {
  title: string; // The title of the dialog window.
  isOpen?: boolean; // Whether it is shown; the dialog sets it to false when the user ends it, so `bind:isOpen` follows.
  okText?: string; // The text of the OK button; "OK" when left out.
  cancelText?: string; // The text of the Cancel button; "Cancel" when left out.
  error?: string | null; // Why OK cannot be pressed yet, shown in the dialog; null or an empty text means the input is valid.
  onok?: () => void; // Called when the user presses OK, which is only possible while there is no `error`.
  oncancel?: () => void; // Called when the user cancels, with Cancel, Escape or the window's close button.
}
```

### `DragEndEvent`

type. The payload of `ondragend`.

```ts
type DragEndEvent = {
  dropEffect: "none" | "move" | "copy";
};
```

### `DropEvent`

type. The payload of `ondrop`.

```ts
type DropEvent = {
  x: number;
  y: number;
  index: number | null;
  id: string | null;
  position: "before" | "after" | "on";
  data: Record<string, string>; // What was dragged, by type: `data["text/plain"]`.
  files: string[]; // The paths of the files dropped: from the Project view, the file manager or another component.
  source: { selectedIndices: number[]; selectedIds: string[] } | null; // What was selected in the component of this plugin the drag started on, or null for a drag from elsewhere.
};
```

### `DropPosition`

enum. Where a drop lands relative to the item under it. One of `DropPosition`'s values.

```ts
const DropPosition = {
  BEFORE: "before",
  ON: "on",
  AFTER: "after"
} as const;
```

### `HtmlPane`

component. Formatted text, drawn by Swing's HTML support.

```ts
// props: HtmlPaneProps, plus every WidgetProps
{
  html: string; // The text, in the HTML Swing reads (HTML 3.2 with some CSS). Escape what you did not write yourself.
  onlinkclick?: (event: LinkEvent) => void; // Called when the user clicks a link.
}
```

Example:

```svelte
<HtmlPane html="<b>3</b> open" onlinkclick={({ href }) => open(href)} />
```

### `HtmlPaneProps`

interface. The props of `HtmlPane`: formatted text that wraps to its width.

```ts
interface HtmlPaneProps extends WidgetProps {
  html: string; // The text, in the HTML Swing reads (HTML 3.2 with some CSS). Escape what you did not write yourself.
  onlinkclick?: (event: LinkEvent) => void; // Called when the user clicks a link.
}
```

### `Icon`

component. An icon alone, one of the IDE's or an image file.

```ts
// props: IconProps (see its entry), plus every WidgetProps
```

Example:

```svelte
<Icon name="AllIcons.Actions.Copy" label="Copy" />
```

### `IconedProps`

interface. What a component that can show an icon takes: one of the IDE's by name, or an image file by its path.

```ts
interface IconedProps {
  icon?: IconName; // An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant.
  iconSrc?: string; // An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes.
}
```

### `IconProps`

type. The props of `Icon`: a picture alone, from `name` (one of the IDE's) or `src` (a file's absolute path).

```ts
type IconProps = WidgetProps &
  (
    | {
        name: IconName;
        src?: never;
      }
    | {
        src: string;
        name?: never;
      }
  );
```

### `ImageBitmap`

class. The web's `ImageBitmap`: a picture `drawImage` takes. Its bytes cross to a canvas once, however often it is drawn.

```ts
class ImageBitmap {
  readonly id: number;
  readonly width: number;
  readonly height: number;
  pixels: Uint8Array | null;
  constructor({ data, width, height }: { data: string; width: number; height: number });
  get base64(): string;
  close(): void;
}
```

Example:

```ts
const logo = await createImageBitmap(new Blob([await readFile(runtime.getURL("logo.png"))]));
context.drawImage(logo, 8, 8);
```

### `ImageData`

class. The web's `ImageData`: four bytes (red, green, blue, alpha) per pixel.

```ts
class ImageData {
  readonly colorSpace = "srgb";
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  constructor(width: number, height: number, data?: Uint8ClampedArray<ArrayBuffer>);
  base64({ left, top, width, height }: { left: number; top: number; width: number; height: number }): string;
}
```

Example:

```ts
const pixels = new ImageData(2, 2);
pixels.data.fill(255);
```

### `ImageSmoothingQuality`

const. `imageSmoothingQuality`. A value of `imageSmoothingQuality`.

```ts
const ImageSmoothingQuality: readonly [
    "low",
    "medium",
    "high"
];
```

### `InteractionProps`

interface. The context menu and the drag and drop every component takes.

```ts
interface InteractionProps {
  contextMenu?: readonly MenuEntry[] | ((target: ItemTarget) => readonly MenuEntry[]); // The menu a right click (or the menu key) opens: the items, or a function that computes them for the row or node under the pointer, as the menu opens.
  draggable?: boolean; // Whether the user can drag it, or the selected rows of a list, tree or table.
  dragData?: Readonly<Record<string, string>>; // What a drag carries, by type, as `dataTransfer.setData` takes it: `"text/plain"` reaches editors and other apps, `"text/uri-list"` (`file:` URLs, one per line) is dropped as files, and any other type is the plugin's own.
  dropAccept?: readonly string[]; // Makes it a drop target for these types: `"Files"` for files, `"text/plain"`, or a type of `dragData`.
  ondrop?: (event: DropEvent) => void; // Something of an accepted type was dropped on it.
  ondragend?: (event: DragEndEvent) => void; // A drag that started on it ended.
}
```

### `ItemTarget`

type. What a `contextMenu` function is given.

```ts
type ItemTarget = {
  x: number;
  y: number;
  index: number | null;
  id: string | null;
  selectedIndices: number[]; // (default: [])
  selectedIds: string[]; // (default: [])
};
```

### `Label`

component. Text that is read, not pressed.

```ts
// props: LabelProps, plus every WidgetProps
{
  isBold?: boolean; // Whether the text is bold.
  children?: Snippet; // What is inside it.
  icon?: IconName; // An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant.
  iconSrc?: string; // An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes.
}
```

Example:

```svelte
<Label isBold>Todos: {count}</Label>
```

### `LabelProps`

interface. The props of `Label`: text that is read, not pressed.

```ts
interface LabelProps extends TextProps, IconedProps {
  isBold?: boolean; // Whether the text is bold.
}
```

### `Link`

component. A clickable link.

```ts
// props: ClickableProps, plus every WidgetProps
{
  onclick?: () => void; // Called when the user presses it.
  children?: Snippet; // What is inside it.
  icon?: IconName; // An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant.
  iconSrc?: string; // An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes.
}
```

Example:

```svelte
<Link onclick={() => open("https://example.com")}>Docs</Link>
```

### `List`

component. A list of texts with selection and activation.

```ts
// props: ListProps, plus every WidgetProps
{
  items: readonly string[]; // The text of each item.
  selectedIndex?: number; // The index of the selected item, from zero. (default: -1) (bindable)
  multiple?: boolean; // Whether the user can select several, as `<select multiple>`. (default: false)
  selectedIndices?: readonly number[]; // With `multiple`, the indices of the selected items, from zero. (default: []) (bindable)
  onselect?: (event: RowSelectionEvent) => void; // Called when the user selects an item.
  onactivate?: (event: RowSelectionEvent) => void; // A double click or Enter on an item.
  row?: Snippet<[ ListRowInfo ]>; // Draws one item with any component, in place of its text; the row grows to fit what it draws.
}
```

Example:

```svelte
<List items={names} bind:selectedIndex onactivate={({ selectedIndex }) => open(selectedIndex)} />
```

### `ListProps`

interface. The props of `List`: items shown all at once, where selecting and activating are separate events.

```ts
interface ListProps extends WidgetProps {
  items: readonly string[]; // The text of each item.
  selectedIndex?: number; // The index of the selected item, from zero.
  multiple?: boolean; // Whether the user can select several, as `<select multiple>`.
  selectedIndices?: readonly number[]; // With `multiple`, the indices of the selected items, from zero.
  onselect?: (event: RowSelectionEvent) => void; // Called when the user selects an item.
  onactivate?: (event: RowSelectionEvent) => void; // A double click or Enter on an item.
  row?: Snippet<[ListRowInfo]>; // Draws one item with any component, in place of its text; the row grows to fit what it draws.
}
```

### `ListRowInfo`

interface. What a `List`'s `row` snippet is given.

```ts
interface ListRowInfo {
  item: string; // The text of the item.
  index: number; // Its index.
}
```

### `LiveMode`

type. How soon a screen reader says a live component's change.

```ts
type LiveMode = "assertive" | "polite";
```

### `Matrix`

interface. A matrix as `getTransform` gives it.

```ts
interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}
```

### `MatrixInit`

interface. What `setTransform`, `addPath` and a pattern take: the web's `DOMMatrix2DInit`.

```ts
interface MatrixInit extends Partial<Matrix> {
  m11?: number;
  m12?: number;
  m21?: number;
  m22?: number;
  m41?: number;
  m42?: number;
}
```

### `MenuEntry`

interface. One item of a context menu or a toolbar, with the names `chrome.contextMenus` gives them.

```ts
interface MenuEntry {
  title?: string; // What it shows; a separator has none, and a toolbar button with an `icon` shows it as its tooltip.
  type?: ItemType; // `normal` when left out.
  checked?: boolean; // Whether a checkbox or a radio item is checked; the app keeps it.
  enabled?: boolean; // Whether the user can choose it.
  visible?: boolean; // Whether it is shown at all.
  icon?: string; // An `AllIcons` name or the path of an image file.
  actionId?: string; // An action of the IDE (`"$Copy"`), which brings its own text, icon and behaviour.
  children?: readonly MenuEntry[]; // The items of its submenu.
  onclick?: (info: { checked: boolean }) => void; // The user chose it; `checked` is what a checkbox or radio item is asked to become.
}
```

### `NumberField`

component. A number the user types or steps.

```ts
// props: NumberFieldProps, plus every WidgetProps
{
  value?: number; // The number. (default: 0) (bindable)
  min?: number; // The least the number may be.
  max?: number; // The most the number may be.
  step?: number; // How much the arrows change the number.
  oninput?: (event: NumberEvent) => void; // Called as the user changes the number.
}
```

Example:

```svelte
<NumberField bind:value={size} min={8} max={32} label="Size" />
```

### `NumberFieldProps`

interface. The props of `NumberField`: a number the user types or steps by `step`, kept between `min` and `max`.

```ts
interface NumberFieldProps extends WidgetProps {
  value?: number; // The number.
  min?: number; // The least the number may be.
  max?: number; // The most the number may be.
  step?: number; // How much the arrows change the number.
  oninput?: (event: NumberEvent) => void; // Called as the user changes the number.
}
```

### `Panel`

component. A container, laid out by its CSS.

```ts
// props: PanelProps, plus every WidgetProps
{
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Panel style="display: flex; gap: 8px"><Button>Run</Button></Panel>
```

### `PanelProps`

type. The props of `Panel`: how it arranges its children is its CSS (`display`, `gap`, `padding`), never a prop.

```ts
type PanelProps = ContainerProps;
```

### `Path2D`

class. The web's `Path2D`: a path built once and filled, stroked, clipped or hit tested many times.

```ts
class Path2D extends CanvasPath {
  readonly data: PathData;
  constructor(source?: Path2D | string);
  addPath(path: Path2D, transform?: MatrixInit): void;
  protected segment(verb: PathVerb, points: readonly number[]): void;
  protected currentPoint(): {
    x: number;
    y: number;
  } | null;
}
```

Example:

```ts
const star = new Path2D("M12 2L15 22L2 9H22L9 22Z");
context.fill(star);
```

### `Popup`

component. The IDE's popup beside an anchor.

```ts
// props: PopupProps, plus every WidgetProps
{
  anchor: Snippet; // What the popup opens beside, usually the button that opens it.
  children?: Snippet; // What is in the popup; its size and layout are its own CSS.
  isOpen?: boolean; // Whether it is open; bind it to follow the user closing it. (default: false) (bindable)
  placement?: PopupPlacement; // The side of the anchor it prefers; `"bottom"` when left out.
  onclose?: () => void; // Called when the user closes it, with Escape or a press outside.
}
```

Example:

```svelte
<Popup bind:isOpen>
  {#snippet anchor()}<Button onclick={() => (isOpen = true)}>Filter</Button>{/snippet}
  <CheckBox>Open only</CheckBox>
</Popup>
```

### `PopupPlacement`

enum. The side of its anchor a `Popup` prefers; the host flips it where there is no room. One member of `PopupPlacement`.

```ts
const PopupPlacement = {
  BOTTOM: "bottom",
  TOP: "top"
} as const;
```

### `PopupProps`

interface. The props of `Popup`: the IDE's popup, beside its anchor and inside the window.

```ts
interface PopupProps extends WidgetProps {
  anchor: Snippet; // What the popup opens beside, usually the button that opens it.
  children?: Snippet; // What is in the popup; its size and layout are its own CSS.
  isOpen?: boolean; // Whether it is open; bind it to follow the user closing it.
  placement?: PopupPlacement; // The side of the anchor it prefers; `"bottom"` when left out.
  onclose?: () => void; // Called when the user closes it, with Escape or a press outside.
}
```

### `ProgressBar`

component. A progress bar.

```ts
// props: ProgressBarProps, plus every WidgetProps
{
  value?: number; // From 0 to 1.
  isIndeterminate?: boolean; // Whether it shows motion alone, for work of unknown length.
}
```

Example:

```svelte
<ProgressBar value={done / total} />
```

### `ProgressBarProps`

interface. The props of `ProgressBar`: a known share of the work, or motion alone while the share is unknown.

```ts
interface ProgressBarProps extends WidgetProps {
  value?: number; // From 0 to 1.
  isIndeterminate?: boolean; // Whether it shows motion alone, for work of unknown length.
}
```

### `Radio`

component. A radio button with its text, as `<input type="radio">`: the buttons that bind one `group` are the choices.

```ts
// props: RadioProps, plus every WidgetProps
{
  value: Value; // What this button stands for.
  group?: Value; // The chosen value of the buttons that share it; bind it: `bind:group={size}`. (bindable)
  onchange?: (event: { value: Value; }) => void; // Called when the user chooses this button.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Radio bind:group={size} value="small">Small</Radio>
<Radio bind:group={size} value="large">Large</Radio>
```

### `RadioProps`

interface. The props of `Radio`; its child is the text beside the button.

```ts
interface RadioProps<Value> extends TextProps {
  value: Value; // What this button stands for.
  group?: Value; // The chosen value of the buttons that share it; bind it: `bind:group={size}`.
  onchange?: (event: { value: Value }) => void; // Called when the user chooses this button.
}
```

### `requestAnimationFrame`

function. The web's `requestAnimationFrame`, about 60 times a second. A frame asked for by a part of the plugin that is replaced or stopped never runs, so its loop ends there.

```ts
function requestAnimationFrame(callback: (time: number) => void): number;
```

Example:

```ts
function frame(time: number) {
  draw(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

### `Reveal`

component. Slides its child in and out of view.

```ts
// props: RevealProps, plus every WidgetProps
{
  isOpen: boolean; // Whether the child is in view.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Reveal {isOpen}><Label>Details</Label></Reveal>
```

### `RevealProps`

interface. The props of `Reveal`: one child, which slides into view and out of it.

```ts
interface RevealProps extends ContainerProps {
  isOpen: boolean; // Whether the child is in view.
}
```

### `ScrollPane`

component. Scrolls its child.

```ts
// props: ScrollPaneProps, plus every WidgetProps
{
  horizontalScrollBarPolicy?: "asNeeded" | "never"; // `"never"` holds the child at the pane's width, so its text wraps; `"asNeeded"` when left out.
  isStickingToEnd?: boolean; // Keeps the end in view while the content grows, until the user scrolls away from it.
  onscroll?: (event: ScrollEvent) => void; // Called as the pane scrolls.
  children?: Snippet; // What is inside it.
}
// bind:this gives: scrollTo({ top }: { top: number })
// bind:this gives: getScrollTop()
```

Example:

```svelte
<ScrollPane isStickingToEnd><Label>{log}</Label></ScrollPane>
```

### `ScrollPaneProps`

interface. The props of `ScrollPane`, named as `JScrollPane` names them.

```ts
interface ScrollPaneProps extends ContainerProps {
  horizontalScrollBarPolicy?: "asNeeded" | "never"; // `"never"` holds the child at the pane's width, so its text wraps; `"asNeeded"` when left out.
  isStickingToEnd?: boolean; // Keeps the end in view while the content grows, until the user scrolls away from it.
  onscroll?: (event: ScrollEvent) => void; // Called as the pane scrolls.
}
```

### `SearchField`

component. The IDE's search field.

```ts
// props: SearchFieldProps, plus every WidgetProps
{
  value?: string; // The text. (default: "") (bindable)
  placeholder?: string; // The hint shown while the field is empty.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  history?: readonly string[]; // The searches the history list offers, newest first; pressing Enter also adds the text to it.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter.
}
```

Example:

```svelte
<SearchField bind:value={query} placeholder="Search todos" />
```

### `SearchFieldProps`

interface. The props of `SearchField`: the IDE's search field, with a magnifier, a clear button and a history list.

```ts
interface SearchFieldProps extends WidgetProps {
  value?: string; // The text.
  placeholder?: string; // The hint shown while the field is empty.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  history?: readonly string[]; // The searches the history list offers, newest first; pressing Enter also adds the text to it.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter.
}
```

### `Separator`

component. A separator line.

```ts
// props: WidgetProps, plus every WidgetProps
```

Example:

```svelte
<Separator />
```

### `Slider`

component. A number picked by dragging.

```ts
// props: SliderProps, plus every WidgetProps
{
  value?: number; // The number. (default: 0) (bindable)
  min?: number; // The least the number may be.
  max?: number; // The most the number may be.
  step?: number; // How much the arrows change the number.
  oninput?: (event: NumberEvent) => void; // Called as the user changes the number.
}
```

Example:

```svelte
<Slider bind:value={volume} min={0} max={100} label="Volume" />
```

### `SliderProps`

type. The props of `Slider`: a number picked by dragging, reported when the drag ends.

```ts
type SliderProps = NumberFieldProps;
```

### `Spinner`

component. The IDE's spinning icon.

```ts
// props: SpinnerProps, plus every WidgetProps
```

Example:

```svelte
<Spinner label="Loading" />
```

### `SpinnerProps`

type. The props of `Spinner`: the IDE's spinning icon, for work of unknown length; it takes only what every component takes.

```ts
type SpinnerProps = WidgetProps;
```

### `Splitter`

component. Two children with a draggable divider.

```ts
// props: SplitterProps, plus every WidgetProps
{
  isVertical?: boolean; // Whether the split is vertical (see `proportion` for where the divider sits).
  proportion?: number; // The share of the first child, from 0 to 1.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Splitter proportion={0.3}><List {items} /><Panel /></Splitter>
```

### `SplitterProps`

interface. The props of `Splitter`: two children with a divider the user drags.

```ts
interface SplitterProps extends ContainerProps {
  isVertical?: boolean; // Whether the split is vertical (see `proportion` for where the divider sits).
  proportion?: number; // The share of the first child, from 0 to 1.
}
```

### `SvgImage`

component. A vector picture from SVG source.

```ts
// props: SvgImageProps, plus every WidgetProps
{
  svg: string; // The SVG source. Its `width` and `height` (or `viewBox`) are the largest size it is drawn at.
  isAnimating?: boolean | undefined; // Plays the SVG's own animation (`<animate>`) while true; otherwise the picture is drawn still.
}
```

Example:

```svelte
<SvgImage svg={chart} label="Open todos per file" />
```

### `SvgImageProps`

interface. The props of `SvgImage`: a vector picture, drawn by the IDE and scaled down to the width it is given.

```ts
interface SvgImageProps extends WidgetProps {
  svg: string; // The SVG source. Its `width` and `height` (or `viewBox`) are the largest size it is drawn at.
  isAnimating?: boolean | undefined; // Plays the SVG's own animation (`<animate>`) while true; otherwise the picture is drawn still.
  label: string; // What a screen reader calls the picture; required, because a picture carries meaning the user cannot read from text.
}
```

### `Switch`

component. An on/off switch with its text.

```ts
// props: SwitchProps, plus every WidgetProps
{
  isSelected?: boolean; // Whether the switch is on. (default: false) (bindable)
  onchange?: (event: SelectedEvent) => void; // Called when the user flips the switch.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Switch bind:isSelected={isLive}>Live updates</Switch>
```

### `SwitchProps`

interface. The props of `Switch`; its child is the text beside the switch.

```ts
interface SwitchProps extends TextProps {
  isSelected?: boolean; // Whether the switch is on.
  onchange?: (event: SelectedEvent) => void; // Called when the user flips the switch.
}
```

### `Tab`

component. One page of a Tabs.

```ts
// props: TabProps, plus every WidgetProps
{
  title: string; // The text on the tab's header.
  children?: Snippet; // What is inside it.
  icon?: IconName; // An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant.
  iconSrc?: string; // An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes.
}
```

Example:

```svelte
<Tabs><Tab title="Done" icon="AllIcons.Actions.Checked"><List {items} /></Tab></Tabs>
```

### `Table`

component. The IDE's table.

```ts
// props: TableProps, plus every WidgetProps
{
  columns: readonly TableColumn<Row>[]; // The columns, left to right.
  rows: readonly Row[]; // The rows, top to bottom.
  cell?: Snippet<[ TableCellInfo<Row> ]>; // Draws one cell, with any component; the column's `text` is shown when left out.
  selectedIndex?: number; // The index of the selected row, or -1 for none. (default: -1) (bindable)
  multiple?: boolean; // Whether the user can select several, as `<select multiple>`. (default: false)
  selectedIndices?: readonly number[]; // With `multiple`, the indices of the selected rows, from zero. (default: []) (bindable)
  onselect?: (event: RowSelectionEvent) => void; // Called when the user selects a row.
  onactivate?: (event: RowSelectionEvent) => void; // A double click or Enter on a row.
}
```

Example:

```svelte
<Table columns={[{ id: "name", title: "Name", text: row => row.name }]} rows={files} bind:selectedIndex />
```

### `TableCellInfo`

interface. What a `Table`'s `cell` snippet is given.

```ts
interface TableCellInfo<Row> {
  row: Row; // The row.
  rowIndex: number; // Its index.
  column: TableColumn<Row>; // The column.
  columnIndex: number; // Its index.
}
```

### `TableColumn`

interface. One column of a `Table`.

```ts
interface TableColumn<Row> {
  id: string; // Names the column.
  title: string; // The text of its header.
  width?: number; // Its width, in pixels the IDE scales; the table shares the room when left out.
  text?: (row: Row) => string; // The text of the cell of a row, when the table has no `cell` snippet.
}
```

### `TableProps`

interface. The props of `Table`: the IDE's table, whose cells may be drawn with components of your own.

```ts
interface TableProps<Row> extends WidgetProps {
  columns: readonly TableColumn<Row>[]; // The columns, left to right.
  rows: readonly Row[]; // The rows, top to bottom.
  cell?: Snippet<[TableCellInfo<Row>]>; // Draws one cell, with any component; the column's `text` is shown when left out.
  selectedIndex?: number; // The index of the selected row, or -1 for none.
  multiple?: boolean; // Whether the user can select several, as `<select multiple>`.
  selectedIndices?: readonly number[]; // With `multiple`, the indices of the selected rows, from zero.
  onselect?: (event: RowSelectionEvent) => void; // Called when the user selects a row.
  onactivate?: (event: RowSelectionEvent) => void; // A double click or Enter on a row.
}
```

### `TabProps`

interface. What a tab takes: its title, and an icon if it has one.

```ts
interface TabProps extends ContainerProps, IconedProps {
  title: string; // The text on the tab's header.
}
```

### `Tabs`

component. Tabs of which the selected one shows.

```ts
// props: TabsProps, plus every WidgetProps
{
  selectedIndex?: number; // The index of the selected item, from zero. (default: 0) (bindable)
  isUnderlined?: boolean; // Underlines the selected tab, also under a theme that draws tabs as filled boxes.
  onchange?: (event: SelectedIndexEvent) => void; // Called when the user selects another item.
  onclick?: (event: SelectedIndexEvent) => void; // Called when the user clicks a title, the selected one included, with its index.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Tabs bind:selectedIndex><Tab title="Open"><Label>None</Label></Tab></Tabs>
```

### `TabsProps`

interface. The props of `Tabs`: `Tab` children, of which the selected one shows.

```ts
interface TabsProps extends ContainerProps {
  selectedIndex?: number; // The index of the selected item, from zero.
  isUnderlined?: boolean; // Underlines the selected tab, also under a theme that draws tabs as filled boxes.
  onchange?: (event: SelectedIndexEvent) => void; // Called when the user selects another item.
  onclick?: (event: SelectedIndexEvent) => void; // Called when the user clicks a title, the selected one included, with its index.
}
```

### `TextArea`

component. Text over several lines.

```ts
// props: TextAreaProps, plus every WidgetProps
{
  value?: string; // The text. (default: "") (bindable)
  rows?: number; // How many lines are visible at once.
  placeholder?: string; // The hint shown while the area is empty.
  isReadOnly?: boolean; // Shows the text without letting it be changed; the user can still select and copy it.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter without Shift.
  onselectionchange?: (event: SelectionRangeEvent) => void; // Called when the caret or the selection moves.
}
// bind:this gives: focus()
// bind:this gives: setSelectionRange(range: { selectionStart: number; selectionEnd: number })
// bind:this gives: getSelectionRange()
```

Example:

```svelte
<TextArea bind:value={notes} rows={4} label="Notes" />
```

### `TextAreaProps`

interface. The props of `TextArea`: text over several lines, wrapped to its width. Enter is a new line, unless `onsubmit` is given: then Enter submits and Shift+Enter is the new line. Tab and Shift+Tab move to the next and the previous control, as in a web page.

```ts
interface TextAreaProps extends WidgetProps {
  value?: string; // The text.
  rows?: number; // How many lines are visible at once.
  placeholder?: string; // The hint shown while the area is empty.
  isReadOnly?: boolean; // Shows the text without letting it be changed; the user can still select and copy it.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter without Shift.
  onselectionchange?: (event: SelectionRangeEvent) => void; // Called when the caret or the selection moves.
}
```

### `TextField`

component. One line of text.

```ts
// props: TextFieldProps, plus every WidgetProps
{
  value?: string; // The text. (default: "") (bindable)
  isPassword?: boolean; // Shows dots for what is typed (for a token or a key); `value` is still the text. (default: false)
  placeholder?: string; // The hint shown while the field is empty.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  suggestions?: readonly string[]; // Auto completion: a list of those that hold what is typed; choosing one reports it as `onsubmit`.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter.
}
// bind:this gives: focus()
```

Example:

```svelte
<TextField bind:value={title} placeholder="New todo" onsubmit={add} />
```

### `TextFieldProps`

interface. The props of `TextField`: one line of text, with Enter reported as `onsubmit`.

```ts
interface TextFieldProps extends WidgetProps {
  value?: string; // The text.
  isPassword?: boolean; // Shows dots for what is typed (for a token or a key); `value` is still the text.
  placeholder?: string; // The hint shown while the field is empty.
  isRequired?: boolean; // Whether it must be filled in: an empty one is `:required` and `:invalid` to a stylesheet.
  suggestions?: readonly string[]; // Auto completion: a list of those that hold what is typed; choosing one reports it as `onsubmit`.
  oninput?: (event: ValueEvent) => void; // Called as the user types.
  onsubmit?: (event: ValueEvent) => void; // Called when the user presses Enter.
}
```

### `TextProps`

interface. A component whose text is its child: `<Button>Run</Button>`.

```ts
interface TextProps extends WidgetProps {
  children?: Snippet; // What is inside it.
}
```

### `Toolbar`

component. The IDE's toolbar: buttons, toggles, radio choices, separators and drop-downs, or actions of the IDE.

```ts
// props: ToolbarProps, plus every WidgetProps
{
  items: readonly MenuEntry[]; // The buttons, left to right; `type` makes a toggle, a radio choice or a separator, `children` a drop-down.
  isVertical?: boolean; // Whether the buttons run top to bottom.
}
```

Example:

```svelte
<Toolbar items={[{ title: "Refresh", icon: "AllIcons.Actions.Refresh", onclick: refresh }]} />
```

### `ToolbarProps`

interface. The props of `Toolbar`: a row (or column) of the IDE's toolbar buttons.

```ts
interface ToolbarProps extends WidgetProps {
  items: readonly MenuEntry[]; // The buttons, left to right; `type` makes a toggle, a radio choice or a separator, `children` a drop-down.
  isVertical?: boolean; // Whether the buttons run top to bottom.
}
```

### `Tooltip`

component. A tooltip holding components.

```ts
// props: TooltipProps, plus every WidgetProps
{
  anchor: Snippet; // What the pointer rests on; the first component of the snippet is the one that shows the tooltip.
  children?: Snippet; // What is inside it.
}
```

Example:

```svelte
<Tooltip>
  {#snippet anchor()}<Button>Info</Button>{/snippet}
  <Label>Details</Label>
</Tooltip>
```

### `TooltipProps`

interface. The props of `Tooltip`: the IDE's tooltip with your components in it.

```ts
interface TooltipProps extends ContainerProps {
  anchor: Snippet; // What the pointer rests on; the first component of the snippet is the one that shows the tooltip.
}
```

### `Tree`

component. The IDE's tree.

```ts
// props: TreeProps, plus every WidgetProps
{
  nodes: readonly TreeNode[]; // The top-level nodes.
  node?: Snippet<[ TreeNode ]>; // Draws one node, with any component; the node's `label` is shown when left out.
  selectedId?: string | null; // The id of the selected node, or null for none. (default: null) (bindable)
  multiple?: boolean; // Whether the user can select several. (default: false)
  isSingleClickActivated?: boolean; // One click activates a node that has no children, and opens or closes one that has, as in a menu.
  isLeafUnindented?: boolean; // A node with no children begins where its parent's arrow does, which leaves it that column for a mark of its own, such as a menu's checkmark.
  selectedIds?: readonly string[]; // With `multiple`, the ids of the selected nodes. (default: []) (bindable)
  onselect?: (event: NodeSelectionEvent) => void; // Called when the user selects a node.
  onactivate?: (event: NodeSelectionEvent) => void; // A double click or Enter on a node.
}
```

Example:

```svelte
<Tree nodes={[{ id: "src", children: [{ id: "src/a.ts" }] }]} bind:selectedId />
```

### `TreeNode`

interface. One node of a `Tree`: the id names it to the app, and the host keeps what the user opened across changes.

```ts
interface TreeNode {
  id: string; // Names the node: unique in the tree, and what `selectedId` and the events carry.
  label?: string; // The text of the node when the tree has no `node` snippet; the id when left out.
  children?: readonly TreeNode[]; // The nodes below it.
  isExpanded?: boolean; // Whether it starts open, the first time the tree sees it; the user's own opening and closing is kept after.
}
```

### `TreeProps`

interface. The props of `Tree`: the IDE's tree, whose nodes may be drawn with components of your own.

```ts
interface TreeProps extends WidgetProps {
  nodes: readonly TreeNode[]; // The top-level nodes.
  node?: Snippet<[TreeNode]>; // Draws one node, with any component; the node's `label` is shown when left out.
  selectedId?: string | null; // The id of the selected node, or null for none.
  multiple?: boolean; // Whether the user can select several.
  isSingleClickActivated?: boolean; // One click activates a node that has no children, and opens or closes one that has, as in a menu.
  isLeafUnindented?: boolean; // A node with no children begins where its parent's arrow does, which leaves it that column for a mark of its own, such as a menu's checkmark.
  selectedIds?: readonly string[]; // With `multiple`, the ids of the selected nodes.
  onselect?: (event: NodeSelectionEvent) => void; // Called when the user selects a node.
  onactivate?: (event: NodeSelectionEvent) => void; // A double click or Enter on a node.
}
```

### `WebView`

component. A web page inside the plugin's view.

```ts
// props: WebViewProps, plus every WidgetProps
{
  src?: string; // An absolute path to an HTML file, a folder holding `index.html`, or an `http(s)` URL.
  html?: string; // The page itself, as HTML; its relative links are read from `assetsRoot`.
  assetsRoot?: string; // The one folder local files are served from; the folder of `src` when left out.
  height?: number; // The height of the view, in pixels the IDE scales, until the page reports its own.
  isAutoHeight?: boolean; // The view takes the height of its page, which the injected script reports as the page grows and shrinks.
  allow?: WebViewPermission | readonly WebViewPermission[]; // What the page may use of the machine, as an `iframe`'s `allow` says it: `"microphone"` lets a local page call `getUserMedia({ audio: true })`, `"camera"` `getUserMedia({ video: true })`, and `["microphone", "camera"]` both at once. Nothing when left out, and never for an `http(s)` page. Geolocation is not offered: the IDE's browser has no way to answer a page's location request, so `navigator.geolocation` stays refused.
  onmessage?: (event: WebViewMessageEvent) => void; // What the page posted with `acquireVsCodeApi().postMessage(data)`.
  onunavailable?: (event: WebViewUnavailableEvent) => void; // Called once when the view cannot show a page, for a fallback of your own. Android Studio has no built-in browser.
}
// bind:this gives: postMessage(data: WebViewMessage | object)
```

Example:

```svelte
<WebView html="<p>Hi</p>" isAutoHeight onmessage={event => console.log(event.data)} />
```

### `WebViewPermission`

type. A device of the machine a web view's page may be allowed to use.

```ts
type WebViewPermission = "microphone" | "camera";
```

### `WebViewProps`

interface. The props of `WebView`: a web page, from `src` or from `html`, that talks to the plugin in JSON messages.

```ts
interface WebViewProps extends WidgetProps {
  src?: string; // An absolute path to an HTML file, a folder holding `index.html`, or an `http(s)` URL.
  html?: string; // The page itself, as HTML; its relative links are read from `assetsRoot`.
  assetsRoot?: string; // The one folder local files are served from; the folder of `src` when left out.
  height?: number; // The height of the view, in pixels the IDE scales, until the page reports its own.
  isAutoHeight?: boolean; // The view takes the height of its page, which the injected script reports as the page grows and shrinks.
  allow?: WebViewPermission | readonly WebViewPermission[]; // What the page may use of the machine, as an `iframe`'s `allow` says it: `"microphone"` lets a local page call `getUserMedia({ audio: true })`, `"camera"` `getUserMedia({ video: true })`, and `["microphone", "camera"]` both at once. Nothing when left out, and never for an `http(s)` page. Geolocation is not offered: the IDE's browser has no way to answer a page's location request, so `navigator.geolocation` stays refused.
  onmessage?: (event: WebViewMessageEvent) => void; // What the page posted with `acquireVsCodeApi().postMessage(data)`.
  onunavailable?: (event: WebViewUnavailableEvent) => void; // Called once when the view cannot show a page, for a fallback of your own. Android Studio has no built-in browser.
}
```

### `WebViewUnavailableEvent`

type. The payload of a web view's `onunavailable`: the sentence the view shows, and `missing`, the capability the project lacks (`"browser"`: the IDE has none, or runs with it off), or null when its browser is there and did not start.

```ts
type WebViewUnavailableEvent = {
  message: string;
  missing: "index" | "browser" | "terminal" | null;
};
```

### `WidgetProps`

interface. What every component takes.

```ts
interface WidgetProps extends InteractionProps {
  onfocus?: () => void; // Called when it gets the keyboard.
  onblur?: () => void; // Called when the keyboard leaves it.
  isEnabled?: boolean; // Whether the user can use it; a disabled component is shown dimmed.
  isVisible?: boolean; // Whether it is shown at all.
  tooltip?: string; // The text shown when the pointer rests on it.
  label?: string; // What a screen reader calls it, without its role ("Search", not "Search button"). When left out the name is the component's text, its `tooltip`, its `placeholder`, or the words of its icon's name, in that order; an icon-only component with none of them has no name, which `findUnnamedWidgets` reports.
  description?: string; // Extra words a screen reader says after the name; the `tooltip` when it says more than the name does.
  live?: LiveMode; // Makes a screen reader say the component's name as soon as it changes, without taking the focus: `"polite"` waits for the reader to finish, `"assertive"` interrupts it.
  id?: string; // What a stylesheet's `#name` selector picks it by.
  class?: ClassValue; // The classes the stylesheets' `.name` selectors pick it by: `class="row"`, or the array and object forms.
  style?: string; // Declarations for this component alone, written as in CSS: `style="flex: 1; width: 120px"`.
}
```

## Reference `intellij-svelte/ide`

### `ActionContext`

type. What `run` of an action is given: the file the action was invoked on (the editor's, or the one picked in a tree), every file selected with it, the editor's selection as offsets, the place the IDE names (`ActionPlace.EDITOR_POPUP`, `ActionPlace.MAIN_MENU`), and for a toggle the state the click asked for.

```ts
type ActionContext = {
  path: string | null;
  selectedPaths: string[];
  selectionStart: number | null;
  selectionEnd: number | null;
  place: string | null; // Where the action ran from: an `ActionPlace`, or a place another plugin names.
  isSelected: boolean | null;
};
```

### `ActionPlace`

enum. The places of the IDE an action runs from, as `ActionPlaces` of the IntelliJ Platform names them: what `context.place` holds. The IDE and other plugins add places of their own, so `place` is any text. One of `ActionPlace`'s values.

```ts
const ActionPlace = {
  UNKNOWN: "unknown",
  TOOLBAR: "toolbar",
  POPUP: "popup",
  KEYBOARD_SHORTCUT: "keyboard shortcut",
  MOUSE_SHORTCUT: "mouse shortcut",
  MAIN_MENU: "MainMenu",
  MAIN_TOOLBAR: "MainToolbar",
  EDITOR_POPUP: "EditorPopup",
  EDITOR_TOOLBAR: "EditorToolbar",
  EDITOR_FLOATING_TOOLBAR: "EditorFloatingToolbar",
  EDITOR_TAB_POPUP: "EditorTabPopup",
  EDITOR_TAB: "EditorTab",
  EDITOR_GUTTER: "ICON_NAVIGATION",
  EDITOR_GUTTER_POPUP: "ICON_NAVIGATION_SECONDARY_BUTTON",
  EDITOR_INLAY: "EditorInlay",
  PROJECT_VIEW_POPUP: "ProjectViewPopup",
  PROJECT_VIEW_TOOLBAR: "ProjectViewToolbar",
  TOOLWINDOW_TITLE: "ToolwindowTitle",
  TOOLWINDOW_POPUP: "ToolwindowPopup",
  TOOLWINDOW_CONTENT: "ToolwindowContent",
  STATUS_BAR_PLACE: "StatusBarPlace",
  ACTION_SEARCH: "GoToAction",
  NAVIGATION_BAR_POPUP: "NavBar",
  NAVIGATION_BAR_TOOLBAR: "NavBarToolbar",
  WELCOME_SCREEN: "WelcomeScreen",
  STRUCTURE_VIEW_POPUP: "StructureViewPopup",
  CHANGES_VIEW_POPUP: "ChangesViewPopup",
  USAGE_VIEW_POPUP: "UsageViewPopup",
  BOOKMARKS_VIEW_POPUP: "BookmarksPopup"
} as const;
```

### `addHighlighters`

function. Marks ranges of a file's text: a background, a stripe in the gutter, an icon in the gutter, or all of them. A range is whole lines (`startLine` to `endLine`, both included, from zero) or offsets (`start` to `end`); a colour is `#rrggbb`, `#rrggbbaa` or the name of a colour of the IDE's theme. The marks follow the text as it is edited, and go when the plugin stops.

```ts
function addHighlighters(highlighters: HighlightersOptions): Promise<{
  remove(): Promise<void>;
}>;
```

Example:

```ts
const path = "C:/project/src/main.ts";
const marks = await addHighlighters({
  path,
  ranges: [{ startLine: 4, endLine: 6 }],
  style: {
    gutter: { icon: "AllIcons.General.Warning", tooltip: "Check this", onClick: ({ line }) => console.log(line) }
  }
});
await marks.remove();
```

### `AddHighlighters`

type. What `addHighlighters` takes.

```ts
type AddHighlighters = {
  path: string;
  ranges: ({ startLine: number; endLine: number; } | { start: number; end: number; })[];
  style?: { background?: string | undefined; gutterColor?: string | undefined; stripeColor?: string | undefined; layer?: "additionalSyntax" | "caretRow" | "error" | "last" | "selection" | "syntax" | "warning" | undefined; tooltip?: string | undefined; gutter?: { icon: string | { glyph: { fontFamily: string; fontFile?: string ...;
};
```

### `allIndexKeys`

function. Every key the index of `<name>.index.ts` found in the project's files, each once, sorted. While there is no index it waits for one, up to a minute unless `options` says otherwise; a provider does not wait.

```ts
function allIndexKeys(name: string, options?: CapabilityWaitOptions): Promise<string[]>;
```

Example:

```ts
const headings = await allIndexKeys("headings");
const rightNow = await allIndexKeys("headings", { timeoutMs: 0 });
console.error(headings.join(", "));
```

### `applyEdits`

function. Replaces ranges of a file's text as one undoable command, in an editor or not. Offsets count UTF-16 code units in the text before any edit; ranges must not overlap.

```ts
function applyEdits(edits: ApplyEdits): Promise<{
  version: number;
}>;
```

Example:

```ts
const path = "C:/project/src/main.ts";
await applyEdits({ path, edits: [{ start: 0, end: 0, text: "// checked " }] });
```

### `ApplyEdits`

type. What `applyEdits` takes; with `version`, the edits are refused when the document has moved on from it.

```ts
type ApplyEdits = {
  path: string;
  edits: { start: number; end: number; text: string }[];
  commandName?: string;
  version?: number;
};
```

### `atReference`

function. The reference Claude Code and other agents read: `@src/app.ts#L4-9`, `@src/app.ts#L4` for one line, and the bare `@src/app.ts` when nothing is selected.

```ts
function atReference({ relativePath, startLine, endLine, text }: EditorSelection): string;
```

Example:

```ts
atReference({ path: "/w/src/a.ts", relativePath: "src/a.ts", startLine: 4, endLine: 9, text: "..." }); // "@src/a.ts#L4-9"
```

### `Capability`

enum. What a project may not have right now, in any IDE. Code asks "does this project have it now?", never which product it runs in. A new capability is one row here and one source in the host's `capabilities/CapabilitySource.kt`. One of the {@link Capability} names; the plain string, such as `"index"`, is as good.

```ts
const Capability = {
  INDEX: "index",
  BROWSER: "browser",
  TERMINAL: "terminal"
} as const;
```

### `CapabilityUnavailableError`

class. What a call rejects with when the project lacks a capability it takes: the index is still being built or never will be, or this IDE has no browser or no terminal. The call did not run, so it says nothing about what there is to find. Do the work another way, or call again when `onCapabilityChanged` says the project has it.

```ts
class CapabilityUnavailableError extends Error {
  readonly name: string;
  readonly capability: Capability;
  constructor({ capability, message }: { capability: Capability; message?: string });
  static [Symbol.hasInstance](value: unknown): value is CapabilityUnavailableError;
}
```

Example:

```ts
const headings = await allIndexKeys("headings").catch(error => {
  if (!(error instanceof CapabilityUnavailableError)) throw error; // `headings` is undefined: there is no index
});
```

### `CapabilityWaitOptions`

interface. How long a call waits for what the project lacks now, and what ends it early. Nothing is required.

```ts
interface CapabilityWaitOptions {
  timeoutMs?: number | undefined; // How long to wait for it, in milliseconds: `0` takes what there is now, `Infinity` waits for as long as it takes. `60_000` when left out, and `0` inside a provider (a completion, a hover), which answers while the user types. Only the waiting is cut off: work that has what it takes is finished, however long that is.
  signal?: AbortSignal | undefined; // Ends the call when it aborts, in the IDE too: it rejects with the signal's reason, as an aborted `fetch` does.
}
```

### `changedFiles`

function. The files that changed or were removed since `commit` was last called, for a build step that redoes only those, as JetBrains' external builders (JPS) do. Use it in the `run` of `defineBuildSystem`, which Build Project runs.

```ts
function changedFiles({ cwd, include, stateFile }: ChangedFilesOptions): Promise<{
  changed: string[];
  removed: string[];
  commit(): Promise<void>;
}>;
```

Example:

```ts
const { changed, removed, commit } = await changedFiles({ cwd: projectPath, include: "src/**\/*.proto" });
await compile(changed);
await commit(); // left out when the build fails, so the files stay changed
```

### `ChangedFilesOptions`

interface. Which files an incremental build watches.

```ts
interface ChangedFilesOptions {
  cwd: string; // The folder of the project.
  include: string | readonly string[]; // Globs relative to `cwd`, like `"src/**\/*.proto"`.
  stateFile?: string; // Where the last build is remembered; a file in the temporary folder, one per `cwd` and `include`, by default.
}
```

### `ClosedEditor`

type. What `onEditorClosed` hears: the file whose editor closed.

```ts
type ClosedEditor = DocumentPath;
```

### `CoveredFile`

interface. The measured lines of one file.

```ts
interface CoveredFile {
  path: string; // Absolute, or relative to the project's folder.
  lines: readonly CoveredLine[];
}
```

### `CoveredLine`

interface. The runs of one line, counted from zero.

```ts
interface CoveredLine {
  line: number;
  hits: number;
  isPartial?: boolean; // A line with a branch that never ran.
}
```

### `DiffRequest`

type. What `showDiff` compares: two texts or files.

```ts
type DiffRequest = {
  original: string | { path: string };
  modified: string | { path: string };
  title?: string;
  fileName?: string; // A name like `a.json` that chooses the highlighting of text sides.
  originalTitle?: string;
  modifiedTitle?: string;
};
```

### `DocumentChange`

type. What `onDocumentChanged` hears.

```ts
type DocumentChange = {
  path: string;
  version: number;
};
```

### `DocumentText`

type. The answer about a file: its text, the version that text has, and the IDE's name for its language.

```ts
type DocumentText = { text: string; version: number; languageId: string } | null;
```

### `EditorSelection`

interface. The active editor's selection, by lines: what a reference to it names.

```ts
interface EditorSelection {
  path: string; // The file's absolute path, with forward slashes.
  relativePath: string; // The path from the project's folder (the absolute path for a file outside it), with forward slashes.
  startLine: number; // The first selected line, counted from 1.
  endLine: number; // The last selected line, counted from 1: a selection that ends at the start of a line stops on the one before.
  text: string; // The selected text; empty when nothing is selected (the lines are then the caret's).
}
```

### `EditorState`

type. The answer about the active editor: its file, text and selection, or null with no editor open.

```ts
type EditorState = {
  path: string | null;
  text: string;
  selectedText: string;
  selectionStart: number;
  selectionEnd: number;
  line: number;
  column: number;
} | null;
```

### `EmbedOptions`

type. What `mountEmbed` takes; `props` may be left out only for a component that needs none.

```ts
type EmbedOptions<Props extends object> = {
  component: Component<Props>;
  path: string;
  afterLine: number;
  isSticky?: boolean;
  isSelfScrolling?: boolean;
  keepInViewFromLine?: number;
  onDispose?: () => void;
} & (Record<never, never> extends Props
  ? {
      props?: Props;
    }
  : {
      props: Props;
    });
```

### `FILE_LIMIT`

const. The most files a walk returns when the caller names no `limit`: enough for a completion list, small enough that a monorepo never stalls one.

```ts
const FILE_LIMIT: 500;
```

Example:

```ts
import { FILE_LIMIT, findProjectFiles } from "intellij-svelte/ide";
const files = await findProjectFiles({ roots: root, extensions: ["svelte"], limit: FILE_LIMIT * 2 });
```

### `FileKind`

enum. What a file holds, decided by its content: the sniffer reads its first bytes, its extension only picks candidates. One of {@link FileKind}.

```ts
const FileKind = {
  PICTURE: "picture",
  VIDEO: "video"
} as const;
```

### `FindFilesOptions`

interface. The options of {@link findProjectFiles}.

```ts
interface FindFilesOptions {
  roots: string | readonly string[]; // The folders to walk, and files to test as they are (a selection of files and folders).
  extensions?: readonly string[]; // File extensions to keep, with or without the dot, any case (`["svelte"]`).
  kind?: FileKind; // Keep only the files whose content is this kind; a file renamed to another format's extension still counts.
  limit?: number; // The most files returned; {@link FILE_LIMIT } when left out, `Infinity` for every file.
  skip?: readonly string[]; // Folder names skipped besides {@link SKIPPED_FOLDERS }.
}
```

### `findPadeSession`

function. The PADE agent session offering this project, when PADE (the agent workspace) opened it in this IDE and still runs. A message sent there lands in the agent's terminal as if typed. Look it up again before each send: PADE follows the user to another session, and stops offering a closed one.

```ts
function findPadeSession({ projectRoot, environment }?: PadeSessionOptions): Promise<
  | {
      agent: string;
      send: (text: string) => Promise<
        | {
            status: "failed";
            message: string;
          }
        | {
            status: "delivered" | "sessionGone";
          }
      >;
    }
  | undefined
>;
```

Example:

```ts
const session = await findPadeSession();
const result = await session?.send("Explain the selected function");
```

### `findProjectFiles`

function. Finds files of a project by extension, by what their content is, or both: folders are walked level by level, skipping {@link SKIPPED_FOLDERS } (and `skip`), and the walk stops at `limit`. Pictures and videos are decided by their bytes (the media sniffer), not their names. Symbolic links to folders are not followed.

```ts
function findProjectFiles({ roots, extensions, kind, limit, skip }: FindFilesOptions): Promise<string[]>;
```

Example:

```ts
const pictures = await findProjectFiles({ roots: projectRoot, kind: FileKind.PICTURE });
const components = await findProjectFiles({ roots: selectedPaths, extensions: ["svelte"], limit: Infinity });
const logos = await findProjectFiles({ roots: "C:/p/src", extensions: ["svg"], kind: FileKind.PICTURE, limit: 20 });
```

### `FrameworkSupport`

interface. A framework the plugin supports.

```ts
interface FrameworkSupport {
  name: string; // The framework's name, as the offer says it.
  files: string | readonly string[]; // Globs relative to the project's folder naming the files that can show the framework is used.
  isUsed?: (text: string) => boolean; // Whether a file's text shows it; any file that matches does when left out.
  configure: (found: { files: readonly string[] }) => void | Promise<void>; // Sets the project up, when the user presses the offer's button.
}
```

### `GutterAlignment`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GutterClick`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GutterIcon`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GutterMenuEntry`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `hasCapability`

function. Whether the project has something now: its `"index"`, the IDE's `"browser"` or its `"terminal"`. An IDE may come without one, and a project may stay without an index for as long as it is open, so what works without it should not wait for it.

```ts
function hasCapability(capability: Capability): Promise<boolean>;
```

Example:

```ts
if (!(await hasCapability("index"))) return searchOpenFiles(text);
const canShowPage = await hasCapability(Capability.BROWSER);
```

### `hideCoverage`

function. Takes away the coverage `showCoverage` painted.

```ts
function hideCoverage(): Promise<void>;
```

Example:

```ts
await hideCoverage();
```

### `HighlighterLayer`

enum. How far up the editor's stack of marks a highlighter is painted, as the constants of `HighlighterLayer` of the IntelliJ Platform name the layers; a higher one covers a lower one. One of `HighlighterLayer`'s values.

```ts
const HighlighterLayer = {
  CARET_ROW: "caretRow",
  SYNTAX: "syntax",
  ADDITIONAL_SYNTAX: "additionalSyntax",
  SELECTION: "selection",
  WARNING: "warning",
  ERROR: "error",
  LAST: "last"
} as const;
```

### `HighlightersOptions`

interface. What `addHighlighters` takes: the file, the ranges, and optionally how they look.

```ts
interface HighlightersOptions extends Omit<AddHighlighters, "style"> {
  style?: HighlightersStyle;
}
```

### `HighlightersStyle`

interface. How highlighters look: `background`, a stripe in the gutter (`gutterColor`, or `lineStatus` for the colours of the editor's own change markers), a `gutter` icon, and the `layer` they are painted on.

```ts
interface HighlightersStyle extends Omit<HighlighterStyle, "gutter" | "gutterIcon"> {
  lineStatus?: LineStatus; // The stripe of a kind of change, in the theme's colour for it; `gutterColor` wins when both are given.
  gutter?: GutterIcon; // An icon in the gutter beside each range, with its click, right-click menu, popup, alignment and label.
  gutterIcon?: string; // An icon in the gutter beside each range: a field of the IDE's icons or an `.svg` or `.png` file of `public/`.
  onClick?: GutterClickFunction; // Called when the gutter icon is pressed, which also makes the pointer a hand over it.
}
```

### `HighlighterStyle`

type. The look of a set of highlighters as it is written: a background, a stripe and an icon in the gutter, and the layer.

```ts
type HighlighterStyle = {
  background?: string;
  gutterColor?: string;
  stripeColor?: string; // A mark in the editor's overview ruler (the error stripe at the right edge), in this colour.
  layer?: "last" | "warning" | "error" | "selection" | "caretRow" | "syntax" | "additionalSyntax";
  tooltip?: string;
  gutter?: { icon: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined;...;
  gutterIcon?: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | ...; // The gutter icon alone.
};
```

### `HighlightRange`

type. One range to mark: whole lines (`startLine`, `endLine`) or offsets (`start`, `end`).

```ts
type HighlightRange = { startLine: number; endLine: number } | { start: number; end: number };
```

### `ICON_NAMES`

const. Every icon the IDE names in code.

```ts
const ICON_NAMES: readonly string[]; // 1412 literal values
```

### `IconName`

type. An icon of the IDE, named as code names it: `AllIcons.Actions.Copy`.

```ts
type IconName = (typeof ICON_NAMES)[number];
```

### `IdeNotConnectedError`

class. What an IDE call throws when the plugin is not running inside the host.

```ts
class IdeNotConnectedError extends Error {
  readonly name: string;
  constructor();
}
```

### `ImageBox`

interface. What `readImage` fits a picture into, in logical pixels: a box, its proportions kept and never enlarged.

```ts
interface ImageBox {
  width?: number;
  height?: number;
}
```

### `IndexOccurrence`

type. One match an index holds: its key, and where in which file the key stands.

```ts
type IndexOccurrence = {
  key: string;
  path: string;
  start: number;
  end: number;
};
```

### `insertAfterNode`

function. The edit that inserts `text` right after a node of {@link readSyntaxTree}.

```ts
function insertAfterNode({ node: { end }, text }: NodeText): {
  start: number;
  end: number;
  text: string;
};
```

Example:

```ts
const last = tree?.children.at(-1);
if (last) await applyEdits({ path, edits: [insertAfterNode({ node: last, text: "\n" })] });
```

### `insertBeforeNode`

function. The edit that inserts `text` right before a node of {@link readSyntaxTree}.

```ts
function insertBeforeNode({ node: { start }, text }: NodeText): {
  start: number;
  end: number;
  text: string;
};
```

Example:

```ts
const [first] = tree?.children ?? [];
if (first) await applyEdits({ path, edits: [insertBeforeNode({ node: first, text: "// generated\n" })] });
```

### `isProjectActive`

function. Whether the plugin is active in the open project: the config's `activeWhen` holds, or there is none. The IDE already hides the plugin's actions, tool windows and providers where it does not; this is for the plugin's own code.

```ts
function isProjectActive(): Promise<boolean>;
```

Example:

```ts
if (!(await isProjectActive())) return;
```

### `isProjectTrusted`

function. Whether the user trusts the open project. An untrusted one is open in the IDE's safe mode: running its scripts, binaries or config files would run a stranger's code.

```ts
function isProjectTrusted(): Promise<boolean>;
```

Example:

```ts
if (!(await isProjectTrusted())) return "Trust the project to run its tasks";
```

### `license`

const. The plugin's JetBrains Marketplace license. The config's `manifest.productDescriptor` names the product code; the IDE's license is verified against JetBrains' certificates, as the Marketplace asks of a paid plugin.

```ts
const license: {
    check: () => Promise<{
        state: "licensed" | "unknown" | "unlicensed";
        expiresAt: number | null;
    }>;
    requestRegistration(message?: string): Promise<void>;
};
```

Example:

```ts
const { state } = await license.check();
if (state === LicenseState.UNLICENSED) await license.requestRegistration("Sync needs a license");
```

### `License`

type. The license of the plugin, as `license.check()` answers.

```ts
type License = {
  state: "unknown" | "licensed" | "unlicensed";
  expiresAt: number | null; // When the license ends, in milliseconds since 1970, when the IDE says.
};
```

### `LicenseState`

enum. What the IDE's license check says of the plugin. One of `LicenseState`'s values.

```ts
const LicenseState = {
  LICENSED: "licensed",
  UNLICENSED: "unlicensed",
  UNKNOWN: "unknown"
} as const;
```

### `LineStatus`

enum. The kind of change a stripe in the gutter shows, as the editor's own change markers do: it takes the colour of the theme's added, modified or deleted lines. One of `LineStatus`'s values.

```ts
const LineStatus = {
  ADDED: "added",
  MODIFIED: "modified",
  DELETED: "deleted"
} as const;
```

### `MergeRequest`

type. What `showMerge` merges: the ancestor and both sides.

```ts
type MergeRequest = {
  base: string | { path: string }; // The common ancestor of the two sides.
  ours: string | { path: string };
  theirs: string | { path: string };
  title?: string;
  fileName?: string; // A name like `a.json` that chooses the highlighting of text sides.
};
```

### `mountEmbed`

function. Shows a component inside the editor of a file, as a block under one of its lines: as wide as the editor, as tall as its content. The file must be open in an editor; the embed goes when that editor closes or the plugin stops. In development, mounting a sticky component again in the same file after a hot update disposed modules removes the copy the old code left behind.

```ts
function mountEmbed<Props extends object>({
  component,
  props,
  path,
  afterLine,
  isSticky,
  isSelfScrolling,
  keepInViewFromLine,
  onDispose
}: EmbedOptions<Props>): Promise<{
  update(changes: Partial<Props>): void;
  moveTo({
    path: toPath,
    afterLine: toLine,
    keepInViewFromLine: toKeptLine
  }: {
    path?: string;
    afterLine: number;
    keepInViewFromLine?: number;
  }): Promise<void>;
  dispose: () => Promise<void>;
}>;
```

Example:

```ts
const path = "C:/project/src/main.ts";
const embed = await mountEmbed({ component: Note, props: { text: "Start here" }, path, afterLine: 4 });
embed.update({ text: "Now here" });
await embed.dispose();
```

### `NodeText`

interface. A node of {@link readSyntaxTree} and the text an edit of it writes.

```ts
interface NodeText {
  node: TextRange;
  text: string;
}
```

### `offerFrameworkSupport`

function. Looks for a framework in the project and, when it is there, offers to set the plugin up for it, as the IDE's "framework detected" balloon does. "Don't ask again" is remembered for the project. Call it as the plugin starts.

```ts
function offerFrameworkSupport({ name, files, isUsed, configure }: FrameworkSupport): Promise<string[]>;
```

Example:

```ts
await offerFrameworkSupport({
  name: "Tailwind CSS",
  files: "package.json",
  isUsed: text => text.includes('"tailwindcss"'),
  configure: setUp
});
```

### `onCapabilityChanged`

function. Hears the project getting a capability or losing it, such as its index while the IDE builds it again. For what is true already, ask `hasCapability` after calling this, so no change falls between the two.

```ts
function onCapabilityChanged(capability: Capability, listener: (isAvailable: boolean) => void): () => void;
```

Example:

```ts
const stop = onCapabilityChanged("index", isReady => setStatusBarMessage(isReady ? "Search is ready" : "Indexing"));
stop();
```

### `onDocumentChanged`

function. Hears every change to a document's text, typed or made by a command.

```ts
function onDocumentChanged(listener: ChangeListener): () => void;
```

Example:

```ts
const stop = onDocumentChanged(({ path, version }) => console.log(path, version));
stop();
```

### `onEditorClosed`

function. Hears an editor of a file closing.

```ts
function onEditorClosed(listener: ClosedListener): () => void;
```

Example:

```ts
const stop = onEditorClosed(({ path }) => console.log(`closed ${path}`));
stop();
```

### `openFile`

function. Opens a file in the editor, at a line and column when given (both from zero).

```ts
function openFile(file: OpenFile): Promise<void>;
```

Example:

```ts
await openFile({ path: "/project/src/a.ts", line: 4 });
```

### `OpenFile`

type. The payload naming a file to open, with the line and column to put the caret on when given.

```ts
type OpenFile = {
  path: string;
  line?: number;
  column?: number;
  isFocused?: boolean; // `false` shows the file and leaves the keyboard where it is.
};
```

### `PadeSendResult`

type. How a message to a PADE session ended: `status`, and for a failure the `message` to show the user.

```ts
type PadeSendResult =
  | {
      readonly status: typeof PadeSendStatus.DELIVERED | typeof PadeSendStatus.SESSION_GONE;
    }
  | {
      readonly status: typeof PadeSendStatus.FAILED;
      readonly message: string;
    };
```

### `PadeSendStatus`

enum. How a message to a PADE session ended.

```ts
const PadeSendStatus = {
  DELIVERED: "delivered",
  SESSION_GONE: "sessionGone",
  FAILED: "failed"
} as const;
```

### `PadeSession`

interface. An agent session in PADE that takes text from the editor.

```ts
interface PadeSession {
  agent: string; // PADE's agent id: `claude`, `codex`, `gemini`...
  send: (text: string) => Promise<PadeSendResult>; // Types `text` into the session's composer and submits it, as if the user had typed it.
}
```

### `PadeSessionOptions`

interface. What `findPadeSession` looks for, and where; everything is found by default.

```ts
interface PadeSessionOptions {
  projectRoot?: string; // The project folder to look for; the open project's by default.
  environment?: PadeEnvironment; // Where to read PADE's discovery files from; this machine's by default. For tests.
}
```

### `parseLcov`

function. Reads an LCOV report (`lcov.info`), which most coverage tools can write.

```ts
function parseLcov(report: string): CoveredFile[];
```

Example:

```ts
const files = parseLcov(await readFile("coverage/lcov.info", "utf8"));
```

### `PickItem`

interface. What the quick pick shows for a value, and how that value comes back.

```ts
interface PickItem<Value> {
  value: Value;
  label: string; // What the filter matches.
  description?: string; // Grey text beside the label.
  detail?: string; // Grey text under the label.
  isPicked?: boolean; // Selected when a pick of many opens.
}
```

### `PickOptions`

interface. What `pickValues` shows.

```ts
interface PickOptions<Value> {
  items: readonly PickItem<Value>[];
  title?: string;
  placeholder?: string; // The grey hint under the list.
  canPickMany?: boolean; // Checkboxes: several items may be chosen.
  canMatchDescription?: boolean; // The filter also matches each item's description.
  canMatchDetail?: boolean; // The filter also matches each item's detail.
}
```

### `pickValue`

function. Shows a quick pick of one item; resolves with its value, `undefined` when it was dismissed.

```ts
function pickValue<Value>(options: Omit<PickOptions<Value>, "canPickMany">): Promise<Value | undefined>;
```

Example:

```ts
const branch = await pickValue({ items: branches.map(name => ({ value: name, label: name })), title: "Checkout" });
if (branch !== undefined) await checkout(branch);
```

### `pickValues`

function. Shows a quick pick; resolves with the values of the items chosen, `undefined` when it was dismissed.

```ts
function pickValues<Value>({
  items,
  title,
  placeholder,
  canPickMany,
  canMatchDescription,
  canMatchDetail
}: PickOptions<Value>): Promise<Value[] | undefined>;
```

Example:

```ts
const tags = await pickValues({
  items: [
    { value: 1, label: "bug" },
    { value: 2, label: "docs" }
  ],
  canPickMany: true
});
if (tags) await label(tags);
```

### `Progress`

interface. What the work is given to report with and to hear a cancel from.

```ts
interface Progress {
  signal: AbortSignal; // Aborts when the user presses Cancel, or when `options.signal` aborts; the work decides how to stop.
  report: (update: Pick<ReportProgress, "value" | "message">) => void; // Moves the progress: `value` is a share from 0 to 1 (leave it out for work of unknown length), `message` what is happening.
}
```

### `ProgressLocation`

enum. Where a progress is shown, as the progress `Task` of the IntelliJ Platform decides it. One of `ProgressLocation`'s values.

```ts
const ProgressLocation = {
  STATUS_BAR: "statusBar",
  MODAL: "modal"
} as const;
```

### `ProgressOptions`

interface. What `withProgress` says about the work: only the title is required.

```ts
interface ProgressOptions {
  title: string; // The name of the work, as the progress shows it.
  location?: ProgressLocation; // Where the progress is shown: `"statusBar"` (the default) is a background task, `"modal"` blocks the IDE.
  isCancellable?: boolean; // Whether the progress has a Cancel button, which aborts `progress.signal` (`false` when left out).
  signal?: AbortSignal; // Another signal that aborts `progress.signal` too, such as one the plugin already holds.
  notify?: boolean | string; // A balloon shown when the work succeeds: `true` for "<title> finished", or the text itself.
}
```

### `ProjectInfo`

type. The answer about the open project: its name and where it is on disk.

```ts
type ProjectInfo = {
  name: string;
  basePath: string | null;
};
```

### `ProviderKind`

enum. The language-feature kinds a refresh may name: the ones the host asks about a document. One of `ProviderKind`'s values.

```ts
const ProviderKind = {
  DIAGNOSTICS: "diagnostics",
  HIGHLIGHTING: "highlighting",
  INLAYS: "inlays",
  PREVIEWS: "previews",
  COMPLETION: "completion",
  HOVER: "hover",
  REFERENCES: "references",
  FOLDING: "folding",
  MARKERS: "markers",
  GUTTER_TEXT: "gutterText",
  BANNER: "banner",
  STRUCTURE: "structure",
  COLORS: "colors",
  SYMBOLS: "symbols",
  SEARCH: "search",
  COLUMN: "column",
  TREE: "tree",
  VCS: "vcs",
  ICONS: "icons",
  CODE_VISION: "codeVision",
  CONSOLE_LINKS: "consoleLinks",
  SPELLING: "spelling",
  TESTS: "tests",
  RUN_ANYTHING: "runAnything",
  SERVICES: "services"
} as const;
```

### `queryIndex`

function. Where a key occurs in the project's files, as the index of `<name>.index.ts` holds it. It reads the IDE's index storage, so it opens no file. While there is no index it waits for one, up to a minute unless `options` says otherwise; a provider does not wait, and one that lets the error through answers nothing.

```ts
function queryIndex(
  name: string,
  key?: string,
  options?: CapabilityWaitOptions
): Promise<
  {
    key: string;
    path: string;
    start: number;
    end: number;
  }[]
>;
```

Example:

```ts
const uses = await queryIndex("headings", "Setup");
const rightNow = await queryIndex("headings", "Setup", { timeoutMs: 0 });
const everyKey = await queryIndex("headings", undefined, { signal });
```

### `querySelector`

function. The first node {@link querySelectorAll} finds.

```ts
function querySelector(query: { node: SyntaxNode; selector: string }): SyntaxNode | null;
```

Example:

```ts
const main = querySelector({ node: tree, selector: "function[name=main]" });
```

### `querySelectorAll`

function. Every node of the tree that matches a CSS-like selector, in the order of the text: types (quoted when they hold a space), `*`, descendants, `>` children, `,` alternatives and `[name=…]`, `[error]`.

```ts
function querySelectorAll({ node, selector }: { node: SyntaxNode; selector: string }): SyntaxNode[];
```

Example:

```ts
const methods = querySelectorAll({ node: tree, selector: "class > method[name=main]" });
```

### `readDocument`

function. A file's text as the IDE holds it, unsaved changes included, whether or not an editor shows it.

```ts
function readDocument(path: string): Promise<{
  text: string;
  version: number;
  languageId: string;
} | null>;
```

Example:

```ts
const document = await readDocument("C:/project/src/main.ts");
console.log(document?.text.length, document?.languageId);
```

### `readEditor`

function. The active text editor: file, text, selection and caret, or `null` when no editor is open.

```ts
function readEditor(): Promise<{
  path: string | null;
  text: string;
  selectedText: string;
  selectionStart: number;
  selectionEnd: number;
  line: number;
  column: number;
} | null>;
```

Example:

```ts
const editor = await readEditor();
console.log(editor?.path, editor?.selectedText);
```

### `readIcon`

function. Any icon of the IDE, drawn by the host in the IDE's current theme (a dark variant in a dark theme), as `{ png }` to put in an inlay, a completion item or a web view. `null` when the name is not an icon or the file cannot be read.

```ts
function readIcon(
  options: (
    | {
        name: IconName;
      }
    | {
        path: string;
      }
  ) & {
    size?: number;
  }
): Promise<
  | {
      svg: string;
    }
  | {
      png: string;
    }
  | null
>;
```

Example:

```ts
const image = await readIcon({ name: "AllIcons.Actions.Copy", size: 16 });
if (image) return [{ offset, image }]; // an inlay
await readIcon({ path: runtime.getURL("icons/run.svg") }); // an image file of the plugin
```

### `readImage`

function. Fits a picture the host can decode into a box, for a place that takes only `{ svg }` or `{ png }`: it returns the picture as the host draws it and the size it has there. An SVG stays SVG, sized; a raster picture (PNG, JPEG, GIF, BMP, whatever the JVM decodes) is redrawn as PNG; with a `background` colour every picture is redrawn as PNG on it. `null` when the host cannot read it.

```ts
function readImage(
  options: ImageBox & {
    source:
      | {
          svg: string;
        }
      | {
          data: string;
        }
      | {
          dataUri: string;
        }
      | Extract<
          LanguageImage,
          | {
              glyph: unknown;
            }
          | {
              text: string;
            }
        >;
    background?: string;
  }
): Promise<{
  image:
    | {
        svg: string;
      }
    | {
        png: string;
      };
  width: number;
  height: number;
} | null>;
```

Example:

```ts
const source = { dataUri: "data:image/bmp;base64,..." }; // or { data }, { svg }, { glyph: { fontFamily, codePoint } }
const picture = await readImage({ source, height: 16, background: "#1e1f22" });
if (picture) return [{ offset, image: picture.image, width: picture.width, height: picture.height }];
```

### `readProjectInfo`

function. The name and folder of the open project.

```ts
function readProjectInfo(): Promise<{
  name: string;
  basePath: string | null;
}>;
```

Example:

```ts
const { name, basePath } = await readProjectInfo();
console.error(name, "lives in", basePath ?? "no folder");
```

### `readSelection`

function. The active editor's selection by lines, with the file's path from the project's folder; `undefined` with no editor open.

```ts
function readSelection(): Promise<
  | {
      path: string;
      relativePath: string;
      startLine: number;
      endLine: number;
      text: string;
    }
  | undefined
>;
```

Example:

```ts
const selection = await readSelection();
console.error(selection?.relativePath, selection?.startLine, selection?.endLine);
```

### `readSyntaxTree`

function. The syntax tree the IDE parsed a file into, with the text as it is typed: a `grammar` language's rules and tokens by name, and any other language's element types.

```ts
function readSyntaxTree(
  path: string
): Promise<import("../../../protocol/areas/editor/syntax-tree.js").SyntaxNode | null>;
```

Example:

```ts
const tree = await readSyntaxTree(file.path);
const functions = tree?.children.filter(node => node.type === "function") ?? [];
```

### `readThemeColors`

function. The colours of the IDE as it looks now, one for every `ThemeColorKey`: the editor's colour scheme gives `background`, `foreground`, `selection`, `caret`, `lineNumber` and `gutterBackground`, the UI theme the rest.

```ts
function readThemeColors(): Promise<
  Record<
    | "accent"
    | "background"
    | "border"
    | "caret"
    | "error"
    | "foreground"
    | "gutterBackground"
    | "info"
    | "lineNumber"
    | "link"
    | "selection"
    | "warning",
    string
  >
>;
```

Example:

```ts
const { background, accent } = await readThemeColors();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => void readThemeColors());
```

### `readUastTree`

function. The IDE's language-independent tree of a Java, Kotlin or other JVM file (UAST), in the shape of {@link readSyntaxTree}: nodes such as `UClass`, `UMethod` and `UCallExpression`, with their `name`.

```ts
function readUastTree(path: string): Promise<import("../../../protocol/areas/editor/syntax-tree.js").SyntaxNode | null>;
```

Example:

```ts
const tree = await readUastTree(file.path);
const methods = tree ? querySelectorAll({ node: tree, selector: "UClass > UMethod" }) : [];
```

### `refreshProviders`

function. Makes the IDE ask the language providers again: it forgets what it kept for the open files and re-runs the highlighting, the inlays and the completion state. Call it when something a provider reads has changed that the text does not show: a remote picture that arrived, a setting. Where the IDE is not connected (a dev server, a unit test) there is nothing to refresh, so it does nothing instead of throwing.

```ts
function refreshProviders(kind?: ProviderKind): Promise<void>;
```

Example:

```ts
settings.subscribe(() => void refreshProviders("inlays"));
await refreshProviders(); // every kind
```

### `replaceNode`

function. The edit that puts `text` where a node of {@link readSyntaxTree} is, for `applyEdits`. Read the tree again after applying: its offsets are those of the text it was read from.

```ts
function replaceNode({ node: { start, end }, text }: NodeText): {
  start: number;
  end: number;
  text: string;
};
```

Example:

```ts
const name = tree?.children.find(node => node.type === "name");
if (name) await applyEdits({ path, edits: [replaceNode({ node: name, text: "renamed" })] });
```

### `replaceSelection`

function. Replaces the selection of the active editor (or inserts at the caret) as one undoable command.

```ts
function replaceSelection(text: string): Promise<void>;
```

Example:

```ts
await replaceSelection("// TODO: ");
```

### `resolveReferences`

function. The files a file refers to (its imports, the classes and assets it names), as the IDE's own code insight resolves them, which takes the project's index. While there is none it waits for one, up to a minute unless `options` says otherwise; a provider does not wait. An empty answer means the file refers to nothing: a file the IDE needs over five seconds for rejects, which happens to a large one while the user types, as each edit starts it again.

```ts
function resolveReferences(path: string, options?: CapabilityWaitOptions): Promise<string[]>;
```

Example:

```ts
const imported = await resolveReferences("C:/app/src/main.ts");
const rightNow = await resolveReferences("C:/app/src/main.ts", { timeoutMs: 0 });
```

### `runForPluginLifetime`

function. Runs `task` outside the part that calls it, so what it holds lasts until the plugin stops. For what is made once and shared, like a service started on first use: without it, the first caller owns it, and under `dev` an edit of that caller (an edited `background.ts`) silently stops its watchers and listeners while the service lives on.

```ts
function runForPluginLifetime<Result>(task: (run: { signal: AbortSignal }) => Result): Result;
```

Example:

```ts
let running: Promise<Service> | undefined;
const ready = () => (running ??= runForPluginLifetime(({ signal }) => startService(signal)));
```

### `ScrollTarget`

type. What `scrollTo` takes.

```ts
type ScrollTarget = {
  path: string;
  line: number;
  column?: number;
  block?: "start" | "center" | "nearest";
};
```

### `scrollTo`

function. Brings a line of a file (and a column of it, both from zero) into view, opening the file when no editor shows it.

```ts
function scrollTo(target: ScrollTarget): Promise<void>;
```

Example:

```ts
await scrollTo({ path: "C:/project/src/main.ts", line: 41 });
```

### `selectionReference`

function. A reference to the active editor's selection, to hand to an agent in a terminal: `@src/app.ts#L4-9` by default, or whatever `format` writes; `undefined` with no editor open.

```ts
function selectionReference({ format }?: { format?: SelectionReferenceFormat }): Promise<string | undefined>;
```

Example:

```ts
const reference = await selectionReference();
if (reference) await claude.sendText(`${reference} `, { shouldExecute: false });
await selectionReference({ format: ({ relativePath, startLine }) => `${relativePath}:${startLine}` });
```

### `SelectionReferenceFormat`

type. Writes a reference to a selection: `selectionReference` takes one to change how it is spelled.

```ts
type SelectionReferenceFormat = (selection: EditorSelection) => string;
```

### `sendKeys`

function. Types keystrokes into whatever has the keyboard focus. This injects input at the level of the operating system (`java.awt.Robot`): it reaches another application when the IDE is not in front, so use it for what no action can do, and prefer `commands.execute`.

```ts
function sendKeys(...keys: readonly string[]): Promise<void>;
```

Example:

```ts
await sendKeys("control shift P");
await sendKeys("H", "I", "ENTER");
```

### `setStatusBarMessage`

function. Shows `text` in the status bar's message slot (the left side), the way the IDE reports "Build completed"; an empty text clears it.

```ts
function setStatusBarMessage(text: string): Promise<void>;
```

Example:

```ts
await setStatusBarMessage("Synced 12 todos");
```

### `showCoverage`

function. Paints covered, partly covered and uncovered lines in the gutter, in place of what was painted before.

```ts
function showCoverage(report: readonly CoveredFile[]): Promise<{
  covered: number;
  total: number;
  percent: number;
  files: {
    covered: number;
    total: number;
    percent: number;
    path: string;
  }[];
  failed: string[];
}>;
```

Example:

```ts
const report = parseLcov(await readFile("coverage/lcov.info", "utf8"));
const { percent, files } = await showCoverage(report);
await hideCoverage();
```

### `showDiff`

function. Opens the IDE's diff viewer on two texts or files.

```ts
function showDiff(request: DiffRequest): Promise<void>;
```

Example:

```ts
await showDiff({ original: before, modified: { path: "/project/a.json" }, fileName: "a.json" });
```

### `showHint`

function. Shows a short hint over the active editor's caret, which goes away when the user moves on; nothing happens when no editor is open.

```ts
function showHint(text: string): Promise<void>;
```

Example:

```ts
await showHint("No todos in this file");
```

### `showMerge`

function. Opens the IDE's three-way merge viewer and waits for the user. Resolves to the merged text, or null when the user cancelled.

```ts
function showMerge(request: MergeRequest): Promise<string | null>;
```

Example:

```ts
const merged = await showMerge({ base, ours, theirs, fileName: "a.json" });
if (merged !== null) save(merged);
```

### `SKIPPED_FOLDERS`

const. The folders a walk of a project never enters: dependencies, build output, version control and tool state. One table for every walk of the framework (picture completion, "convert all files" commands, framework detection).

```ts
const SKIPPED_FOLDERS: ReadonlySet<string>;
```

Example:

```ts
import { SKIPPED_FOLDERS } from "intellij-svelte/ide";
SKIPPED_FOLDERS.has("node_modules"); // true
```

### `StatusBarWidget`

interface. A status bar widget the plugin defined: its options, and `update` to change how it looks, live.

```ts
interface StatusBarWidget extends StatusBarItemOptions {
  update: (state: StatusBarWidgetUpdate) => void; // Changes the text, tooltip, icon or visibility the user sees; the status bar redraws at once.
}
```

### `StatusBarWidgetUpdate`

type. What `update` may change of a widget; a part left out keeps what it had, `null` clears it.

```ts
type StatusBarWidgetUpdate = Omit<WidgetState, "widgetId">;
```

### `SyntaxNode`

type. A node or token of a file's syntax tree; `start..end` are offsets of the file's text.

```ts
type SyntaxNode = TextRange & {
  readonly type: string;
  readonly name?: string;
  readonly error: string | null;
  readonly children: readonly SyntaxNode[];
};
```

### `SyntaxVisitor`

type. Called with each node of its type.

```ts
type SyntaxVisitor = (node: SyntaxNode, context: WalkContext) => WalkAction | void;
```

### `SyntaxVisitors`

type. The visitors by node type; `"*"` hears every node, before the one of its type.

```ts
type SyntaxVisitors = Readonly<Record<string, SyntaxVisitor>>;
```

### `TextEdit`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ThemeColorKey`

enum. The colours `readThemeColors` answers with: always these, each from the editor's colour scheme or the UI theme. One of `ThemeColorKey`'s values.

```ts
const ThemeColorKey = {
  BACKGROUND: "background",
  FOREGROUND: "foreground",
  SELECTION: "selection",
  CARET: "caret",
  ACCENT: "accent",
  BORDER: "border",
  ERROR: "error",
  WARNING: "warning",
  INFO: "info",
  LINK: "link",
  LINE_NUMBER: "lineNumber",
  GUTTER_BACKGROUND: "gutterBackground"
} as const;
```

### `ThemeColors`

type. The answer about the theme: a colour for every `ThemeColorKey`.

```ts
type ThemeColors = {
  info: string;
  warning: string;
  error: string;
  link: string;
  selection: string;
  caret: string;
  background: string;
  foreground: string;
  accent: string;
  border: string;
  lineNumber: string;
  gutterBackground: string;
};
```

### `WalkAction`

enum. What a visitor returns to change the walk: leave a node's parts out, or end it. A value of {@link WalkAction}.

```ts
const WalkAction = {
  SKIP: "skip",
  STOP: "stop"
} as const;
```

### `WalkContext`

interface. Where a visited node is.

```ts
interface WalkContext {
  parent: SyntaxNode | undefined; // Its parent; undefined for the node the walk started at.
  ancestors: readonly SyntaxNode[]; // The nodes around it, the outermost first.
}
```

### `walkSyntaxTree`

function. Visits a node and everything inside it in the order of the text, as an ESTree walker does.

```ts
function walkSyntaxTree({ node, visitors }: { node: SyntaxNode; visitors: SyntaxVisitors }): void;
```

Example:

```ts
const names: string[] = [];
walkSyntaxTree({ node: tree, visitors: { function: node => void names.push(node.name ?? "") } });
```

### `whenProjectTrusted`

function. Resolves once the open project is trusted, at once when it already is. Await it before running the project's code. To start nothing at all until then, say `activeWhen: { isTrusted: true }` in the config.

```ts
function whenProjectTrusted(): Promise<void>;
```

Example:

```ts
await whenProjectTrusted();
spawn("bun", ["run", "build"], { cwd: projectPath });
```

### `withProgress`

function. Shows a progress while `task` runs and returns what it returns; an error it throws propagates, and the progress ends either way. Cancel aborts `progress.signal`, as a `fetch` is cancelled in the browser.

```ts
function withProgress<Result>(
  { title, location, isCancellable, signal, notify }: ProgressOptions,
  task: (progress: Progress) => Result | Promise<Result>
): Promise<Result>;
```

Example:

```ts
await withProgress({ title: "Indexing", isCancellable: true }, async progress => {
  for (const [i, file] of files.entries()) {
    progress.signal.throwIfAborted();
    progress.report({ value: i / files.length, message: file });
  }
});
```

## Reference `intellij-svelte/enums`

### `ActionGroup`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ActionPlace`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `BannerStatus`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `BookmarkMnemonic`

enum. The mnemonic of an IntelliJ bookmark: the digit or letter that jumps to it. One of `BookmarkMnemonic`'s values.

```ts
const BookmarkMnemonic = {
  DIGIT_0: "0",
  DIGIT_1: "1",
  DIGIT_2: "2",
  DIGIT_3: "3",
  DIGIT_4: "4",
  DIGIT_5: "5",
  DIGIT_6: "6",
  DIGIT_7: "7",
  DIGIT_8: "8",
  DIGIT_9: "9",
  LETTER_A: "A",
  LETTER_B: "B",
  LETTER_C: "C",
  LETTER_D: "D",
  LETTER_E: "E",
  LETTER_F: "F",
  LETTER_G: "G",
  LETTER_H: "H",
  LETTER_I: "I",
  LETTER_J: "J",
  LETTER_K: "K",
  LETTER_L: "L",
  LETTER_M: "M",
  LETTER_N: "N",
  LETTER_O: "O",
  LETTER_P: "P",
  LETTER_Q: "Q",
  LETTER_R: "R",
  LETTER_S: "S",
  LETTER_T: "T",
  LETTER_U: "U",
  LETTER_V: "V",
  LETTER_W: "W",
  LETTER_X: "X",
  LETTER_Y: "Y",
  LETTER_Z: "Z"
} as const;
```

### `Capability`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `ClipboardMimeType`

enum. The formats a `ClipboardItem` can have. One of `ClipboardMimeType`'s values.

```ts
const ClipboardMimeType = {
  TEXT: "text/plain",
  HTML: "text/html",
  PNG: "image/png"
} as const;
```

### `ConnectivityEventType`

enum. The events of the global scope that say whether the machine has a network. One of `ConnectivityEventType`'s values.

```ts
const ConnectivityEventType = {
  ONLINE: "online",
  OFFLINE: "offline"
} as const;
```

### `ContextType`

enum. Where a context menu item shows, as `chrome.contextMenus.ContextType` names it, with the IDE's own places. One of `ContextType`'s values.

```ts
const ContextType = {
  ALL: "all",
  EDITOR: "editor",
  SELECTION: "selection",
  FILE: "file",
  TAB: "tab"
} as const;
```

### `CpuArchitecture`

enum. The processor families of the `architecture` hint. One of `CpuArchitecture`'s values.

```ts
const CpuArchitecture = {
  ARM: "arm",
  X86: "x86"
} as const;
```

### `CredentialType`

enum. What a `Credential` is: the IDE's password store holds passwords only. One of `CredentialType`'s values.

```ts
const CredentialType = {
  PASSWORD: "password"
} as const;
```

### `DeviceErrorName`

enum. The `DOMException` names the device APIs reject with, as a browser spells them. One of `DeviceErrorName`'s values.

```ts
const DeviceErrorName = {
  NOT_FOUND: "NotFoundError",
  NOT_ALLOWED: "NotAllowedError",
  INVALID_STATE: "InvalidStateError",
  NETWORK: "NetworkError",
  NOT_SUPPORTED: "NotSupportedError",
  SECURITY: "SecurityError"
} as const;
```

### `DiagnosticSeverity`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `DiagnosticTag`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `DisplayCaptureSurfaceType`

enum. A shared video track's `displaySurface`: a whole screen, or one of the IDE's own windows. One of `DisplayCaptureSurfaceType`'s values.

```ts
const DisplayCaptureSurfaceType = {
  MONITOR: "monitor",
  WINDOW: "window"
} as const;
```

### `DocumentVisibilityState`

enum. `document.visibilityState`: `hidden` while the project's window is minimized. One of `DocumentVisibilityState`'s values.

```ts
const DocumentVisibilityState = {
  VISIBLE: "visible",
  HIDDEN: "hidden"
} as const;
```

### `DownloadHttpMethod`

enum. The methods a download may use, as `chrome.downloads.HttpMethod`. One of `DownloadHttpMethod`'s values.

```ts
const DownloadHttpMethod = {
  GET: "GET",
  POST: "POST"
} as const;
```

### `DownloadState`

enum. Where a download stands, as `chrome.downloads.State`. One of `DownloadState`'s values.

```ts
const DownloadState = {
  IN_PROGRESS: "in_progress",
  INTERRUPTED: "interrupted",
  COMPLETE: "complete"
} as const;
```

### `DropPosition`

Same export as in [Reference `intellij-svelte/components`](#reference-intellij-sveltecomponents)

### `EditorPlacement`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ExtensionInstallType`

enum. How a plugin got into the IDE: `OTHER` is one the IDE ships with (bundled). One of `ExtensionInstallType`'s values.

```ts
const ExtensionInstallType = {
  DEVELOPMENT: "development",
  NORMAL: "normal",
  OTHER: "other"
} as const;
```

### `ExtensionOs`

enum. The operating systems an extension or a listener can be limited to: the `os` attribute, as `ExtensionDescriptor.Os` of the IntelliJ Platform names them. One of `ExtensionOs`'s values.

```ts
const ExtensionOs = {
  FREEBSD: "freebsd",
  LINUX: "linux",
  MAC: "mac",
  UNIX: "unix",
  WINDOWS: "windows"
} as const;
```

### `ExtensionPointArea`

enum. Where the extensions of a plugin's own extension point live: the `area` attribute of `<extensionPoint>`. One of `ExtensionPointArea`'s values.

```ts
const ExtensionPointArea = {
  APPLICATION: "IDEA_APPLICATION",
  PROJECT: "IDEA_PROJECT"
} as const;
```

### `FilenameConflictAction`

enum. What to do when the file exists, as `chrome.downloads.FilenameConflictAction`. One of `FilenameConflictAction`'s values.

```ts
const FilenameConflictAction = {
  UNIQUIFY: "uniquify",
  OVERWRITE: "overwrite",
  PROMPT: "prompt"
} as const;
```

### `FileSystemChangeType`

enum. `FileSystemChangeRecord.type`. A move is a `disappeared` and an `appeared`: Node cannot pair them. One of `FileSystemChangeType`'s values.

```ts
const FileSystemChangeType = {
  APPEARED: "appeared",
  DISAPPEARED: "disappeared",
  MODIFIED: "modified",
  ERRORED: "errored"
} as const;
```

### `FileSystemHandleKind`

enum. `FileSystemHandle.kind`. One of `FileSystemHandleKind`'s values.

```ts
const FileSystemHandleKind = {
  FILE: "file",
  DIRECTORY: "directory"
} as const;
```

### `FixScope`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `FlowControlType`

enum. `SerialOptions.flowControl`, as the web spells it. One of `FlowControlType`'s values.

```ts
const FlowControlType = {
  NONE: "none",
  HARDWARE: "hardware"
} as const;
```

### `FontStyle`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GamepadMappingType`

enum. `Gamepad.mapping`. One of `GamepadMappingType`'s values.

```ts
const GamepadMappingType = {
  STANDARD: "standard"
} as const;
```

### `GoTo`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GroupAnchor`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `GutterAlignment`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `HighlighterLayer`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `IDBCursorDirection`

enum. The order a cursor walks in. One of `IDBCursorDirection`'s values.

```ts
const IDBCursorDirection = {
  NEXT: "next",
  NEXT_UNIQUE: "nextunique",
  PREV: "prev",
  PREV_UNIQUE: "prevunique"
} as const;
```

### `IDBTransactionMode`

enum. What a transaction may do. One of `IDBTransactionMode`'s values.

```ts
const IDBTransactionMode = {
  READONLY: "readonly",
  READWRITE: "readwrite",
  VERSIONCHANGE: "versionchange"
} as const;
```

### `InlayPlacement`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `InterruptReason`

enum. Why a download was interrupted: the `chrome.downloads.InterruptReason`s the IDE can tell apart. One of `InterruptReason`'s values.

```ts
const InterruptReason = {
  FILE_FAILED: "FILE_FAILED",
  FILE_ACCESS_DENIED: "FILE_ACCESS_DENIED",
  NETWORK_FAILED: "NETWORK_FAILED",
  NETWORK_TIMEOUT: "NETWORK_TIMEOUT",
  SERVER_FAILED: "SERVER_FAILED",
  SERVER_BAD_CONTENT: "SERVER_BAD_CONTENT",
  SERVER_NO_RANGE: "SERVER_NO_RANGE",
  SERVER_UNAUTHORIZED: "SERVER_UNAUTHORIZED",
  SERVER_FORBIDDEN: "SERVER_FORBIDDEN",
  USER_CANCELED: "USER_CANCELED"
} as const;
```

### `ItemType`

enum. What a menu or toolbar item is, as `chrome.contextMenus.ItemType` names it. One of `ItemType`'s values.

```ts
const ItemType = {
  NORMAL: "normal",
  CHECKBOX: "checkbox",
  RADIO: "radio",
  SEPARATOR: "separator"
} as const;
```

### `Keymap`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `LevelOfControl`

enum. Who may change a setting: a plugin never changes the IDE's proxy. One of `LevelOfControl`'s values.

```ts
const LevelOfControl = {
  NOT_CONTROLLABLE: "not_controllable"
} as const;
```

### `LicenseState`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `LineStatus`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `MediaDeviceKind`

enum. `MediaDeviceInfo.kind`. `videoinput` is listed only once `enableCameras()` of `intellij-svelte/web-apis/devices` ran. One of `MediaDeviceKind`'s values.

```ts
const MediaDeviceKind = {
  AUDIO_INPUT: "audioinput",
  AUDIO_OUTPUT: "audiooutput",
  VIDEO_INPUT: "videoinput"
} as const;
```

### `MediaStreamTrackKind`

enum. `MediaStreamTrack.kind`. One of `MediaStreamTrackKind`'s values.

```ts
const MediaStreamTrackKind = {
  AUDIO: "audio",
  VIDEO: "video"
} as const;
```

### `MediaStreamTrackState`

enum. `MediaStreamTrack.readyState`. One of `MediaStreamTrackState`'s values.

```ts
const MediaStreamTrackState = {
  LIVE: "live",
  ENDED: "ended"
} as const;
```

### `MessageIcon`

enum. The icon of a message dialog. One of `MessageIcon`'s values.

```ts
const MessageIcon = {
  INFORMATION: "information",
  WARNING: "warning",
  ERROR: "error",
  QUESTION: "question"
} as const;
```

### `MIDIPortConnectionState`

enum. `MIDIPort.connection`. One of `MIDIPortConnectionState`'s values.

```ts
const MIDIPortConnectionState = {
  OPEN: "open",
  CLOSED: "closed"
} as const;
```

### `MIDIPortDeviceState`

enum. `MIDIPort.state`. One of `MIDIPortDeviceState`'s values.

```ts
const MIDIPortDeviceState = {
  CONNECTED: "connected",
  DISCONNECTED: "disconnected"
} as const;
```

### `MIDIPortType`

enum. `MIDIPort.type`. One of `MIDIPortType`'s values.

```ts
const MIDIPortType = {
  INPUT: "input",
  OUTPUT: "output"
} as const;
```

### `NotificationGroupDisplayType`

enum. Enum `com.intellij.notification.impl.NotificationGroupEP$DisplayType` What `displayType` of `com.intellij.notificationGroup` takes One of `NotificationGroupDisplayType`'s values.

```ts
const NotificationGroupDisplayType = {
  NONE: "NONE",
  BALLOON: "BALLOON",
  STICKY_BALLOON: "STICKY_BALLOON",
  TOOL_WINDOW: "TOOL_WINDOW"
} as const;
```

### `NotificationType`

enum. The type of a notification, as `NotificationType` of the IntelliJ Platform. One of `NotificationType`'s values.

```ts
const NotificationType = {
  INFORMATION: "information",
  WARNING: "warning",
  ERROR: "error"
} as const;
```

### `OnInstalledReason`

enum. Why `runtime.onInstalled` fires. One of `OnInstalledReason`'s values.

```ts
const OnInstalledReason = {
  INSTALL: "install",
  UPDATE: "update"
} as const;
```

### `PanelLocation`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ParityType`

enum. `SerialOptions.parity`, as the web spells it. One of `ParityType`'s values.

```ts
const ParityType = {
  NONE: "none",
  EVEN: "even",
  ODD: "odd"
} as const;
```

### `PluginChange`

enum. What happened to another plugin, as `management`'s events tell it. One of `PluginChange`'s values.

```ts
const PluginChange = {
  INSTALLED: "installed",
  UNINSTALLED: "uninstalled",
  ENABLED: "enabled",
  DISABLED: "disabled"
} as const;
```

### `PointType`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `PolySymbolReferenceProblemKind`

enum. Enum `com.intellij.polySymbols.references.PolySymbolReferenceProblem$ProblemKind` What `problemKind` of `com.intellij.polySymbols.inspectionToolMapping` takes One of `PolySymbolReferenceProblemKind`'s values.

```ts
const PolySymbolReferenceProblemKind = {
  DEPRECATED_SYMBOL: "DeprecatedSymbol",
  OBSOLETE_SYMBOL: "ObsoleteSymbol",
  UNKNOWN_SYMBOL: "UnknownSymbol",
  MISSING_REQUIRED_PART: "MissingRequiredPart",
  DUPLICATED_PART: "DuplicatedPart"
} as const;
```

### `ProgressLocation`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `ProviderKind`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `ProxyMode`

enum. The proxy the IDE is set to use; `AUTO_DETECT` follows the system's settings. One of `ProxyMode`'s values.

```ts
const ProxyMode = {
  DIRECT: "direct",
  AUTO_DETECT: "auto_detect",
  PAC_SCRIPT: "pac_script",
  FIXED_SERVERS: "fixed_servers"
} as const;
```

### `ProxyScheme`

enum. The protocol of a proxy server. One of `ProxyScheme`'s values.

```ts
const ProxyScheme = {
  HTTP: "http",
  SOCKS5: "socks5"
} as const;
```

### `RecorderMimeType`

enum. What `MediaRecorder` can write: Node has no compressed audio encoder, and video is Motion JPEG. One of `RecorderMimeType`'s values.

```ts
const RecorderMimeType = {
  WAV: "audio/wav",
  PCM: "audio/pcm",
  AVI: "video/x-msvideo"
} as const;
```

### `RecordingState`

enum. `MediaRecorder.state`. One of `RecordingState`'s values.

```ts
const RecordingState = {
  INACTIVE: "inactive",
  RECORDING: "recording",
  PAUSED: "paused"
} as const;
```

### `ReferenceRole`

enum. What following a link means, one IDE navigation each: `declaration` is Ctrl+click and Go to Declaration (and the only role Find Usages and rename count), `implementation` Go to Implementation, `typeDeclaration` Go to Type Declaration and `super` Go to Super Method, as LSP's definition, implementation and typeDefinition. One of `ReferenceRole`'s values.

```ts
const ReferenceRole = {
  DECLARATION: "declaration",
  IMPLEMENTATION: "implementation",
  TYPE_DECLARATION: "typeDeclaration",
  SUPER: "super"
} as const;
```

### `ReleaseChannel`

enum. The Marketplace release channel an update goes to; `STABLE` is the one every IDE reads. One of the values of `ReleaseChannel`.

```ts
const ReleaseChannel = {
  STABLE: "stable",
  EAP: "eap",
  BETA: "beta",
  ALPHA: "alpha",
  NIGHTLY: "nightly"
} as const;
```

### `SearchView`

enum. Which of the IDE's searches `search.query` opens. One of `SearchView`'s values.

```ts
const SearchView = {
  SEARCH_EVERYWHERE: "searchEverywhere",
  FIND_IN_FILES: "findInFiles"
} as const;
```

### `SettingsParent`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `SpeechSynthesisErrorCode`

enum. `SpeechSynthesisErrorEvent.error`. One of `SpeechSynthesisErrorCode`'s values.

```ts
const SpeechSynthesisErrorCode = {
  CANCELED: "canceled",
  INTERRUPTED: "interrupted",
  SYNTHESIS_FAILED: "synthesis-failed",
  SYNTHESIS_UNAVAILABLE: "synthesis-unavailable"
} as const;
```

### `StatusBarAlignment`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `StatusBarAnchor`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `StatusBarPosition`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `StatusBarPriority`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `StorageAreaName`

enum. The areas of `storage`, as `storage.onChanged` names them; `PROJECT` is the IDE's own, beside Chrome's three. One of `StorageAreaName`'s values.

```ts
const StorageAreaName = {
  LOCAL: "local",
  SESSION: "session",
  PROJECT: "project",
  SYNC: "sync"
} as const;
```

### `StorageScope`

enum. Where a storage area is kept: nowhere (the session), the IDE (every project), the open project, or the IDE's settings that Settings Sync carries to the user's other machines. One of `StorageScope`'s values.

```ts
const StorageScope = {
  SESSION: "session",
  APPLICATION: "application",
  PROJECT: "project",
  SYNC: "sync"
} as const;
```

### `TargetUIType`

enum. Enum `com.intellij.ide.ui.TargetUIType` What `targetUi` of `com.intellij.themeProvider` takes One of `TargetUIType`'s values.

```ts
const TargetUIType = {
  NEW: "NEW",
  CLASSIC: "CLASSIC",
  NEXT: "NEXT",
  UNSPECIFIED: "UNSPECIFIED",
  ISLANDS: "ISLANDS"
} as const;
```

### `ThemeColorKey`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `ThemeParent`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ThreadDirective`

enum. The thread a call runs on; one of the IntelliJ Platform's own threading models. One of `ThreadDirective`'s values.

```ts
const ThreadDirective = {
  EDT: "edt",
  READ_ACTION: "readAction",
  WRITE_COMMAND: "writeCommand",
  BACKGROUND: "background"
} as const;
```

### `TokenColor`

enum. The color of a token in the editor: the key of the same name in the IDE's default language colors, so a theme colors a custom language as it colors the others. A comment color also marks a skipped token as a comment. One color of {@link TokenColor}.

```ts
const TokenColor = {
  BLOCK_COMMENT: "BLOCK_COMMENT",
  BRACES: "BRACES",
  BRACKETS: "BRACKETS",
  CLASS_NAME: "CLASS_NAME",
  COMMA: "COMMA",
  CONSTANT: "CONSTANT",
  DOC_COMMENT: "DOC_COMMENT",
  DOT: "DOT",
  FUNCTION_CALL: "FUNCTION_CALL",
  FUNCTION_DECLARATION: "FUNCTION_DECLARATION",
  IDENTIFIER: "IDENTIFIER",
  KEYWORD: "KEYWORD",
  LABEL: "LABEL",
  LINE_COMMENT: "LINE_COMMENT",
  LOCAL_VARIABLE: "LOCAL_VARIABLE",
  MARKUP_ATTRIBUTE: "MARKUP_ATTRIBUTE",
  MARKUP_TAG: "MARKUP_TAG",
  METADATA: "METADATA",
  NUMBER: "NUMBER",
  OPERATION_SIGN: "OPERATION_SIGN",
  PARAMETER: "PARAMETER",
  PARENTHESES: "PARENTHESES",
  PREDEFINED_SYMBOL: "PREDEFINED_SYMBOL",
  SEMICOLON: "SEMICOLON",
  STRING: "STRING",
  VALID_STRING_ESCAPE: "VALID_STRING_ESCAPE"
} as const;
```

Example:

```ts
const number = token(/\d+/, { color: TokenColor.NUMBER });
```

### `ToolWindowAnchor`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ToolWindowExtractorMode`

enum. Enum `com.intellij.ui.viewModel.extraction.ToolWindowExtractorMode` What `mode` of `com.intellij.toolWindowExtractorMode` takes One of `ToolWindowExtractorMode`'s values.

```ts
const ToolWindowExtractorMode = {
  DISABLE: "DISABLE",
  FALLBACK: "FALLBACK",
  MIRROR: "MIRROR",
  PER_CLIENT: "PER_CLIENT",
  PROJECTOR_INSTANCING: "PROJECTOR_INSTANCING",
  PROJECTOR_STEALING: "PROJECTOR_STEALING",
  UNSUPPORTED: "UNSUPPORTED"
} as const;
```

### `USBDirection`

enum. The direction `clearHalt` takes. One of `USBDirection`'s values.

```ts
const USBDirection = {
  IN: "in",
  OUT: "out"
} as const;
```

### `USBRecipient`

enum. `USBControlTransferParameters.recipient`. One of `USBRecipient`'s values.

```ts
const USBRecipient = {
  DEVICE: "device",
  INTERFACE: "interface",
  ENDPOINT: "endpoint",
  OTHER: "other"
} as const;
```

### `USBRequestType`

enum. `USBControlTransferParameters.requestType`. One of `USBRequestType`'s values.

```ts
const USBRequestType = {
  STANDARD: "standard",
  CLASS: "class",
  VENDOR: "vendor"
} as const;
```

### `USBTransferStatus`

enum. The `status` of a transfer's result; a stall rejects instead. One of `USBTransferStatus`'s values.

```ts
const USBTransferStatus = {
  OK: "ok"
} as const;
```

### `UserAgentPlatform`

enum. The systems `navigator.userAgentData.platform` names, as browsers spell them. One of `UserAgentPlatform`'s values.

```ts
const UserAgentPlatform = {
  MACOS: "macOS",
  WINDOWS: "Windows",
  LINUX: "Linux"
} as const;
```

### `UserIdleState`

enum. An `IdleDetector`'s `userState`: whether the user is typing or clicking in the IDE. One of `UserIdleState`'s values.

```ts
const UserIdleState = {
  ACTIVE: "active",
  IDLE: "idle"
} as const;
```

### `VcsRefKind`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `VcsStatus`

enum. What happened to a file since the last commit. One of `VcsStatus`'s values.

```ts
const VcsStatus = {
  ADDED: "added",
  MODIFIED: "modified",
  DELETED: "deleted",
  MOVED: "moved"
} as const;
```

### `WakeLockType`

enum. What `navigator.wakeLock.request` keeps awake. One of `WakeLockType`'s values.

```ts
const WakeLockType = {
  SCREEN: "screen"
} as const;
```

### `WellKnownDirectory`

enum. A picker's `startIn` by name, a folder of the user's home. One of `WellKnownDirectory`'s values.

```ts
const WellKnownDirectory = {
  DESKTOP: "desktop",
  DOCUMENTS: "documents",
  DOWNLOADS: "downloads",
  MUSIC: "music",
  PICTURES: "pictures",
  VIDEOS: "videos"
} as const;
```

### `WindowState`

enum. How a window is shown, as `chrome.windows.WindowState`; the IDE does not tell its full screen apart. One of `WindowState`'s values.

```ts
const WindowState = {
  NORMAL: "normal",
  MINIMIZED: "minimized",
  MAXIMIZED: "maximized"
} as const;
```

### `WindowType`

enum. The kind of a window, as `chrome.windows.WindowType`: every project window is a normal one. One of `WindowType`'s values.

```ts
const WindowType = {
  NORMAL: "normal"
} as const;
```

### `WriteCommandType`

enum. The `type` of the object a `FileSystemWritableFileStream` takes as a command. One of `WriteCommandType`'s values.

```ts
const WriteCommandType = {
  WRITE: "write",
  SEEK: "seek",
  TRUNCATE: "truncate"
} as const;
```

## Reference `intellij-svelte/terminal`

### `createTerminal`

function. Opens a tab in the IDE's Terminal tool window running the user's shell, and types `command` into it as it starts: aliases, `.cmd` launchers and the user's profile work as in a tab they opened. The tab stays open across edits of the plugin and when it stops: find it again with `terminals.find(name)`, or use `terminals.getOrCreate`.

```ts
function createTerminal(options: CreateTerminalOptions): Promise<{
  id: string;
  name: string;
  sendText(text: string, { shouldExecute, isBracketedPaste }?: SendTextOptions | undefined): Promise<void>;
  show({
    isFocused
  }?:
    | {
        readonly isFocused?: boolean;
      }
    | undefined): Promise<void>;
  dispose(): Promise<void>;
  onExit: ChromeEvent<[exit: TerminalExit]>;
  onClose: ChromeEvent<[]>;
}>;
```

Example:

```ts
const claude = await createTerminal({ name: "Claude", command: "claude" });
await claude.sendText("@src/app.ts#L4-9 ", { shouldExecute: false });
```

### `CreateTerminalOptions`

type. The options of `createTerminal`: `name`, and optionally the `command` (with `args`) the shell runs as it starts, `cwd`, `env`, `icon` and `isFocused`.

```ts
type CreateTerminalOptions = {
  name: string; // The tab's title, and what `terminals.find` looks it up by.
  cwd?: string; // The folder the shell starts in: the project's when left out.
  env?: Record<string, string>; // Variables added to the shell's environment.
  icon?: string | { dataUri: string; } | { svg: string; } | { png: string; } | { glyph: { fontFamily: string; codePoint: number; fontFile?: string | undefined; fontWeight?: number | "bold" | "normal" | undefined; fontStyle?: "normal" | ... 2 more ... | undefined; color?: string | undefined; size?: number | undefined; }; } | ...; // The tab's icon: an icon of the IDE (`"AllIcons.Debugger.Console"`), an `.svg`/`.png` file of `public/`, or a picture (`{ glyph }`, `{ text }`, `{ svg }`, `{ png }`, `{ dataUri }`).
  isFocused?: boolean; // `false` opens the tab and leaves the keyboard where it is. (default: true)
  command?: string;
  args?: string[];
};
```

### `SendTextOptions`

interface. How `sendText` types its text.

```ts
interface SendTextOptions {
  shouldExecute?: boolean; // Presses Enter after the text, so the shell runs it (`true` when left out).
  isBracketedPaste?: boolean; // Sends the text as one bracketed paste, so a prompt such as `claude` takes several lines as one input instead of running each (`false` when left out).
}
```

### `Terminal`

interface. A tab of the IDE's Terminal tool window: one the plugin opened, or one the user did.

```ts
interface Terminal {
  id: string; // The id the IDE gives the tab while it lives; a new run of the plugin finds the tab under the same id.
  name: string; // The tab's title when it was found.
  sendText: (text: string, options?: SendTextOptions) => Promise<void>; // Types text into the terminal, as the user would.
  show: (options?: { readonly isFocused?: boolean }) => Promise<void>; // Brings the tab forward; `isFocused: false` leaves the keyboard where it is.
  dispose: () => Promise<void>; // Closes the tab, which ends its process.
  onExit: ChromeEvent<[exit: TerminalExit]>; // The terminal's process ended (the tab may stay open, showing its output).
  onClose: ChromeEvent<[]>; // The tab was closed, by the user or by `dispose`.
}
```

### `TerminalExit`

interface. How a terminal's process ended: its exit code, or `null` when the IDE cannot tell it.

```ts
interface TerminalExit {
  exitCode: number | null;
}
```

### `terminals`

const. The tabs of the IDE's Terminal tool window, the user's own included: what `vscode.window.terminals` lists.

```ts
const terminals: {
    getAll: typeof getAll;
    find: typeof find;
    getOrCreate(options: CreateTerminalOptions): Promise<{
        id: string;
        name: string;
        sendText(text: string, { shouldExecute, isBracketedPaste }?: import("./terminal.ts").SendTextOptions | undefined): Promise<void>;
        show({ isFocused }?: {
            readonly isFocused?: boolean;
        } | undefined): Promise<void>;
        dispose(): Promise<void>;
        onExit: import("../web-apis/events.ts").ChromeEvent<[
            exit: import("./terminal.ts").TerminalExit
        ]>;
        onClose: import("../web-apis/events.ts").ChromeEvent<[
        ]>;
    }>;
};
```

## Reference `intellij-svelte/settings`

### `defineSettings`

function. The plugin's settings as one typed object, kept in the IDE's storage and checked by a zod schema: what is missing or no longer fits falls back to the schema's defaults. Define it once in a module and import it wherever the settings are read: a settings page, an action, a provider. It is also a Svelte store, so a component reads `$settings.name` and binds to it.

```ts
function defineSettings<Schema extends z.ZodObject>({
  schema,
  scope,
  key
}: {
  schema: Schema;
  scope?: StorageScope;
  key?: string;
}): {
  get: () => z.infer<Schema>;
  set(changes: Partial<z.input<Schema>>): void;
  subscribe(listener: (settings: z.output<Schema>) => void): () => void;
};
```

Example:

```ts
export const settings = defineSettings({ schema: z.object({ isCompact: z.boolean().default(false) }) });
settings.set({ isCompact: true });
const { isCompact } = settings.get();
```

### `SettingsDefaultsError`

class. What `defineSettings` throws for a schema that cannot fill in a setting nobody has saved yet.

```ts
class SettingsDefaultsError extends Error {
  readonly name: string;
}
```

### `StorageScope`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `useApplyButton`

function. Gives a settings page an Apply button: call it while the component is set up, for a page whose options say `hasApplyButton: true`. Changes wait for Apply instead of saving as they are made. The handler is removed when the component is destroyed, and the button shows as clean again.

```ts
function useApplyButton({ onApply }: { onApply: () => unknown }): {
  setModified(isModified: boolean): void;
};
```

Example:

```ts
const { setModified } = useApplyButton({ onApply: () => settings.set(draft) });
$effect(() => setModified(draft !== settings.get()));
```

## Reference `intellij-svelte/web-apis`

### `action`

const. `chrome.command`: how the plugin's actions look. Where Chrome has one button, the IDE has an action per `<name>.command.ts`, so each call takes the entrypoint's `name`.

```ts
const action: {
    setTitle({ name, title }: {
        name: string;
        title: string;
    }): Promise<void>;
    setIcon(options: {
        name: string;
        path: string;
    } | {
        name: string;
        image: LanguageImage;
    }): Promise<void>;
    enable(name: string): Promise<void>;
    disable(name: string): Promise<void>;
    setVisible({ name, isVisible }: {
        name: string;
        isVisible: boolean;
    }): Promise<void>;
    setSelected({ name, isSelected }: {
        name: string;
        isSelected: boolean;
    }): Promise<void>;
    onClicked: import("../events.ts").ChromeEvent<[
        info: import("./events.ts").ActionClickInfo
    ]>;
};
```

### `ActionClickInfo`

type. Where the user was when one of the plugin's actions ran, and its name.

```ts
type ActionClickInfo = ActionContext & {
  name: string;
};
```

### `addEventListener`

function. `pagehide` runs a listener when the plugin is about to stop (the project closed, or `dev` runs it again): for what the plugin started itself, like a process or a timer. `online` and `offline` follow the machine's network. A start that still awaits when the plugin stops adds its listener too late for that stop: start it with `runForPluginLifetime` of `intellij-svelte/ide`, whose `signal` aborts then.

```ts
function addEventListener(type: GlobalEventType, listener: GlobalListener): void;
```

Example:

```ts
addEventListener("pagehide", () => child.kill());
```

### `Alarm`

type. An alarm, as `chrome.alarms.Alarm`.

```ts
type Alarm = {
  name: string;
  scheduledTime: number;
  periodInMinutes?: number;
};
```

### `AlarmCreateInfo`

type. When an alarm goes off: at `when` or after `delayInMinutes`, then every `periodInMinutes` if given.

```ts
type AlarmCreateInfo = {
  when?: number;
  delayInMinutes?: number;
  periodInMinutes?: number;
};
```

### `alarms`

const. `chrome.alarms`, on timers of the plugin's process, kept with the open project. An alarm does not go off while the project is closed: one that was due then goes off once when the plugin next listens or asks.

```ts
const alarms: {
    readonly create: (...parameters: [
        info: AlarmCreateInfo
    ] | [
        name: string,
        info: AlarmCreateInfo
    ]) => Promise<void>;
    readonly get: (name?: string) => Promise<Readonly<{
        name: string;
        scheduledTime: number;
        periodInMinutes?: number | undefined;
    }> | undefined>;
    readonly getAll: () => Promise<Readonly<{
        name: string;
        scheduledTime: number;
        periodInMinutes?: number | undefined;
    }>[]>;
    readonly clear: (name?: string) => Promise<boolean>;
    readonly clearAll: () => Promise<boolean>;
    readonly onAlarm: import("../../events.js").ChromeEvent<[
        alarm: Readonly<{
            name: string;
            scheduledTime: number;
            periodInMinutes?: number | undefined;
        }>
    ]>;
};
```

Example:

```ts
alarms.onAlarm.addListener(({ name }) => console.error(name));
await alarms.create("refresh", { periodInMinutes: 5 });
await alarms.clear("refresh");
```

### `alert`

function. The web's `alert`, as a modal IDE message; resolves when it is closed.

```ts
function alert(message: string): Promise<void>;
```

Example:

```ts
await alert("Saved");
```

### `AudioData`

class. The web's `AudioData` for a mono 16-bit chunk, with the host's extras `data` (the bytes) and `level`.

```ts
class AudioData {
  readonly format = "s16";
  readonly numberOfChannels = 1;
  readonly numberOfFrames: number;
  readonly sampleRate: number;
  readonly timestamp: number;
  readonly duration: number;
  readonly data: Uint8Array<ArrayBuffer>;
  readonly level: number;
  constructor({ pcm, level, sampleRate, timestamp }: AudioChunk);
  allocationSize(): number;
  copyTo(destination: ArrayBufferView): void;
  close(): void;
}
```

### `BatteryManager`

class. The web's `BatteryManager`.

```ts
class BatteryManager extends EventTarget {
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
  constructor(read?: () => Promise<BatteryReading>);
  refresh(): Promise<void>;
  addEventListener(type: string, listener: BatteryListener): void;
  removeEventListener(type: string, listener: BatteryListener): void;
  get isPolling(): boolean;
}
```

Example:

```ts
const battery = await getBattery();
battery.addEventListener("levelchange", () => console.error(battery.level));
```

### `BlobEvent`

class. The web's `BlobEvent`: what `dataavailable` carries.

```ts
class BlobEvent extends Event {
  readonly data: Blob;
  constructor(data: Blob);
}
```

### `BookmarkCreateArg`

type. What `create` takes: a bookmark with a `url`, a folder without one.

```ts
type BookmarkCreateArg = {
  parentId?: string;
  title?: string;
  url?: string;
  mnemonic?:
    | "0"
    | "1"
    | "2"
    | "3"
    | "4"
    | "5"
    | "6"
    | "7"
    | "8"
    | "9"
    | "A"
    | "B"
    | "C"
    | "D"
    | "E"
    | "F"
    | "G"
    | "H"
    | "I"
    | "J"
    | "K"
    | "L"
    | "M"
    | "N"
    | "O"
    | "P"
    | "Q"
    | "R"
    | "S"
    | "T"
    | "U"
    | "V"
    | "W"
    | "X"
    | "Y"
    | "Z";
};
```

### `BookmarkMnemonic`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `bookmarks`

const. `chrome.bookmarks` over IntelliJ's bookmarks: folders are bookmark groups (one level), URLs are `file:` with `#L12`.

```ts
const bookmarks: {
    getTree: () => Promise<BookmarkTreeNode[]>;
    getSubTree: (id: string) => Promise<BookmarkTreeNode[]>;
    getChildren(id: string): Promise<BookmarkTreeNode[]>;
    get(idOrIdList: string | string[]): Promise<BookmarkTreeNode[]>;
    search: (query: string | BookmarkSearchQuery) => Promise<BookmarkTreeNode[]>;
    create: typeof create;
    update: typeof update;
    move: typeof move;
    remove: (id: string) => Promise<void>;
    removeTree: (id: string) => Promise<void>;
    onCreated: import("../events.ts").ChromeEvent<[
        id: string,
        bookmark: BookmarkTreeNode
    ]>;
    onRemoved: import("../events.ts").ChromeEvent<[
        id: string,
        removeInfo: {
            parentId: string;
            index: number;
            node: BookmarkTreeNode;
        }
    ]>;
    onChanged: import("../events.ts").ChromeEvent<[
        id: string,
        changeInfo: {
            title: string;
            url?: string;
        }
    ]>;
};
```

Example:

```ts
const [folder] = await bookmarks.search({ title: "My project" });
await bookmarks.create({ parentId: folder?.id, url: "file:///C:/project/main.ts#L12", title: "Entry" });
bookmarks.onCreated.addListener((id, node) => console.error(id, node.url));
```

### `BookmarkSearchQuery`

interface. What `search` takes besides a string: `url` and `title` match exactly, `query` by words.

```ts
interface BookmarkSearchQuery {
  query?: string;
  url?: string;
  title?: string;
}
```

### `BookmarkTreeNode`

interface. A node of `chrome.bookmarks`: the root, a folder (an IntelliJ bookmark group) or a bookmark.

```ts
interface BookmarkTreeNode {
  id: string; // Derived from the group's name (and the URL), so it lasts across restarts and changes with either.
  parentId?: string;
  index?: number;
  title: string; // A group's name, or a bookmark's description (empty when it has none).
  url?: string; // A `file:` URL, with `#L12` for a line; folders have none.
  children?: BookmarkTreeNode[];
  isDefault?: boolean; // IntelliJ's: whether new bookmarks go to this group.
  mnemonic?: BookmarkMnemonic; // IntelliJ's: the digit or letter that jumps to the bookmark.
}
```

### `BookmarkUpdateArg`

type. What `update` changes; `mnemonic: null` takes it away, `isDefault` applies to folders.

```ts
type BookmarkUpdateArg = {
  title?: string;
  url?: string;
  mnemonic?:
    | "0"
    | "1"
    | "2"
    | "3"
    | "4"
    | "5"
    | "6"
    | "7"
    | "8"
    | "9"
    | "A"
    | "B"
    | "C"
    | "D"
    | "E"
    | "F"
    | "G"
    | "H"
    | "I"
    | "J"
    | "K"
    | "L"
    | "M"
    | "N"
    | "O"
    | "P"
    | "Q"
    | "R"
    | "S"
    | "T"
    | "U"
    | "V"
    | "W"
    | "X"
    | "Y"
    | "Z";
  isDefault?: true;
};
```

### `Cache`

class. The web's `Cache`.

```ts
class Cache {
  constructor(name: string);
  match(request: Request | URL | string, options?: CacheQueryOptions): Promise<Response | undefined>;
  matchAll(request?: Request | URL | string, options?: CacheQueryOptions): Promise<Response[]>;
  keys(request?: Request | URL | string, options?: CacheQueryOptions): Promise<Request[]>;
  put(request: Request | URL | string, response: Response): Promise<void>;
  add(request: Request | URL | string): Promise<void>;
  addAll(requests: readonly (Request | URL | string)[]): Promise<void>;
  delete(request: Request | URL | string, options?: CacheQueryOptions): Promise<boolean>;
}
```

Example:

```ts
const cache = await caches.open("v1");
await cache.add("https://example.com/data.json");
const response = await cache.match("https://example.com/data.json");
```

### `CacheQueryOptions`

interface. How `match` and its kin compare requests.

```ts
interface CacheQueryOptions {
  ignoreSearch?: boolean;
  ignoreMethod?: boolean;
  ignoreVary?: boolean;
}
```

### `caches`

const. The web's `CacheStorage`, kept in the plugin's data folder.

```ts
const caches: {
    open(name: string): Promise<Cache>;
    has(name: string): Promise<boolean>;
    keys(): Promise<string[]>;
    delete(name: string): Promise<boolean>;
    match(request: Request | URL | string, options?: CacheQueryOptions): Promise<Response | undefined>;
};
```

Example:

```ts
const cache = await caches.open("v1");
const hit = await caches.match("https://example.com/data.json");
```

### `ChromeEvent`

interface. An event in the shape of `chrome.events.Event`: listeners are removed by hand, or when the plugin stops.

```ts
interface ChromeEvent<Args extends unknown[]> {
  addListener: (listener: (...args: Args) => void) => void;
  removeListener: (listener: (...args: Args) => void) => void;
  hasListener: (listener: (...args: Args) => void) => boolean;
  hasListeners: () => boolean;
}
```

### `clearAppBadge`

function. Takes the badge away.

```ts
function clearAppBadge(): Promise<void>;
```

Example:

```ts
await clearAppBadge();
```

### `clipboard`

const. The web's `navigator.clipboard` over the IDE's clipboard: `readText`, `writeText`, and `read` and `write` with `ClipboardItem`s of `text/plain`, `text/html` and `image/png`.

```ts
const clipboard: {
    readonly readText: () => Promise<string>;
    readonly writeText: (text: string) => Promise<void>;
    readonly read: () => Promise<ClipboardItem[]>;
    readonly write: (items: readonly ClipboardItem[]) => Promise<void>;
};
```

Example:

```ts
await clipboard.writeText("copied");
const [item] = await clipboard.read();
const html = item?.types.includes("text/html") ? await (await item.getType("text/html")).text() : "";
```

### `ClipboardItem`

class. The web's `ClipboardItem`: one thing on the clipboard in one or more formats.

```ts
class ClipboardItem {
  readonly types: readonly string[];
  constructor(items: Readonly<Record<string, ClipboardData | PromiseLike<ClipboardData>>>);
  static supports(type: string): boolean;
  getType(type: string): Promise<Blob>;
}
```

Example:

```ts
await clipboard.write([new ClipboardItem({ "text/plain": "a", "text/html": "<b>a</b>" })]);
```

### `ClipboardMimeType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Command`

interface. One of the plugin's actions, as `chrome.commands.Command` describes it.

```ts
interface Command {
  name: string; // The entrypoint's name: `show-done` for `show-done.command.ts`.
  id: string; // The id the action has in the IDE.
  description: string; // The text the IDE shows for it.
  shortcut: string; // The first keyboard shortcut of the active keymap, empty when it has none.
}
```

### `commands`

const. `chrome.commands`: the plugin's actions, and running any action of the IDE.

```ts
const commands: {
    getAll(): Promise<{
        id: string;
        description: string;
        shortcut: string;
        name: string;
    }[]>;
    execute(command: string): Promise<void>;
    openShortcutSettings(): Promise<void>;
    onCommand: import("../events.ts").ChromeEvent<[
        name: string,
        context: {
            path: string | null;
            selectedPaths: string[];
            selectionStart: number | null;
            selectionEnd: number | null;
            place: string | null;
            isSelected: boolean | null;
        }
    ]>;
};
```

### `confirm`

function. The web's `confirm`; resolves `true` when the user pressed OK.

```ts
function confirm(message: string): Promise<boolean>;
```

Example:

```ts
if (await confirm("Delete all?")) clear();
```

### `ConnectivityEventType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Constraint`

type. A constraint as the web writes it: a value, or what is preferred (`ideal`) or required (`exact`).

```ts
type Constraint<Value> =
  | Value
  | {
      readonly exact?: Value;
      readonly ideal?: Value;
    };
```

### `ContextMenuError`

class. What a call to `contextMenus` rejects with when the items would not make a menu.

```ts
class ContextMenuError extends Error {
  readonly name: string;
}
```

### `contextMenus`

const. `chrome.contextMenus`: items in the context menus of the editor, the Project view and editor tabs. They last until removed or the plugin stops.

```ts
const contextMenus: {
    create({ id: given, ...properties }: CreateProperties): Promise<MenuItemId>;
    update(id: MenuItemId, changes: UpdateProperties): Promise<void>;
    remove: typeof remove;
    removeAll(): Promise<void>;
    onShown: import("../events.js").ChromeEvent<[
        info: OnShownData
    ]>;
    onClicked: import("../events.js").ChromeEvent<[
        info: OnClickData
    ]>;
};
```

### `ContextType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `CpuArchitecture`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `CreateDocumentParameters`

interface. What `chrome.offscreen.createDocument` takes.

```ts
interface CreateDocumentParameters {
  url: string; // A page of `public/` (`"offscreen.html"`), an absolute path or a `file:` URL.
  reasons: readonly OffscreenReason[]; // Why the plugin needs the document; at least one.
  justification: string;
  allow?: WebViewPermission | readonly WebViewPermission[]; // What the page may use of the machine, as `<WebView allow>`: nothing when left out.
}
```

### `CreateProperties`

interface. What `chrome.contextMenus.create` takes.

```ts
interface CreateProperties extends UpdateProperties {
  id?: MenuItemId; // The item's id; one is made when left out.
}
```

### `CredentialRequestOptions`

interface. Which credential to read: the one of `id`, or without it the one stored last.

```ts
interface CredentialRequestOptions {
  password: true;
  id?: string;
}
```

### `credentials`

const. `navigator.credentials` over the IDE's password store (the system keychain, or KeePass), under the plugin's own name, never in a settings file. `delete` is the IDE's addition. The store cannot be listed, so `get` without an `id` answers with the credential stored last.

```ts
const credentials: {
    readonly create: ({ password }: {
        password: PasswordCredentialData;
    }) => Promise<PasswordCredential>;
    readonly get: ({ id }: CredentialRequestOptions) => Promise<PasswordCredential | null>;
    readonly store: (credential: PasswordCredential) => Promise<PasswordCredential>;
    readonly delete: (id: string) => Promise<void>;
};
```

Example:

```ts
await credentials.store(new PasswordCredential({ id: "apiToken", password: "t0ken" }));
const saved = await credentials.get({ password: true, id: "apiToken" }); // null when there is none
await credentials.delete("apiToken");
```

### `CredentialType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `deviceMemory`

const. `navigator.deviceMemory`: gibibytes, rounded to a power of two and capped at 8, as a browser reports them.

```ts
const deviceMemory: number;
```

Example:

```ts
const isSmall = deviceMemory < 4;
```

### `DisplayCaptureSurfaceType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `DisplayMediaStreamOptions`

interface. What `getDisplayMedia` takes. System audio cannot be captured.

```ts
interface DisplayMediaStreamOptions {
  video?: true;
  audio?: false;
}
```

### `document`

const. The part of the web's `document` an IDE has: `visibilityState`, `hidden`, `hasFocus()` and the `visibilitychange`, `focus` and `blur` events. Imported, not global: the plugin has no page.

```ts
const document: IdeDocument;
```

Example:

```ts
import { document } from "intellij-svelte/web-apis";
document.addEventListener("visibilitychange", () => console.error(document.visibilityState));
```

### `documentPictureInPicture`

const. The web's `documentPictureInPicture`.

```ts
const documentPictureInPicture: DocumentPictureInPicture;
```

Example:

```ts
const pip = await documentPictureInPicture.requestWindow({ url: "timer.html" });
pip.postMessage({ seconds: 25 * 60 });
```

### `DocumentPictureInPictureEvent`

class. The event of `onenter`, which carries the window.

```ts
class DocumentPictureInPictureEvent extends Event {
  readonly window: PictureInPictureWindow;
  constructor(opened: PictureInPictureWindow);
}
```

### `DocumentPictureInPictureOptions`

interface. What `requestWindow` takes.

```ts
interface DocumentPictureInPictureOptions {
  url: string; // The page to show: a plugin cannot fill the window's DOM from Node. A name of `public/`, a path or a URL.
  width?: number;
  height?: number;
  title?: string;
  allow?: WebViewPermission | readonly WebViewPermission[]; // What the page may use of the machine, as `<WebView allow>`: nothing when left out.
}
```

### `DocumentVisibilityState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `DownloadDelta`

type. `chrome.downloads.DownloadDelta`: the id, and the old and new value of each member that changed.

```ts
type DownloadDelta = {
  readonly id: number;
} & {
  readonly [Key in (typeof DELTA_KEYS)[number]]?: {
    readonly previous?: DownloadItem[Key];
    readonly current?: DownloadItem[Key];
  };
};
```

### `DownloadHttpMethod`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `DownloadItem`

interface. `chrome.downloads.DownloadItem`, without the browser's own members.

```ts
interface DownloadItem {
  id: number; // The number of the download.
  url: string; // The address asked for.
  finalUrl: string; // The address after redirects.
  filename: string; // The absolute path of the file.
  mime: string; // The type the server named, or empty.
  startTime: string; // When it started, ISO 8601.
  endTime?: string; // When it completed or was interrupted, ISO 8601.
  state: DownloadState; // Where it stands.
  paused: boolean; // Whether it was paused.
  canResume: boolean; // Whether the server can continue it where it stopped.
  error?: InterruptReason; // Why it was interrupted.
  bytesReceived: number; // How many bytes arrived.
  totalBytes: number; // The size of the whole file, -1 while unknown.
  fileSize: number; // The size of the finished file, -1 until then.
  exists: boolean; // Whether the file was still there at the last `search`.
}
```

### `DownloadOptions`

interface. `chrome.downloads.DownloadOptions`, with what the IDE's `HttpRequests` adds, under its names.

```ts
interface DownloadOptions {
  url: string; // The http or https address to download.
  filename?: string; // A path relative to the Downloads folder; without it the server or the URL names the file.
  saveAs?: boolean; // Whether the IDE's save dialog picks the path.
  conflictAction?: FilenameConflictAction; // What happens when the file exists; `uniquify` unless given.
  method?: DownloadHttpMethod; // `GET` unless given.
  headers?: readonly { readonly name: string; readonly value: string }[]; // Headers of the request.
  body?: string; // The body of a `POST`.
  connectTimeout?: number; // `HttpRequests`' connect timeout, in milliseconds.
  readTimeout?: number; // `HttpRequests`' read timeout, in milliseconds.
  redirectLimit?: number; // `HttpRequests`' limit of redirects followed.
  useProxy?: boolean; // Whether the IDE's proxy settings apply; they do unless `false`.
  forceHttps?: boolean; // Whether an `http:` address is upgraded to `https:`.
}
```

### `DownloadQuery`

type. `chrome.downloads.DownloadQuery`.

```ts
type DownloadQuery = {
  readonly [Key in (typeof EXACT_KEYS)[number]]?: DownloadItem[Key];
} & {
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
  readonly orderBy?: readonly `${"" | "-"}${keyof DownloadItem}`[];
  readonly limit?: number;
};
```

### `downloads`

const. `chrome.downloads` over the IDE: transfers go through its HTTP client, and the list lasts while the plugin runs.

```ts
const downloads: {
    readonly download: typeof download;
    readonly search: typeof search;
    readonly pause: typeof pause;
    readonly resume: typeof resume;
    readonly cancel: typeof cancel;
    readonly erase: typeof erase;
    readonly removeFile: typeof removeFile;
    readonly open: typeof open;
    readonly show: typeof show;
    readonly showDefaultFolder: typeof showDefaultFolder;
    readonly onCreated: import("../events.ts").ChromeEvent<[
        downloadItem: import("./types.ts").DownloadItem
    ]>;
    readonly onChanged: import("../events.ts").ChromeEvent<[
        downloadDelta: import("./types.ts").DownloadDelta
    ]>;
    readonly onErased: import("../events.ts").ChromeEvent<[
        downloadId: number
    ]>;
};
```

Example:

```ts
downloads.onChanged.addListener(({ state }) => console.error(state?.current));
await downloads.download({ url: "https://example.com/a.zip", saveAs: true });
```

### `DownloadState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `EventSource`

class. The web's `EventSource`: reconnects with `Last-Event-ID`, and closes when the plugin stops.

```ts
class EventSource extends EventTarget {
  static readonly CONNECTING: 0;
  static readonly OPEN: 1;
  static readonly CLOSED: 2;
  readonly url: string;
  readonly withCredentials: boolean;
  readyState: EventSourceState;
  onopen: SourceHandler;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: SourceHandler;
  constructor(url: string | URL, { withCredentials }?: EventSourceInit);
  close(): void;
}
```

Example:

```ts
const source = new EventSource("https://example.com/events");
source.onmessage = ({ data }) => console.error(data);
```

### `EventSourceInit`

interface. What `new EventSource` takes.

```ts
interface EventSourceInit {
  withCredentials?: boolean;
}
```

### `ExtensionInfo`

interface. One plugin in `chrome.management`'s shape.

```ts
interface ExtensionInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  installType: ExtensionInstallType;
  vendor: string; // Who made it; the IDE has this, Chrome's `ExtensionInfo` does not.
}
```

### `ExtensionInstallType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `fetch`

function. The web's `fetch`, through the IDE's HTTP proxy when its settings name one. Needs a Node that has `http.setGlobalProxyFromEnv`; an older one connects directly.

```ts
function fetch(input: Parameters<typeof NativeRequestFetch>[0], init?: RequestInit): Promise<Response>;
```

Example:

```ts
const response = await fetch("https://example.com/data.json");
```

### `FilenameConflictAction`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `FilePickerAcceptType`

interface. The web's `FilePickerAcceptType`; the IDE filters by the extensions, so a MIME type alone filters nothing.

```ts
interface FilePickerAcceptType {
  description?: string;
  accept: Readonly<Record<string, `.${string}` | readonly `.${string}`[]>>;
}
```

### `FileReader`

class. The web's `FileReader`: reads a `Blob` or `File` and reports with `load`, `error`, `abort` and `loadend`. A read in flight is aborted when the plugin stops.

```ts
class FileReader extends EventTarget {
  static readonly EMPTY: 0;
  static readonly LOADING: 1;
  static readonly DONE: 2;
  readyState: FileReaderState;
  result: string | ArrayBuffer | null;
  error: DOMException | null;
  onloadstart: ReaderHandler;
  onload: ReaderHandler;
  onerror: ReaderHandler;
  onabort: ReaderHandler;
  onloadend: ReaderHandler;
  readAsArrayBuffer(blob: Blob): void;
  readAsText(blob: Blob, encoding?: string): void;
  readAsDataURL(blob: Blob): void;
  abort(): void;
}
```

Example:

```ts
const reader = new FileReader();
reader.onload = () => console.error(reader.result);
reader.readAsText(await handle.getFile());
```

### `FileSystemChangeRecord`

interface. The web's `FileSystemChangeRecord`.

```ts
interface FileSystemChangeRecord {
  root: FileSystemHandle; // The handle that was observed.
  changedHandle: FileSystemFileHandle | FileSystemDirectoryHandle | null; // What changed; `null` once it is gone, as there is no telling what it was.
  relativePathComponents: readonly string[]; // The names from `root` down to what changed; empty for `root` itself.
  type: FileSystemChangeType;
}
```

### `FileSystemChangeType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `FileSystemDirectoryHandle`

class. The web's `FileSystemDirectoryHandle`.

```ts
class FileSystemDirectoryHandle extends FileSystemHandle {
  readonly kind: "directory";
  getFileHandle(
    name: string,
    {
      create
    }?: {
      create?: boolean;
    }
  ): Promise<FileSystemFileHandle>;
  getDirectoryHandle(
    name: string,
    {
      create
    }?: {
      create?: boolean;
    }
  ): Promise<FileSystemDirectoryHandle>;
  removeEntry(
    name: string,
    options?: {
      recursive?: boolean;
    }
  ): Promise<void>;
  resolve(descendant: FileSystemHandle): Promise<string[] | null>;
  entries(): AsyncGenerator<readonly [string, FileSystemDirectoryHandle | FileSystemFileHandle], void, unknown>;
  keys(): AsyncGenerator<string, void, unknown>;
  values(): AsyncGenerator<FileSystemDirectoryHandle | FileSystemFileHandle, void, unknown>;
  [Symbol.asyncIterator](): AsyncGenerator<
    readonly [string, FileSystemDirectoryHandle | FileSystemFileHandle],
    void,
    unknown
  >;
}
```

Example:

```ts
const folder = await showDirectoryPicker();
for await (const [name, handle] of folder) console.error(handle.kind, name);
```

### `FileSystemFileHandle`

class. The web's `FileSystemFileHandle`: `getFile()` reads, `createWritable()` writes.

```ts
class FileSystemFileHandle extends FileSystemHandle {
  readonly kind: "file";
  getFile(): Promise<File>;
  createWritable({ keepExistingData }?: { keepExistingData?: boolean }): Promise<FileSystemWritableFileStream>;
}
```

Example:

```ts
const [handle] = await showOpenFilePicker();
const text = await (await handle.getFile()).text();
```

### `FileSystemHandle`

class. The web's `FileSystemHandle`. `path` is the IDE's addition (the absolute path, which `openFile` takes). There is no permission model: a plugin reads and writes as the user.

```ts
class FileSystemHandle {
  abstract readonly kind: FileSystemHandleKind;
  readonly name: string;
  readonly path: string;
  constructor(path: string);
  isSameEntry(other: FileSystemHandle): Promise<boolean>;
  remove({ recursive }?: { recursive?: boolean }): Promise<void>;
}
```

Example:

```ts
const [handle] = await showOpenFilePicker();
console.error(handle.kind, handle.name, handle.path);
```

### `FileSystemHandleKind`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `FileSystemObserver`

class. The web's `FileSystemObserver`: hears files being created, changed or deleted, by the IDE or anything else. Every observation ends with `disconnect()` or when the plugin stops.

```ts
class FileSystemObserver {
  constructor(callback: Callback);
  observe(
    handle: FileSystemHandle,
    {
      recursive
    }?: {
      recursive?: boolean;
    }
  ): Promise<void>;
  unobserve(handle: FileSystemHandle): Promise<void>;
  disconnect(): void;
}
```

Example:

```ts
const observer = new FileSystemObserver(records => console.error(records.length, "changes"));
await observer.observe(await showDirectoryPicker(), { recursive: true });
```

### `FileSystemWritableFileStream`

class. The web's `FileSystemWritableFileStream`: writes go to a swap file that replaces the file on `close()`. `createWritable()` makes one.

```ts
class FileSystemWritableFileStream extends WritableStream<FileSystemWriteChunk> {
  static create({
    target,
    keepExistingData
  }: {
    target: string;
    keepExistingData: boolean;
  }): Promise<FileSystemWritableFileStream>;
  write(data: FileSystemWriteChunk): Promise<void>;
  seek(position: number): Promise<void>;
  truncate(size: number): Promise<void>;
}
```

Example:

```ts
const writable = await handle.createWritable();
await writable.write("hello");
await writable.close();
```

### `FileSystemWriteChunk`

type. What `write` takes: data written at the cursor, or one of the web's `WriteParams`.

```ts
type FileSystemWriteChunk =
  | WriteData
  | {
      readonly type: typeof WriteCommandType.WRITE;
      readonly data: WriteData;
      readonly position?: number;
    }
  | {
      readonly type: typeof WriteCommandType.SEEK;
      readonly position: number;
    }
  | {
      readonly type: typeof WriteCommandType.TRUNCATE;
      readonly size: number;
    };
```

### `findFileByPath`

function. The handle of a file or folder whose path is known, like the project's, without asking the user: the IDE's `LocalFileSystem.findFileByPath`. `null` when there is nothing there.

```ts
function findFileByPath(path: string): Promise<FileSystemDirectoryHandle | FileSystemFileHandle | null>;
```

Example:

```ts
const { basePath } = await readProjectInfo();
const project = basePath === null ? null : await findFileByPath(basePath);
```

### `FontData`

interface. The web's `FontData`, without `blob()`: the IDE's Java runtime gives no font files.

```ts
interface FontData {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
}
```

### `FontQueryOptions`

interface. The web's `QueryOptions`.

```ts
interface FontQueryOptions {
  postscriptNames?: readonly string[]; // Answer only the fonts with these PostScript names.
}
```

### `getBattery`

function. `navigator.getBattery()`. A machine without a battery reads as full and charging.

```ts
function getBattery(): Promise<BatteryManager>;
```

Example:

```ts
const { level, charging } = await getBattery();
```

### `getScreenDetails`

function. The web's `getScreenDetails`, read when asked: call it again for what changed. `currentScreen` is the screen the project's window is on, and no screen is known to be built in.

```ts
function getScreenDetails(): Promise<{
  screens: {
    label: string;
    left: number;
    top: number;
    width: number;
    height: number;
    availLeft: number;
    availTop: number;
    availWidth: number;
    availHeight: number;
    colorDepth: number;
    devicePixelRatio: number;
    isPrimary: boolean;
    isInternal: boolean;
  }[];
  currentScreen:
    | {
        label: string;
        left: number;
        top: number;
        width: number;
        height: number;
        availLeft: number;
        availTop: number;
        availWidth: number;
        availHeight: number;
        colorDepth: number;
        devicePixelRatio: number;
        isPrimary: boolean;
        isInternal: boolean;
      }
    | undefined;
}>;
```

Example:

```ts
const { screens, currentScreen } = await getScreenDetails();
```

### `history`

const. `chrome.history` over the editor's recent files, the latest first.

```ts
const history: {
    search: typeof search;
    deleteUrl({ url }: {
        url: string;
    }): Promise<void>;
    deleteAll(): Promise<void>;
    onVisited: import("../../events.js").ChromeEvent<[
        result: HistoryItem
    ]>;
};
```

Example:

```ts
const recent = await history.search({ text: ".svelte", maxResults: 5 });
history.onVisited.addListener(item => console.error(item.title));
await history.deleteUrl({ url: recent[0]!.url });
```

### `HistoryItem`

interface. A file the editor remembers; IntelliJ keeps no visit times or counts.

```ts
interface HistoryItem {
  id: string; // The same as `url`.
  url: string;
  title: string; // The file's name.
}
```

### `IDBCursor`

class. The web's `IDBCursor` (with `value` when opened by `openCursor`).

```ts
class IDBCursor {
  key: IDBValidKey | undefined;
  primaryKey: IDBValidKey | undefined;
  value: unknown;
  constructor(walk: CursorWalk);
  get direction(): IDBCursorDirection;
  continue(key?: IDBValidKey): void;
  advance(count: number): void;
  update(value: unknown): IDBRequest<unknown>;
  delete(): IDBRequest<unknown>;
  move({ target, count }: { target?: IDBValidKey | undefined; count?: number }): this | null;
}
```

Example:

```ts
store.openCursor().onsuccess = event => event.target.result?.continue();
```

### `IDBCursorDirection`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `IDBDatabase`

class. The web's `IDBDatabase`. It closes when the plugin stops, aborting what had not committed.

```ts
class IDBDatabase extends EventTarget {
  readonly name: string;
  readonly file: string;
  readonly sqlite: DatabaseSync;
  version: number;
  onversionchange: DatabaseHandler;
  onerror: DatabaseHandler;
  onclose: DatabaseHandler;
  constructor({ name, file }: { name: string; file: string });
  get objectStoreNames(): string[];
  transaction(storeNames: string | string[], mode?: IDBTransactionMode): IDBTransaction;
  beginUpgrade(): IDBTransaction;
  createObjectStore(name: string, { keyPath, autoIncrement }?: IDBObjectStoreParameters): IDBObjectStore;
  deleteObjectStore(name: string): void;
  close(): void;
  forceClose(): void;
  get isOpen(): boolean;
  changeVersion(): void;
}
```

Example:

```ts
database.transaction(["notes"], "readwrite").objectStore("notes").clear();
database.close();
```

### `IDBIndex`

class. The web's `IDBIndex`.

```ts
class IDBIndex extends IDBReadable {
  readonly objectStore: IDBObjectStore;
  readonly name: string;
  constructor({ objectStore, name }: { objectStore: IDBObjectStore; name: string });
  get transaction(): IDBTransaction;
  get keyPath(): string | string[] | null;
  protected get source(): {
    store: string;
    index: string;
  };
  protected get cursorStore(): IDBObjectStore;
}
```

Example:

```ts
const request = store.index("byTag").getAll("work");
```

### `IDBIndexParameters`

interface. What `createIndex` takes beside the name and the key path.

```ts
interface IDBIndexParameters {
  unique?: boolean;
  multiEntry?: boolean;
}
```

### `IDBKeyRange`

class. The web's `IDBKeyRange`.

```ts
class IDBKeyRange {
  readonly lower: IDBValidKey | undefined;
  readonly upper: IDBValidKey | undefined;
  readonly lowerOpen: boolean;
  readonly upperOpen: boolean;
  static only(value: IDBValidKey): IDBKeyRange;
  static lowerBound(lower: IDBValidKey, isOpen?: boolean): IDBKeyRange;
  static upperBound(upper: IDBValidKey, isOpen?: boolean): IDBKeyRange;
  static bound(lower: IDBValidKey, upper: IDBValidKey, isLowerOpen?: boolean, isUpperOpen?: boolean): IDBKeyRange;
  includes(key: IDBValidKey): boolean;
}
```

Example:

```ts
const range = IDBKeyRange.bound(1, 10, false, true);
```

### `IDBObjectStore`

class. The web's `IDBObjectStore`.

```ts
class IDBObjectStore extends IDBReadable {
  readonly transaction: IDBTransaction;
  readonly name: string;
  constructor({ transaction, name }: { transaction: IDBTransaction; name: string });
  get keyPath(): string | string[] | null;
  get autoIncrement(): boolean;
  get indexNames(): string[];
  put(value: unknown, key?: unknown): import("./request.ts").IDBRequest<{}>;
  add(value: unknown, key?: unknown): import("./request.ts").IDBRequest<{}>;
  delete(query: unknown): import("./request.ts").IDBRequest<void>;
  clear(): import("./request.ts").IDBRequest<void>;
  index(name: string): IDBIndex;
  createIndex(name: string, keyPath: string | string[], { unique, multiEntry }?: IDBIndexParameters): IDBIndex;
  deleteIndex(name: string): void;
  protected get source(): Source;
  protected get cursorStore(): this;
}
```

Example:

```ts
const store = database.transaction("notes", "readwrite").objectStore("notes");
store.put({ id: 1, text: "hi" });
```

### `IDBObjectStoreParameters`

interface. What `createObjectStore` takes beside the name.

```ts
interface IDBObjectStoreParameters {
  keyPath?: KeyPath;
  autoIncrement?: boolean;
}
```

### `IDBOpenDBRequest`

class. The request of `indexedDB.open`: `onupgradeneeded` is where object stores are made.

```ts
class IDBOpenDBRequest extends IDBRequest<IDBDatabase> {
  transaction: IDBTransaction | null;
  onupgradeneeded: ((event: IDBVersionChangeEvent) => void) | null;
}
```

### `IDBRequest`

class. The web's `IDBRequest`: `onsuccess` reads `result`, `onerror` reads `error`.

```ts
class IDBRequest extends EventTarget {
  readyState: "pending" | "done";
  result: Result | undefined;
  error: DOMException | null;
  onsuccess: IDBHandler;
  onerror: IDBHandler;
  outcome: Outcome<Result, DOMException> | undefined;
  succeed(result: Result): void;
  fail(error: DOMException): IDBEvent;
}
```

Example:

```ts
const request = store.get(1);
request.onsuccess = () => console.error(request.result);
```

### `IDBTransaction`

class. The web's `IDBTransaction`. Transactions of one database run one after another, readonly ones included.

```ts
class IDBTransaction extends EventTarget {
  readonly mode: IDBTransactionMode;
  readonly db: TransactionHost;
  readonly objectStoreNames: string[];
  error: DOMException | null;
  oncomplete: TransactionHandler;
  onerror: TransactionHandler;
  onabort: TransactionHandler;
  constructor({ db, stores, mode }: { db: TransactionHost; stores: string[]; mode: IDBTransactionMode });
  objectStore(name: string): IDBObjectStore;
  request<Result>(task: () => Result): IDBRequest<Result>;
  enqueue<Result>({ request, task }: { request: IDBRequest<Result>; task: () => Result }): void;
  assertWritable(): void;
  abort(): void;
  rollBack(error: DOMException | null): void;
  get isUpgrade(): boolean;
  get isDone(): boolean;
}
```

Example:

```ts
const transaction = database.transaction("notes", "readwrite");
transaction.objectStore("notes").put({ id: 1 });
```

### `IDBTransactionMode`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `IDBValidKey`

type. What may be a key.

```ts
type IDBValidKey = number | string | Date | Uint8Array | IDBValidKey[];
```

### `IDBVersionChangeEvent`

class. The event of an upgrade: the version there was and the one asked for.

```ts
class IDBVersionChangeEvent extends IDBEvent {
  readonly oldVersion: number;
  readonly newVersion: number;
  constructor({ source, oldVersion, newVersion }: { source: EventTarget; oldVersion: number; newVersion: number });
}
```

### `identity`

const. `chrome.identity`'s web authorization flow over a loopback server and the user's browser.

```ts
const identity: {
    readonly getRedirectURL: typeof getRedirectURL;
    readonly launchWebAuthFlow: typeof launchWebAuthFlow;
};
```

Example:

```ts
const redirected = await identity.launchWebAuthFlow({ url: authorizationUrl, interactive: true });
```

### `IdleDetector`

class. The web's `IdleDetector`. Only input inside the IDE counts, from `start` on, and `screenState` stays `null`: the IDE does not know whether the screen is locked.

```ts
class IdleDetector extends EventTarget {
  userState: UserIdleState | null;
  readonly screenState: null;
  onchange: ((event: Event) => void) | null;
  static requestPermission(): Promise<"granted">;
  start({ threshold, signal }?: IdleOptions): Promise<void>;
  static report({ watchId, state }: { watchId: number; state: UserIdleState }): void;
}
```

Example:

```ts
const detector = new IdleDetector();
detector.addEventListener("change", () => console.error(detector.userState));
await detector.start({ threshold: 120_000, signal: controller.signal });
```

### `IdleOptions`

interface. What `IdleDetector.start` takes.

```ts
interface IdleOptions {
  threshold?: number; // Milliseconds without input before the user counts as idle; at least 60000.
  signal?: AbortSignal;
}
```

### `ImageCapture`

class. The web's `ImageCapture` over a `getDisplayMedia` or camera track: `takePhoto()` captures the shared screen, window or camera now, as a PNG, and `grabFrame()` (camera only) gives the picture as `ImageData`. Nothing is captured between calls.

```ts
class ImageCapture {
  readonly track: MediaStreamTrack;
  constructor(track: MediaStreamTrack);
  grabFrame(): Promise<ImageData>;
  takePhoto(): Promise<Blob>;
}
```

Example:

```ts
const stream = await navigator.mediaDevices.getDisplayMedia();
const [track] = stream.getVideoTracks();
const png = track && (await new ImageCapture(track).takePhoto());
```

### `ImageData`

class. The web's `ImageData` of a camera picture: `data` shares the bytes of the picture, not a copy.

```ts
class ImageData {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  readonly colorSpace = "srgb";
  constructor({ data, width, height }: Pick<VideoChunk, "data" | "width" | "height">);
}
```

Example:

```ts
const picture = await new ImageCapture(track).grabFrame();
const [red = 0] = picture.data;
```

### `indexedDB`

const. The web's `indexedDB`, kept in SQLite files under the plugin's data folder, shared by the IDE's projects. Values are cloned as Node's `v8.serialize` does, so a `Blob` cannot be stored.

```ts
const indexedDB: {
    open(name: string, version?: number): IDBOpenDBRequest;
    deleteDatabase(name: string): IDBRequest<undefined>;
    databases(): Promise<{
        name: string;
        version: number;
    }[]>;
    cmp(first: unknown, second: unknown): number;
};
```

Example:

```ts
const request = indexedDB.open("notes", 1);
request.onupgradeneeded = () => request.result?.createObjectStore("notes", { keyPath: "id" });
```

### `InstalledDetails`

interface. What `runtime.onInstalled` says.

```ts
interface InstalledDetails {
  reason: OnInstalledReason;
  previousVersion?: string;
}
```

### `InterruptReason`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `ItemType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `LevelOfControl`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `localStorage`

const. The web's `localStorage`, kept by the IDE for every project.

```ts
const localStorage: Storage;
```

Example:

```ts
localStorage.setItem("filter", "open");
```

### `management`

const. `chrome.management`: the plugins the IDE has, and what happens to them.

```ts
const management: {
    getSelf(): Promise<ExtensionInfo>;
    getAll(): Promise<ExtensionInfo[]>;
    get(id: string): Promise<ExtensionInfo>;
    onInstalled: import("../events.js").ChromeEvent<[
        info: ExtensionInfo
    ]>;
    onUninstalled: import("../events.js").ChromeEvent<[
        id: string
    ]>;
    onEnabled: import("../events.js").ChromeEvent<[
        info: ExtensionInfo
    ]>;
    onDisabled: import("../events.js").ChromeEvent<[
        info: ExtensionInfo
    ]>;
};
```

Example:

```ts
const plugins = await management.getAll();
management.onInstalled.addListener(({ name }) => console.info(`${name} was installed`));
```

### `matchMedia`

function. The web's `matchMedia`: `matchMedia("(prefers-color-scheme: dark)").matches` is whether the IDE theme is dark.

```ts
function matchMedia(query: string): MediaQueryList;
```

Example:

```ts
const isDark = matchMedia("(prefers-color-scheme: dark)").matches;
```

### `MediaDeviceInfo`

class. The web's `MediaDeviceInfo`.

```ts
class MediaDeviceInfo {
  readonly deviceId: string;
  readonly kind: MediaDeviceKind;
  readonly label: string;
  readonly groupId: string;
  constructor({ id, kind, label }: MediaDevice);
  toJSON(): {
    deviceId: string;
    kind: MediaDeviceKind;
    label: string;
    groupId: string;
  };
}
```

Example:

```ts
const [first] = await navigator.mediaDevices.enumerateDevices();
console.log(first?.kind, first?.label);
```

### `MediaDeviceKind`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `mediaDevices`

const. The web's `navigator.mediaDevices`.

```ts
const mediaDevices: MediaDevices;
```

Example:

```ts
const stream = await mediaDevices.getUserMedia({ audio: true });
const devices = await mediaDevices.enumerateDevices();
mediaDevices.addEventListener("devicechange", refresh);
```

### `MediaQueryList`

class. The web's `MediaQueryList`, answered by the style engine as the stylesheets' `@media` is: the IDE theme and setup, and the desktop's pointer and screen; a feature of a surface's size (`width`) is not known to a window of its own, and a query the IDE cannot answer never matches. While something listens to it, it goes on telling changes even if nothing else keeps it.

```ts
class MediaQueryList extends HeldEventTarget {
  readonly media: string;
  constructor(media: string);
  get matches(): boolean;
  get onchange(): ((event: MediaQueryListEvent) => void) | null;
  set onchange(handler: ((event: MediaQueryListEvent) => void) | null);
}
```

### `MediaQueryListEvent`

class. The `change` event of a media query list, as the web's `MediaQueryListEvent`.

```ts
class MediaQueryListEvent extends Event {
  readonly matches: boolean;
  readonly media: string;
  constructor({ matches: isMatching, media }: { matches: boolean; media: string });
}
```

### `MediaRecorder`

class. The web's `MediaRecorder` for audio, writing WAV or bare PCM: `dataavailable` gives a `Blob` every `timeslice` milliseconds, or once at `stop()`. With a timeslice, the blobs joined in order are one file. A stream with a camera track (see `intellij-svelte/web-apis/devices`) is recorded as a Motion JPEG AVI with `video/x-msvideo`: the file is delivered once, at `stop()`, without sound, and a screen share cannot be recorded.

```ts
class MediaRecorder extends EventTarget {
  static isTypeSupported(type: string): boolean;
  readonly stream: MediaStream;
  readonly mimeType: RecorderMimeType;
  onstart: ((event: Event) => void) | null;
  onstop: ((event: Event) => void) | null;
  onpause: ((event: Event) => void) | null;
  onresume: ((event: Event) => void) | null;
  ondataavailable: ((event: BlobEvent) => void) | null;
  constructor(stream: MediaStream, { mimeType, framesPerSecond }?: MediaRecorderOptions);
  get state(): RecordingState;
  start(timeslice?: number): void;
  pause(): void;
  resume(): void;
  requestData(): void;
  stop(): void;
}
```

Example:

```ts
const recorder = new MediaRecorder(stream);
recorder.ondataavailable = ({ data }) => save(data);
recorder.start();
```

### `MediaRecorderOptions`

interface. What `new MediaRecorder` takes besides the stream.

```ts
interface MediaRecorderOptions {
  mimeType?: RecorderMimeType; // `audio/wav` by default; `video/x-msvideo` records the stream's camera instead.
  framesPerSecond?: number; // Not in a browser: the most pictures a second a video recording keeps, 15 by default.
}
```

### `MediaStream`

class. The web's `MediaStream`: a set of tracks.

```ts
class MediaStream extends EventTarget {
  readonly id: `${string}-${string}-${string}-${string}-${string}`;
  constructor(tracks?: MediaStream | readonly MediaStreamTrack[]);
  get active(): boolean;
  getTracks(): MediaStreamTrack[];
  getAudioTracks(): MediaStreamTrack[];
  getVideoTracks(): MediaStreamTrack[];
  getTrackById(id: string): MediaStreamTrack | null;
  addTrack(track: MediaStreamTrack): void;
  removeTrack(track: MediaStreamTrack): void;
}
```

Example:

```ts
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
for (const track of stream.getTracks()) track.stop();
```

### `MediaStreamConstraints`

interface. What `getUserMedia` takes. `video` needs the camera support of `intellij-svelte/web-apis/devices`, which the user is asked to allow; on a platform without it, `getUserMedia` rejects with `NotSupportedError`. Without the import, use `<WebView allow="camera">` and call `getUserMedia({ video: true })` in the page.

```ts
interface MediaStreamConstraints {
  audio?: true | MediaTrackConstraints;
  video?: true | VideoTrackConstraints;
}
```

### `MediaStreamTrack`

class. The web's `MediaStreamTrack`: a microphone, or a shared screen or window. `stop()` releases it; `ended` fires only when it ended on its own (the device went away).

```ts
class MediaStreamTrack extends EventTarget {
  readonly id: `${string}-${string}-${string}-${string}-${string}`;
  readonly kind: MediaStreamTrackKind;
  readonly label: string;
  enabled: boolean;
  readonly muted = false;
  onended: ((event: Event) => void) | null;
  constructor({ kind, label, settings, release, frames }: TrackInit);
  get readyState(): MediaStreamTrackState;
  getSettings(): {
    deviceId?: string;
    sampleRate?: number;
    channelCount?: number;
    sampleSize?: number;
    width?: number;
    height?: number;
    displaySurface?: DisplayCaptureSurfaceType;
  };
  stop(): void;
}
```

Example:

```ts
const [track] = stream.getAudioTracks();
track?.addEventListener("ended", () => notify("The microphone went away"));
track?.stop();
```

### `MediaStreamTrackKind`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `MediaStreamTrackProcessor`

class. The web's `MediaStreamTrackProcessor`: its `readable` gives `AudioData` of a microphone about every 50 ms, or `VideoFrame` of a camera as fast as the reader keeps up (pictures it is too slow for are dropped, not queued), and closes when the track ends.

```ts
class MediaStreamTrackProcessor {
  readonly readable: ReadableStream<Data>;
  constructor({ track }: { track: MediaStreamTrack });
}
```

Example:

```ts
const [track] = stream.getAudioTracks();
if (track)
  for await (const audio of new MediaStreamTrackProcessor({ track }).readable) send(audio.data, audio.level);
// a camera: new MediaStreamTrackProcessor<VideoFrame>({ track: videoTrack })
```

### `MediaStreamTrackState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `MediaTrackConstraints`

interface. The audio constraints this host honours.

```ts
interface MediaTrackConstraints {
  deviceId?: Constraint<string>;
  sampleRate?: Constraint<number>; // Frames per second, 16 000 by default (what speech engines take).
}
```

### `MediaTrackSettings`

interface. `MediaStreamTrack.getSettings()`: the members this host knows.

```ts
interface MediaTrackSettings {
  deviceId?: string;
  sampleRate?: number;
  channelCount?: number;
  sampleSize?: number;
  width?: number;
  height?: number;
  displaySurface?: DisplayCaptureSurfaceType;
}
```

### `MenuItemId`

type. The id of a context menu item.

```ts
type MenuItemId = string | number;
```

### `MessageListener`

type. A listener of `runtime.onMessage`: answer with `sendResponse` (return `true` to do it later) or return a promise.

```ts
type MessageListener = (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => unknown;
```

### `MessageSender`

interface. Who sent a message: the plugin's id, as `chrome.runtime.MessageSender`.

```ts
interface MessageSender {
  id: string;
}
```

### `MostVisitedURL`

interface. A recent project, as `chrome.topSites.MostVisitedURL`.

```ts
interface MostVisitedURL {
  url: string; // The `file:` URL of the project's folder.
  title: string;
}
```

### `Notification`

class. The web's `Notification`, shown as an IDE balloon: `new Notification(title, { body })` shows it, `close()` dismisses it, and `onclick` / `onclose` (or `addEventListener`) hear of an action being pressed and of it going away. Permission is always granted: the IDE's own notification settings govern what the user sees.

```ts
class Notification extends EventTarget {
  static readonly permission = "granted";
  readonly title: string;
  readonly body: string;
  readonly tag: string;
  readonly data: unknown;
  readonly requireInteraction: boolean;
  readonly actions: readonly NotificationAction[];
  readonly icon: string;
  onclick: ((event: NotificationClickEvent) => void) | null;
  onclose: ((event: Event) => void) | null;
  onshow: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  constructor(title: string, options?: NotificationOptions);
  static requestPermission(): Promise<string>;
  close(): void;
}
```

Example:

```ts
new Notification("Build finished", { body: "3 warnings" });
```

### `NotificationAction`

interface. A button on a notification, as the web's `NotificationAction`: `action` names it, `title` is its label.

```ts
interface NotificationAction {
  action: string; // The name `onclick` hears when the button is pressed.
  title: string; // The label of the button. The SDK says anything beyond two actions gets hidden in a More menu.
}
```

### `NotificationClickEvent`

class. The `click` event of a notification; `action` is the pressed action's name, as in `notificationclick`.

```ts
class NotificationClickEvent extends Event {
  readonly action: string;
  constructor(action: string);
}
```

### `NotificationOptions`

interface. The web's `NotificationOptions`, with what the IDE adds: `type` picks the icon (information, warning, error) and `actions` are available on any notification, not only a service worker's. `icon` replaces the type's icon: a field of the IDE's icons (`"AllIcons.General.Information"`) or an `.svg` or `.png` file of `public/`. `requireInteraction` keeps the balloon until it is dismissed (the IDE's sticky balloon).

```ts
interface NotificationOptions {
  body?: string; // The text of the balloon, under the title.
  tag?: string; // The web's `tag`: showing a notification closes the older one that has the same tag.
  data?: unknown; // Anything the page wants back on the notification's events.
  requireInteraction?: boolean; // Whether the balloon stays until dismissed (the platform's sticky balloon) instead of going away on its own.
  type?: NotificationType; // What severity the notification has: `information`, `warning` or `error`.
  actions?: readonly NotificationAction[]; // The buttons of the notification, most important first.
  icon?: string; // The icon in place of the type's: `"AllIcons.General.Information"`, or an `.svg` or `.png` file of `public/`.
}
```

### `NotificationType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `offscreen`

const. `chrome.offscreen`: one hidden document with a DOM, a canvas, the camera, WebCodecs and Web Audio. Talk to it with `runtime.sendMessage` and `runtime.onMessage`, which the page has too. Under `dev`, an edit of the page loads it again.

```ts
const offscreen: {
    Reason: {
        readonly TESTING: "TESTING";
        readonly AUDIO_PLAYBACK: "AUDIO_PLAYBACK";
        readonly IFRAME_SCRIPTING: "IFRAME_SCRIPTING";
        readonly DOM_SCRAPING: "DOM_SCRAPING";
        readonly BLOBS: "BLOBS";
        readonly DOM_PARSER: "DOM_PARSER";
        readonly USER_MEDIA: "USER_MEDIA";
        readonly DISPLAY_MEDIA: "DISPLAY_MEDIA";
        readonly WEB_RTC: "WEB_RTC";
        readonly CLIPBOARD: "CLIPBOARD";
        readonly LOCAL_STORAGE: "LOCAL_STORAGE";
        readonly WORKERS: "WORKERS";
        readonly BATTERY_STATUS: "BATTERY_STATUS";
        readonly MATCH_MEDIA: "MATCH_MEDIA";
        readonly GEOLOCATION: "GEOLOCATION";
    };
    createDocument({ url, reasons, justification, allow }: CreateDocumentParameters): Promise<void>;
    closeDocument(): Promise<void>;
    hasDocument(): Promise<boolean>;
};
```

Example:

```ts
await offscreen.createDocument({ url: "offscreen.html", reasons: ["BLOBS"], justification: "Draw thumbnails" });
const thumbnail = await runtime.sendMessage<string>({ draw: "logo" });
await offscreen.closeDocument();
```

### `OffscreenReason`

enum. `chrome.offscreen.Reason`: why a plugin wants a hidden document. One of the values of `OffscreenReason`.

```ts
const OffscreenReason = {
  TESTING: "TESTING",
  AUDIO_PLAYBACK: "AUDIO_PLAYBACK",
  IFRAME_SCRIPTING: "IFRAME_SCRIPTING",
  DOM_SCRAPING: "DOM_SCRAPING",
  BLOBS: "BLOBS",
  DOM_PARSER: "DOM_PARSER",
  USER_MEDIA: "USER_MEDIA",
  DISPLAY_MEDIA: "DISPLAY_MEDIA",
  WEB_RTC: "WEB_RTC",
  CLIPBOARD: "CLIPBOARD",
  LOCAL_STORAGE: "LOCAL_STORAGE",
  WORKERS: "WORKERS",
  BATTERY_STATUS: "BATTERY_STATUS",
  MATCH_MEDIA: "MATCH_MEDIA",
  GEOLOCATION: "GEOLOCATION"
} as const;
```

### `omnibox`

const. `chrome.omnibox` as the second face of the plugin's Search Everywhere tab, which a `<name>.search.ts` entrypoint declares (its `run` may be left out).

```ts
const omnibox: {
    readonly setDefaultSuggestion: typeof setDefaultSuggestion;
    readonly onInputStarted: import("../events.js").ChromeEvent<[
    ]>;
    readonly onInputChanged: import("../events.js").ChromeEvent<[
        text: string,
        suggest: Suggest
    ]>;
    readonly onInputEntered: import("../events.js").ChromeEvent<[
        text: string
    ]>;
    readonly onInputCancelled: import("../events.js").ChromeEvent<[
    ]>;
};
```

Example:

```ts
omnibox.onInputChanged.addListener((text, suggest) => suggest([{ content: text, description: `Open ${text}` }]));
omnibox.onInputEntered.addListener(content => open(`https://example.com/?q=${content}`));
```

### `OnClickData`

interface. What `onClicked` is given, as `chrome.contextMenus.OnClickData`, with where the IDE says the user was.

```ts
interface OnClickData extends Omit<MenuClick, "id" | "selectionText"> {
  menuItemId: MenuItemId;
  parentMenuItemId?: MenuItemId;
  checked?: boolean; // For a checkbox or a radio item, what it is now.
  wasChecked?: boolean; // For a checkbox or a radio item, what it was before the click.
  selectionText?: string;
}
```

### `OnInstalledReason`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `OnShownData`

type. What `onShown` is given: where the menu opened.

```ts
type OnShownData = Omit<MenuShownPlace, "selectionText"> & {
  selectionText?: string;
};
```

### `open`

function. The web's `window.open`: opens a page in the user's browser. Resolves `null`, as the web does for a window the opener gets no handle to.

```ts
function open(url: string | URL): Promise<null>;
```

Example:

```ts
await open("https://svelte.dev/docs");
```

### `OpenFilePickerOptions`

interface. The web's `OpenFilePickerOptions`.

```ts
interface OpenFilePickerOptions extends PickerOptions {
  multiple?: boolean;
  types?: readonly FilePickerAcceptType[]; // What may be chosen; every file when left out.
}
```

### `PasswordCredential`

class. The web's `PasswordCredential`: an id (a user name, or the name of a token) and its password.

```ts
class PasswordCredential {
  readonly type: "password";
  readonly id: string;
  readonly password: string;
  constructor(data: PasswordCredentialData);
}
```

Example:

```ts
const credential = new PasswordCredential({ id: "apiToken", password: "t0ken" });
await credentials.store(credential);
```

### `PasswordCredentialData`

type. What a `PasswordCredential` is made from.

```ts
type PasswordCredentialData = {
  id: string;
  password: string;
};
```

### `PickerOptions`

interface. What every picker takes. `title`, `description` and `showHiddenFiles` are the IDE's `FileChooserDescriptor`'s.

```ts
interface PickerOptions {
  startIn?: FileSystemHandle | WellKnownDirectory; // Where the dialog opens: a handle or a folder of the user's home; the project's folder when left out.
  title?: string;
  description?: string;
  showHiddenFiles?: boolean;
}
```

### `PictureInPictureEventType`

enum. What the host reports of the floating window. One of the values of `PictureInPictureEventType`.

```ts
const PictureInPictureEventType = {
  MESSAGE: "message",
  RESIZE: "resize",
  CLOSED: "closed"
} as const;
```

### `PictureInPictureWindow`

class. The floating window, shaped as the web's `Window` as far as a plugin can reach it: its page has a DOM of its own, which hears `postMessage` as `message` events and answers with `intellijSvelte.postMessage`.

```ts
class PictureInPictureWindow extends EventTarget {
  closed: boolean;
  innerWidth: number;
  innerHeight: number;
  onmessage: ((event: MessageEvent) => void) | null;
  onresize: ((event: Event) => void) | null;
  onpagehide: ((event: Event) => void) | null;
  constructor({ width, height, release }: { width: number; height: number; release: () => void });
  static get current(): PictureInPictureWindow | null;
  postMessage(message: unknown): void;
  close(): void;
  static report({
    type,
    message,
    width,
    height
  }: {
    type: PictureInPictureEventType;
    message: unknown;
    width: number;
    height: number;
  }): void;
}
```

Example:

```ts
pip.onmessage = ({ data }) => console.error(data);
pip.postMessage({ title: "Build running" });
pip.addEventListener("pagehide", () => console.error("closed"));
```

### `PluginChange`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `PrintColorType`

enum. The `color.type` of a print ticket. One of the values of `PrintColorType`.

```ts
const PrintColorType = {
  STANDARD_COLOR: "STANDARD_COLOR",
  STANDARD_MONOCHROME: "STANDARD_MONOCHROME"
} as const;
```

### `PrintDuplexType`

enum. The `duplex.type` of a print ticket. One of the values of `PrintDuplexType`.

```ts
const PrintDuplexType = {
  NO_DUPLEX: "NO_DUPLEX",
  LONG_EDGE: "LONG_EDGE",
  SHORT_EDGE: "SHORT_EDGE"
} as const;
```

### `Printer`

type. A printer of the machine, as `chrome.printing.getPrinters` gives it.

```ts
type Printer = {
  id: string;
  name: string;
  description: string;
  uri: string;
  source: "USER" | "POLICY";
  isDefault: boolean;
  recentlyUsedRank: null;
};
```

### `PrinterSource`

enum. `chrome.printing.PrinterSource`: who added the printer. The IDE knows only the user's own. One of the values of `PrinterSource`.

```ts
const PrinterSource = {
  USER: "USER",
  POLICY: "POLICY"
} as const;
```

### `printing`

const. `chrome.printing`. A job is printed only after the user agrees in a dialog. A page prints itself with `window.print()`.

```ts
const printing: {
    getPrinters(): Promise<{
        id: string;
        name: string;
        description: string;
        uri: string;
        source: "POLICY" | "USER";
        isDefault: boolean;
        recentlyUsedRank: null;
    }[]>;
    submitJob({ job: { printerId, title, ticket, contentType, document } }: SubmitJobRequest): Promise<{
        status: "OK" | "USER_REJECTED";
        jobId: string | undefined;
    }>;
};
```

Example:

```ts
const [printer] = await printing.getPrinters();
await printing.submitJob({
  job: { printerId: printer.id, title: "Chart", contentType: "image/png", document: chart }
});
```

### `PrintJobStatus`

enum. `chrome.printing.SubmitJobStatus`. One of the values of `PrintJobStatus`.

```ts
const PrintJobStatus = {
  OK: "OK",
  USER_REJECTED: "USER_REJECTED"
} as const;
```

### `PrintOrientationType`

enum. The `page_orientation.type` of a print ticket. One of the values of `PrintOrientationType`.

```ts
const PrintOrientationType = {
  PORTRAIT: "PORTRAIT",
  LANDSCAPE: "LANDSCAPE"
} as const;
```

### `PrintTicket`

interface. The part of a Cloud Job Ticket this host honours.

```ts
interface PrintTicket {
  version?: "1.0";
  print: {
    readonly copies?: { readonly copies: number };
    readonly color?: { readonly type: PrintColorType };
    readonly duplex?: { readonly type: PrintDuplexType };
    readonly page_orientation?: { readonly type: PrintOrientationType };
    readonly media_size?: { readonly width_microns: number; readonly height_microns: number };
    readonly collate?: { readonly collate: boolean };
  };
}
```

### `projectStorage`

const. What the web has no word for: storage that belongs to the open project.

```ts
const projectStorage: Storage;
```

Example:

```ts
const filter = projectStorage.getItem("filter") ?? "all";
```

### `prompt`

function. The web's `prompt`; resolves with the text, or `null` when cancelled.

```ts
function prompt(message: string, initialValue?: string): Promise<string | null>;
```

Example:

```ts
const name = await prompt("Name", "todo");
```

### `proxy`

const. `chrome.proxy`, read only: the proxy of the IDE's HTTP settings, for a plugin that makes its own connections. Passwords stay in the IDE.

```ts
const proxy: {
    settings: {
        get(_details?: Record<never, never>): Promise<{
            value: ProxyConfig;
            levelOfControl: "not_controllable";
        }>;
    };
};
```

Example:

```ts
const { value } = await proxy.settings.get({});
if (value.mode === ProxyMode.FIXED_SERVERS) console.error(value.rules?.singleProxy.host);
```

### `ProxyConfig`

interface. A proxy setting in Chrome's shape.

```ts
interface ProxyConfig {
  mode: ProxyMode;
  pacScript?: { url: string };
  rules?: { singleProxy: { scheme: ProxyScheme; host: string; port: number }; bypassList: string[] };
}
```

### `ProxyMode`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `ProxyScheme`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `queryLocalFonts`

function. The web's `queryLocalFonts`: the fonts installed on the machine, as the IDE's Java runtime lists them.

```ts
function queryLocalFonts({ postscriptNames }?: FontQueryOptions): Promise<FontData[]>;
```

Example:

```ts
const fonts = await queryLocalFonts();
const hasFiraCode = fonts.some(({ family }) => family === "Fira Code");
```

### `RecorderMimeType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `RecordingState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `removeEventListener`

function. Takes a listener of the global scope away.

```ts
function removeEventListener(type: GlobalEventType, listener: GlobalListener): void;
```

Example:

```ts
removeEventListener("pagehide", onPageHide);
```

### `runtime`

const. `chrome.runtime`: the plugin itself. `getURL` answers a `file:` URL, which `<WebView src>`, `<Icon src>` and `action.setIcon` take; `node:url`'s `fileURLToPath` gives the path a process takes.

```ts
const runtime: {
    readonly id: string;
    getManifest(): {
        name: string;
        version: string;
        description: string;
    };
    getURL(path: string): string;
    openOptionsPage(): Promise<void>;
    setUninstallURL(url: string): Promise<void>;
    sendMessage: typeof sendMessage;
    onMessage: {
        addListener(listener: import("../offscreen/messaging.js").MessageListener): void;
        removeListener(listener: import("../offscreen/messaging.js").MessageListener): void;
        hasListener: (listener: import("../offscreen/messaging.js").MessageListener) => boolean;
        hasListeners: () => boolean;
    };
    onInstalled: import("../events.ts").ChromeEvent<[
        details: import("./lifecycle.ts").InstalledDetails
    ]>;
    onStartup: import("../events.ts").ChromeEvent<[
    ]>;
    onSuspend: import("../events.ts").ChromeEvent<[
    ]>;
};
```

Example:

```ts
const page = runtime.getURL("page/index.html");
const { version } = runtime.getManifest();
```

### `SaveFilePickerOptions`

interface. The web's `SaveFilePickerOptions`.

```ts
interface SaveFilePickerOptions extends PickerOptions {
  suggestedName?: string;
  types?: readonly FilePickerAcceptType[];
}
```

### `search`

const. `chrome.search` over Search Everywhere and Find in Files.

```ts
const search: {
    readonly query: typeof query;
};
```

Example:

```ts
await search.query({ text: "TODO" });
```

### `SearchView`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Session`

interface. A file closed since the plugin's IDE project opened, as `chrome.sessions.Session`.

```ts
interface Session {
  lastModified: number; // When it was closed, in seconds since the epoch.
  tab: { sessionId: string; url: string; title: string };
}
```

### `sessions`

const. `chrome.sessions` over closed editor files.

```ts
const sessions: {
    MAX_SESSION_RESULTS: number;
    getRecentlyClosed(filter?: z.input<typeof filterSchema>): Promise<Session[]>;
    restore(sessionId?: string): Promise<Session>;
    onChanged: import("../../events.js").ChromeEvent<[
    ]>;
};
```

Example:

```ts
const [latest] = await sessions.getRecentlyClosed({ maxResults: 1 });
await sessions.restore(latest?.tab.sessionId);
sessions.onChanged.addListener(() => console.error("closed files changed"));
```

### `sessionStorage`

const. The web's `sessionStorage`: gone when the IDE closes the project.

```ts
const sessionStorage: Storage;
```

Example:

```ts
sessionStorage.setItem("lastRun", String(Date.now()));
```

### `setAppBadge`

function. Puts a number on the IDE's icon, or a dot without one; `0` takes it away. Where the system draws no text badge, nothing shows.

```ts
function setAppBadge(contents?: number): Promise<void>;
```

Example:

```ts
await setAppBadge(3);
```

### `showDirectoryPicker`

function. The web's `showDirectoryPicker`, as the IDE's folder chooser.

```ts
function showDirectoryPicker(options?: PickerOptions): Promise<FileSystemDirectoryHandle>;
```

Example:

```ts
const folder = await showDirectoryPicker({ startIn: "documents" });
```

### `showOpenFilePicker`

function. The web's `showOpenFilePicker`, as the IDE's file chooser.

```ts
function showOpenFilePicker({
  multiple,
  ...options
}?: OpenFilePickerOptions): Promise<readonly [FileSystemFileHandle, ...FileSystemFileHandle[]]>;
```

Example:

```ts
const [handle] = await showOpenFilePicker({ types: [{ accept: { "application/json": ".json" } }] });
```

### `showSaveFilePicker`

function. The web's `showSaveFilePicker`, as the IDE's save dialog. A new file is created empty, as in a browser.

```ts
function showSaveFilePicker(options?: SaveFilePickerOptions): Promise<FileSystemFileHandle>;
```

Example:

```ts
const handle = await showSaveFilePicker({ suggestedName: "report.txt" });
```

### `sidePanel`

const. `chrome.sidePanel` over the IDE's tool windows.

```ts
const sidePanel: {
    readonly open: typeof open;
    readonly close: typeof close;
    readonly setOptions: typeof setOptions;
    readonly getOptions: typeof getOptions;
};
```

Example:

```ts
await sidePanel.open({ id: "Chat" });
```

### `SidePanelTarget`

interface. Which side panel: a tool window of the plugin (or of the IDE), in one project window.

```ts
interface SidePanelTarget {
  id: string; // The tool window's id: its `title`, or the name of its file when it has none.
  windowId?: number; // The project window, as `windows` numbers it; the plugin's own when left out.
}
```

### `speechSynthesis`

const. The web's `speechSynthesis`.

```ts
const speechSynthesis: SpeechSynthesis;
```

Example:

```ts
speechSynthesis.speak(new SpeechSynthesisUtterance("Tests passed"));
speechSynthesis.cancel();
```

### `SpeechSynthesisErrorCode`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `SpeechSynthesisErrorEvent`

class. The web's `SpeechSynthesisErrorEvent`.

```ts
class SpeechSynthesisErrorEvent extends SpeechSynthesisEvent {
  readonly error: SpeechSynthesisErrorCode;
  constructor({ utterance, error }: { utterance: SpeechSynthesisUtterance; error: SpeechSynthesisErrorCode });
}
```

### `SpeechSynthesisEvent`

class. The web's `SpeechSynthesisEvent`.

```ts
class SpeechSynthesisEvent extends Event {
  readonly utterance: SpeechSynthesisUtterance;
  constructor({ type, utterance }: { type: string; utterance: SpeechSynthesisUtterance });
}
```

### `SpeechSynthesisUtterance`

class. The web's `SpeechSynthesisUtterance`: what to say and how. There are no `boundary` or `mark` events.

```ts
class SpeechSynthesisUtterance extends EventTarget {
  text: string;
  lang: string;
  voice: SpeechSynthesisVoice | null;
  volume: number;
  rate: number;
  pitch: number;
  onstart: ((event: SpeechSynthesisEvent) => void) | null;
  onend: ((event: SpeechSynthesisEvent) => void) | null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null;
  onpause: ((event: SpeechSynthesisEvent) => void) | null;
  onresume: ((event: SpeechSynthesisEvent) => void) | null;
  constructor(text?: string);
}
```

Example:

```ts
const utterance = new SpeechSynthesisUtterance("Build finished");
utterance.rate = 1.2;
speechSynthesis.speak(utterance);
```

### `SpeechSynthesisVoice`

interface. The web's `SpeechSynthesisVoice`: a voice the system has installed.

```ts
interface SpeechSynthesisVoice {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}
```

### `storage`

const. `chrome.storage`: `local` (every project), `sync` (every project, and the user's other machines through the IDE's Settings Sync), `session` (until the project closes) and `project` (the open project, which Chrome has no word for). The same entries as `localStorage`, `syncStorage`, `sessionStorage` and `projectStorage`, as JSON values.

```ts
const storage: {
    readonly local: StorageArea;
    readonly session: StorageArea;
    readonly project: StorageArea;
    readonly sync: StorageArea;
    readonly onChanged: ChromeEvent<[
        changes: Readonly<Record<string, StorageChange>>,
        areaName: StorageAreaName
    ]>;
};
```

Example:

```ts
await storage.local.set({ filter: { isOpen: true } });
const { filter } = await storage.local.get("filter");
storage.onChanged.addListener((changes, areaName) => console.error(areaName, changes));
```

### `Storage`

class. The web's `Storage`: synchronous `getItem`, `setItem`, `removeItem`, `clear`, `key` and `length`, over a copy held in memory. A persistent area is read from the IDE once, before any component mounts, and every change is written back in the background.

```ts
class Storage {
  constructor(scope: StorageScope);
  get length(): number;
  key(iKey: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
  update(items: StorageWrites): void;
  onChange(listener: StorageListener): () => void;
  onExternalChange(listener: () => void): () => void;
  receive(stored: string): void;
  load(): Promise<void>;
}
```

### `StorageArea`

interface. One area of `storage`, with the members of `chrome.storage.StorageArea`. Values are kept as JSON.

```ts
interface StorageArea {
  get: (keys?: StorageKeys) => Promise<Record<string, unknown>>;
  getKeys: () => Promise<string[]>;
  getBytesInUse: (keys?: string | readonly string[] | null) => Promise<number>;
  set: (items: Readonly<Record<string, unknown>>) => Promise<void>;
  remove: (keys: string | readonly string[]) => Promise<void>;
  clear: () => Promise<void>;
  onChanged: ChromeEvent<[changes: StorageChanges]>;
}
```

### `StorageAreaName`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `StorageChange`

interface. What changed under one key, as `chrome.storage.StorageChange`.

```ts
interface StorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}
```

### `StorageChanges`

type. The changes of one write, by key.

```ts
type StorageChanges = Readonly<Record<string, StorageChange>>;
```

### `StorageItemChange`

interface. What changed under one key of a `Storage`; a side is left out where the key was not there.

```ts
interface StorageItemChange {
  oldValue?: string;
  newValue?: string;
}
```

### `StorageKeys`

type. Which keys to read: one, several, an object of defaults, or everything.

```ts
type StorageKeys = string | readonly string[] | Readonly<Record<string, unknown>> | null;
```

### `StorageListener`

type. Hears the keys of a `Storage` that changed.

```ts
type StorageListener = (changes: Readonly<Record<string, StorageItemChange>>) => void;
```

### `storageManager`

const. `navigator.storage`. The data stays until something deletes it, so `persist` and `persisted` are always true.

```ts
const storageManager: {
    estimate(): Promise<{
        usage: number;
        quota: number;
    }>;
    getDirectory(): Promise<FileSystemDirectoryHandle>;
    persist(): Promise<boolean>;
    persisted(): Promise<boolean>;
};
```

Example:

```ts
const root = await storageManager.getDirectory();
const file = await root.getFileHandle("state.json", { create: true });
```

### `StorageScope`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `SubmitJobRequest`

interface. What `chrome.printing.submitJob` takes.

```ts
interface SubmitJobRequest {
  job: {
    readonly printerId: string;
    readonly title: string;
    readonly ticket?: PrintTicket;
    readonly contentType: string;
    readonly document: Blob;
  };
}
```

### `SuggestResult`

interface. A suggestion for what the user typed: `content` is what `onInputEntered` gets when it is chosen.

```ts
interface SuggestResult {
  content: string;
  description: string; // The text shown; Chrome's `<match>`, `<dim>` and `<url>` markup is shown as plain text.
}
```

### `syncStorage`

const. What `chrome.storage.sync` keeps: every project's, and carried to the user's other machines by the IDE's Settings Sync.

```ts
const syncStorage: Storage;
```

Example:

```ts
syncStorage.setItem("accent", "teal");
```

### `Tab`

interface. A file open in a window, as `chrome.tabs.Tab`; `path` and `fileType` are the IDE's own.

```ts
interface Tab extends HostTab {
  windowId: number;
}
```

### `TabChangeInfo`

type. What `tabs.onUpdated` says changed.

```ts
type TabChangeInfo = Partial<Pick<Tab, "pinned" | "title" | "url">>;
```

### `TabCreateProperties`

type. What `tabs.create` takes: `url` is a file's path or `file:` URI.

```ts
type TabCreateProperties = {
  url: string;
  active?: boolean;
  pinned?: boolean;
  windowId?: number;
};
```

### `TabQueryInfo`

type. What `tabs.query` matches; `url` and `title` take `*` patterns.

```ts
type TabQueryInfo = {
  active?: boolean;
  pinned?: boolean;
  currentWindow?: boolean;
  lastFocusedWindow?: boolean;
  windowId?: number;
  index?: number;
  title?: string;
  url?: string | string[];
};
```

### `tabs`

const. `chrome.tabs`: the files open in the editors of the IDE's project windows.

```ts
const tabs: {
    TAB_ID_NONE: number;
    query: typeof query;
    get: typeof get;
    create: typeof create;
    update: typeof update;
    remove: typeof remove;
    reload: typeof reload;
    onCreated: import("../events.ts").ChromeEvent<[
        tab: Tab
    ]>;
    onActivated: import("../events.ts").ChromeEvent<[
        activeInfo: {
            tabId: number;
            windowId: number;
        }
    ]>;
    onUpdated: import("../events.ts").ChromeEvent<[
        tabId: number,
        changeInfo: Partial<Pick<Tab, "pinned" | "title" | "url">>,
        tab: Tab
    ]>;
    onRemoved: import("../events.ts").ChromeEvent<[
        tabId: number,
        removeInfo: {
            windowId: number;
            isWindowClosing: boolean;
        }
    ]>;
};
```

Example:

```ts
tabs.onActivated.addListener(({ tabId }) => console.error(tabId));
```

### `TabUpdateProperties`

type. What `tabs.update` can change.

```ts
type TabUpdateProperties = {
  active?: boolean;
  pinned?: boolean;
};
```

### `topSites`

const. `chrome.topSites` over the IDE's recent projects, without the open one.

```ts
const topSites: {
    get(): Promise<MostVisitedURL[]>;
};
```

Example:

```ts
const projects = await topSites.get();
console.error(projects.map(({ title }) => title));
```

### `UnknownCommandError`

class. What naming one of the plugin's own commands throws when it has no such action entrypoint.

```ts
class UnknownCommandError extends Error {
  readonly name: string;
  constructor(name: string);
}
```

### `UpdateProperties`

interface. What changes an item, as `chrome.contextMenus.update` takes it; a part left out keeps what it had.

```ts
interface UpdateProperties {
  title?: string; // What the menu shows; a separator has none.
  type?: ItemType;
  checked?: boolean; // Whether a checkbox or a radio item is checked.
  contexts?: readonly ContextType[]; // Where the item shows; when it and `groups` are left out, where its parent does, else the editor.
  groups?: readonly string[]; // Action groups of the IDE the item shows in besides `contexts`: an `ActionGroup` (`"ToolsMenu"`) or any other group's id. With `onShown` this is a computed action group.
  icon?: string; // An `AllIcons` name or the path of an image file.
  enabled?: boolean;
  visible?: boolean;
  parentId?: MenuItemId; // The item this one is in a submenu of.
}
```

### `userAgentData`

const. `navigator.userAgentData`: the system and processor the IDE runs on.

```ts
const userAgentData: {
    brands: never[];
    mobile: boolean;
    platform: UserAgentPlatform;
    getHighEntropyValues(hints: readonly ("architecture" | "bitness")[]): Promise<{
        brands: never[];
        mobile: boolean;
        platform: UserAgentPlatform;
        architecture?: CpuArchitecture;
        bitness?: string;
    }>;
};
```

Example:

```ts
const { platform } = userAgentData;
const { architecture, bitness } = await userAgentData.getHighEntropyValues(["architecture", "bitness"]);
```

### `UserAgentPlatform`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `UserIdleState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `VideoFrame`

class. The web's `VideoFrame` of a camera picture, with the host's extra `data` (the RGBA bytes, shared).

```ts
class VideoFrame {
  readonly format = "RGBA";
  readonly codedWidth: number;
  readonly codedHeight: number;
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly timestamp: number;
  readonly data: Uint8Array<ArrayBuffer>;
  constructor({ data, width, height, timestamp }: VideoChunk);
  allocationSize(): number;
  copyTo(destination: ArrayBufferView): void;
  close(): void;
}
```

### `VideoTrackConstraints`

interface. The video constraints this host honours.

```ts
interface VideoTrackConstraints {
  deviceId?: Constraint<string>;
  width?: Constraint<number>; // Pixels across; the camera gives the nearest size it has.
  height?: Constraint<number>; // Pixels down.
}
```

### `wakeLock`

const. `navigator.wakeLock`. The lock ends with `release()`, when the plugin stops or with the app's process.

```ts
const wakeLock: {
    request(type?: WakeLockType): Promise<WakeLockSentinel>;
};
```

Example:

```ts
const sentinel = await wakeLock.request("screen");
```

### `WakeLockSentinel`

class. The web's `WakeLockSentinel`: `release()` lets the display sleep again, and the `release` event says it may.

```ts
class WakeLockSentinel extends EventTarget {
  readonly type: WakeLockType;
  released: boolean;
  onrelease: ((event: Event) => void) | null;
  constructor(end: () => void);
  release(): Promise<void>;
  settle(): void;
}
```

Example:

```ts
const sentinel = await wakeLock.request();
await sentinel.release();
```

### `WakeLockType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `WellKnownDirectory`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Window`

interface. An open project, as `chrome.windows.Window`; `name` and `basePath` are the project's.

```ts
interface Window extends Omit<HostWindow, "tabs"> {
  type: typeof WindowType.NORMAL;
  tabs?: Tab[]; // Only when asked for with `populate`.
}
```

### `WindowCreateData`

type. What `windows.create` takes: `url` is a project folder's path or `file:` URI.

```ts
type WindowCreateData = {
  url: string;
};
```

### `WindowQueryOptions`

interface. Whether `windows.get` and its siblings also give each window's tabs.

```ts
interface WindowQueryOptions {
  populate?: boolean | undefined;
}
```

### `windows`

const. `chrome.windows`: one window per open project.

```ts
const windows: {
    WINDOW_ID_NONE: number;
    WINDOW_ID_CURRENT: number;
    get: typeof get;
    getAll: typeof getAll;
    getCurrent: typeof getCurrent;
    getLastFocused: typeof getLastFocused;
    create: typeof create;
    update: typeof update;
    remove: typeof remove;
    onCreated: import("../events.ts").ChromeEvent<[
        window: import("./types.ts").Window
    ]>;
    onRemoved: import("../events.ts").ChromeEvent<[
        windowId: number
    ]>;
    onFocusChanged: import("../events.ts").ChromeEvent<[
        windowId: number
    ]>;
};
```

Example:

```ts
windows.onFocusChanged.addListener(windowId => console.error(windowId));
```

### `WindowState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `WindowType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `WindowUpdateInfo`

type. What `windows.update` can change.

```ts
type WindowUpdateInfo = {
  focused?: boolean;
  state?: "normal" | "minimized" | "maximized";
  left?: number;
  top?: number;
  width?: number;
  height?: number;
};
```

### `Worker`

class. The web's dedicated `Worker`. The script is a module named by a `file:` URL; inside it, `self`, `postMessage`, `onmessage`, `addEventListener` and `close` work as in a browser. It is terminated when the plugin stops.

```ts
class Worker extends EventTarget {
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  constructor(scriptURL: string | URL, { name }?: WorkerOptions);
  postMessage(message: unknown, transfer?: readonly ArrayBuffer[]): void;
  terminate(): void;
  get isTerminated(): boolean;
}
```

Example:

```ts
const worker = new Worker(new URL("./count.js", import.meta.url));
worker.onmessage = ({ data }) => console.error(data);
worker.postMessage("start");
```

### `WorkerOptions`

interface. What `new Worker` takes.

```ts
interface WorkerOptions {
  name?: string;
}
```

### `WriteCommandType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

## Reference `intellij-svelte/web-apis/devices`

### `bluetooth`

const. The web's `navigator.bluetooth`.

```ts
const bluetooth: Bluetooth;
```

### `BluetoothCharacteristicProperties`

class. The web's `BluetoothCharacteristicProperties`.

```ts
class BluetoothCharacteristicProperties {
  readonly broadcast: boolean;
  readonly read: boolean;
  readonly writeWithoutResponse: boolean;
  readonly write: boolean;
  readonly notify: boolean;
  readonly indicate: boolean;
  readonly authenticatedSignedWrites: boolean;
  readonly reliableWrite = false;
  readonly writableAuxiliaries = false;
  constructor(bits: number);
}
```

### `BluetoothDevice`

class. The web's `BluetoothDevice`: what `requestDevice` gives. It stays out of reach (its `gatt` cannot read any service) until `gatt.connect()`, and only for the services `requestDevice` named.

```ts
class BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name: string | undefined;
  readonly gatt: BluetoothRemoteGATTServer;
  ongattserverdisconnected: ((event: Event) => void) | null;
  constructor({ advertisement, allowed }: { advertisement: BluetoothAdvertisement; allowed: ReadonlySet<string> });
  dispatchEvent(event: Event): boolean;
}
```

Example:

```ts
const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
device.addEventListener("gattserverdisconnected", () => console.log("gone"));
```

### `BluetoothLEScanFilter`

interface. The web's `BluetoothLEScanFilter`.

```ts
interface BluetoothLEScanFilter {
  services?: readonly BluetoothServiceUUID[];
  name?: string;
  namePrefix?: string;
}
```

### `BluetoothRemoteGATTCharacteristic`

class. The web's `BluetoothRemoteGATTCharacteristic`: a value of a service to read, write and watch.

```ts
class BluetoothRemoteGATTCharacteristic extends EventTarget {
  readonly uuid: string;
  readonly service: BluetoothRemoteGATTService;
  readonly properties: BluetoothCharacteristicProperties;
  value: DataView | null;
  oncharacteristicvaluechanged: ((event: Event) => void) | null;
  constructor({
    uuid,
    service,
    properties,
    connection
  }: {
    uuid: string;
    service: BluetoothRemoteGATTService;
    properties: number;
    connection: Connection;
  });
  readValue(): Promise<DataView<ArrayBufferLike>>;
  writeValueWithResponse(value: BufferSource): Promise<void>;
  writeValueWithoutResponse(value: BufferSource): Promise<void>;
  writeValue(value: BufferSource): Promise<void>;
  startNotifications(): Promise<this>;
  stopNotifications(): Promise<this>;
}
```

Example:

```ts
const level = await characteristic.readValue();
console.log(level.getUint8(0));
```

### `BluetoothRemoteGATTServer`

class. The web's `BluetoothRemoteGATTServer`: the connection to a device. `disconnect()` releases it.

```ts
class BluetoothRemoteGATTServer {
  readonly device: BluetoothDevice;
  constructor({ device, id, allowed }: { device: BluetoothDevice; id: string; allowed: ReadonlySet<string> });
  get connected(): boolean;
  connect(): Promise<this>;
  disconnect(): void;
  getPrimaryServices(uuid?: BluetoothServiceUUID): Promise<BluetoothRemoteGATTService[]>;
  getPrimaryService(uuid: BluetoothServiceUUID): Promise<BluetoothRemoteGATTService>;
}
```

Example:

```ts
const server = await device.gatt.connect();
const services = await server.getPrimaryServices();
```

### `BluetoothRemoteGATTService`

class. The web's `BluetoothRemoteGATTService`.

```ts
class BluetoothRemoteGATTService {
  readonly uuid: string;
  readonly isPrimary = true;
  readonly device: BluetoothDevice;
  constructor({ uuid, device, connection }: { uuid: string; device: BluetoothDevice; connection: Connection });
  getCharacteristics(uuid?: BluetoothServiceUUID): Promise<BluetoothRemoteGATTCharacteristic[]>;
  getCharacteristic(uuid: BluetoothServiceUUID): Promise<BluetoothRemoteGATTCharacteristic>;
}
```

Example:

```ts
const heart = await server.getPrimaryService("heart_rate");
const measurement = await heart.getCharacteristic("heart_rate_measurement");
```

### `BluetoothServiceUUID`

type. A UUID as the web takes it: a 16 or 32 bit number, a full UUID, or a name of the assigned numbers.

```ts
type BluetoothServiceUUID = number | string;
```

### `BluetoothUUID`

const. The web's `BluetoothUUID`: turns the short forms of UUIDs into the full ones the device speaks.

```ts
const BluetoothUUID: {
    canonicalUUID(alias: number): string;
    getService(name: BluetoothServiceUUID): string;
    getCharacteristic(name: BluetoothServiceUUID): string;
};
```

Example:

```ts
BluetoothUUID.getService("heart_rate"); // "0000180d-0000-1000-8000-00805f9b34fb"
```

### `DeviceErrorName`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `enableCameras`

function. Lets `navigator.mediaDevices` list and open the machine's cameras: `enumerateDevices()` then shows `videoinput`, and `getUserMedia({ video })` asks the user, then gives a video track that `ImageCapture`, `MediaStreamTrackProcessor` and `MediaRecorder` read. Call it once, early; calling it again changes nothing. Only Windows has a camera backend so far: elsewhere there are no cameras and `getUserMedia({ video })` rejects.

```ts
function enableCameras(): void;
```

Example:

```ts
import { enableCameras } from "intellij-svelte/web-apis/devices";
enableCameras();
const stream = await navigator.mediaDevices.getUserMedia({ video: true });
```

### `FlowControlType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Gamepad`

type. The web's `Gamepad`: a snapshot, read again for the next state.

```ts
type Gamepad = ReturnType<typeof gamepad>;
```

### `GamepadEvent`

class. The web's `GamepadEvent`.

```ts
class GamepadEvent extends Event {
  readonly gamepad: Gamepad;
  constructor(
    type: string,
    {
      gamepad: changed
    }: {
      gamepad: Gamepad;
    }
  );
}
```

### `gamepadEvents`

const. Where `gamepadconnected` and `gamepaddisconnected` are heard, which a page hears on `window`.

```ts
const gamepadEvents: HeldEventTarget;
```

Example:

```ts
gamepadEvents.addEventListener("gamepadconnected", event => console.log(event));
```

### `GamepadMappingType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `geolocation`

const. The web's `navigator.geolocation`.

```ts
const geolocation: Geolocation;
```

Example:

```ts
geolocation.getCurrentPosition(({ coords }) => console.log(coords.latitude));
```

### `GeolocationPosition`

type. The web's `GeolocationPosition`.

```ts
type GeolocationPosition = ReturnType<typeof toPosition>;
```

### `GeolocationPositionError`

class. The web's `GeolocationPositionError`.

```ts
class GeolocationPositionError extends Error {
  static readonly PERMISSION_DENIED = 1;
  static readonly POSITION_UNAVAILABLE = 2;
  static readonly TIMEOUT = 3;
  readonly code: number;
  constructor({ code, message }: { code: number; message: string });
}
```

### `getGamepads`

function. The web's `navigator.getGamepads`, in the standard mapping; read it on a timer, as a page does each frame.

```ts
function getGamepads(): ({
  index: number;
  id: string;
  axes: number[];
  buttons: {
    pressed: boolean;
    touched: boolean;
    value: number;
  }[];
  connected: boolean;
  mapping: "standard";
  timestamp: number;
} | null)[];
```

Example:

```ts
const [pad] = getGamepads();
console.log(pad?.buttons[0]?.pressed);
```

### `hid`

const. The web's `navigator.hid`.

```ts
const hid: HID;
```

Example:

```ts
const [device] = await hid.requestDevice({ filters: [{ usagePage: 0xff00 }] });
await device?.open();
```

### `HIDConnectionEvent`

class. The web's `HIDConnectionEvent`.

```ts
class HIDConnectionEvent extends Event {
  readonly device: HIDDevice;
  constructor(
    type: string,
    {
      device
    }: {
      device: HIDDevice;
    }
  );
}
```

### `HIDDevice`

class. The web's `HIDDevice`: one top-level collection, as the platforms list them, without its report descriptions.

```ts
class HIDDevice extends HeldEventTarget {
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly collections: readonly HIDCollection[];
  constructor({ entry, forget }: { entry: HidEntry; forget: () => void });
  get opened(): boolean;
  get oninputreport(): ((event: Event) => void) | null;
  set oninputreport(handler: ((event: Event) => void) | null);
  open(): Promise<void>;
  close(): Promise<void>;
  forget(): Promise<void>;
  sendReport(reportId: number, data: Uint8Array): Promise<void>;
  sendFeatureReport(reportId: number, data: Uint8Array): Promise<void>;
  receiveFeatureReport(reportId: number): Promise<DataView<ArrayBufferLike>>;
}
```

Example:

```ts
await device.open();
device.addEventListener("inputreport", event => console.log(event));
```

### `HIDDeviceFilter`

interface. The web's `HIDDeviceFilter`.

```ts
interface HIDDeviceFilter {
  vendorId?: number;
  productId?: number;
  usagePage?: number;
  usage?: number;
}
```

### `HIDInputReportEvent`

class. The web's `HIDInputReportEvent`.

```ts
class HIDInputReportEvent extends Event {
  readonly device: HIDDevice;
  readonly reportId: number;
  readonly data: DataView;
  constructor({ device, reportId, data }: { device: HIDDevice; reportId: number; data: DataView });
}
```

### `MIDIAccess`

class. The web's `MIDIAccess`.

```ts
class MIDIAccess extends HeldEventTarget {
  readonly inputs: Map<string, MIDIInput>;
  readonly outputs: Map<string, MIDIOutput>;
  readonly sysexEnabled: boolean;
  constructor({ sysexEnabled }: { sysexEnabled: boolean });
  get onstatechange(): ((event: Event) => void) | null;
  set onstatechange(handler: ((event: Event) => void) | null);
}
```

Example:

```ts
const access = await requestMIDIAccess();
for (const input of access.inputs.values()) console.log(input.name);
```

### `MIDIConnectionEvent`

class. The web's `MIDIConnectionEvent`.

```ts
class MIDIConnectionEvent extends Event {
  readonly port: MIDIInput | MIDIOutput;
  constructor(port: MIDIInput | MIDIOutput);
}
```

### `MIDIInput`

class. The web's `MIDIInput`; a listener of `midimessage` opens it.

```ts
class MIDIInput extends MIDIPort {
  readonly type: "input";
  get onmidimessage(): ((event: Event) => void) | null;
  set onmidimessage(handler: ((event: Event) => void) | null);
  addEventListener(...args: Parameters<EventTarget["addEventListener"]>): void;
  protected openNative(): () => void;
}
```

Example:

```ts
input.onmidimessage = event => console.log(event);
```

### `MIDIMessageEvent`

class. The web's `MIDIMessageEvent`.

```ts
class MIDIMessageEvent extends Event {
  readonly data: Uint8Array;
  constructor(data: Uint8Array);
}
```

### `MIDIOutput`

class. The web's `MIDIOutput`.

```ts
class MIDIOutput extends MIDIPort {
  readonly type: "output";
  send(data: Iterable<number>, timestamp?: number): void;
  clear(): void;
  protected openNative(): () => void;
}
```

Example:

```ts
output.send([0x90, 60, 127]);
```

### `MIDIPortConnectionState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `MIDIPortDeviceState`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `MIDIPortType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `ParityType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `PositionOptions`

interface. The web's `PositionOptions`; `maximumAge` is the platform's.

```ts
interface PositionOptions {
  enableHighAccuracy?: boolean;
  timeout?: number;
}
```

### `RequestDeviceOptions`

type. The web's `RequestDeviceOptions`: filters, or `acceptAllDevices`.

```ts
type RequestDeviceOptions =
  | {
      readonly filters: readonly BluetoothLEScanFilter[];
      readonly optionalServices?: readonly BluetoothServiceUUID[];
      readonly acceptAllDevices?: false;
    }
  | {
      readonly acceptAllDevices: true;
      readonly optionalServices?: readonly BluetoothServiceUUID[];
      readonly filters?: undefined;
    };
```

### `requestMIDIAccess`

function. The web's `navigator.requestMIDIAccess`. System exclusive messages need the user's consent.

```ts
function requestMIDIAccess({ sysex }?: { readonly sysex?: boolean }): Promise<MIDIAccess>;
```

Example:

```ts
const access = await requestMIDIAccess();
```

### `serial`

const. The web's `navigator.serial`.

```ts
const serial: Serial;
```

Example:

```ts
const port = await serial.requestPort({ filters: [{ usbVendorId: 0x2341 }] });
await port.open({ baudRate: 9600 });
```

### `SerialOptions`

interface. The web's `SerialOptions`; the buffer is the platform's.

```ts
interface SerialOptions {
  baudRate: number;
  dataBits?: 7 | 8;
  stopBits?: 1 | 2;
  parity?: ParityType;
  flowControl?: FlowControlType;
}
```

### `SerialOutputSignals`

interface. The web's `SerialOutputSignals`.

```ts
interface SerialOutputSignals {
  dataTerminalReady?: boolean;
  requestToSend?: boolean;
  break?: boolean;
}
```

### `SerialPort`

class. The web's `SerialPort`.

```ts
class SerialPort extends HeldEventTarget {
  constructor({ entry, forget }: { entry: PortEntry; forget: () => void });
  get readable(): ReadableStream<Uint8Array<ArrayBufferLike>> | null;
  get writable(): WritableStream<Uint8Array<ArrayBufferLike>> | null;
  getInfo(): {
    usbVendorId: number | undefined;
    usbProductId: number | undefined;
  };
  open({ baudRate, dataBits, stopBits, parity, flowControl }: SerialOptions): Promise<void>;
  setSignals({ dataTerminalReady, requestToSend, break: isBreak }: SerialOutputSignals): Promise<void>;
  getSignals(): Promise<{
    dataCarrierDetect: boolean;
    clearToSend: boolean;
    ringIndicator: boolean;
    dataSetReady: boolean;
  }>;
  close(): Promise<void>;
  forget(): Promise<void>;
}
```

Example:

```ts
await port.open({ baudRate: 115_200 });
for await (const chunk of port.readable ?? []) console.log(chunk);
```

### `SerialPortFilter`

interface. The web's `SerialPortFilter`.

```ts
interface SerialPortFilter {
  usbVendorId?: number;
  usbProductId?: number;
}
```

### `usb`

const. The web's `navigator.usb`.

```ts
const usb: USB;
```

Example:

```ts
const device = await usb.requestDevice({ filters: [{ vendorId: 0x2341 }] });
await device.open();
```

### `USBConnectionEvent`

class. The web's `USBConnectionEvent`.

```ts
class USBConnectionEvent extends Event {
  readonly device: USBDevice;
  constructor(
    type: string,
    {
      device
    }: {
      device: USBDevice;
    }
  );
}
```

### `USBControlTransferParameters`

interface. The web's `USBControlTransferParameters`.

```ts
interface USBControlTransferParameters {
  requestType: USBRequestType;
  recipient: USBRecipient;
  request: number;
  value: number;
  index: number;
}
```

### `USBDevice`

class. The web's `USBDevice`, without its descriptor tree. A stalled endpoint rejects with `NetworkError`.

```ts
class USBDevice {
  readonly vendorId: number;
  readonly productId: number;
  readonly deviceClass: number;
  readonly deviceSubclass: number;
  readonly deviceProtocol: number;
  readonly manufacturerName: string | undefined;
  readonly productName: string | undefined;
  readonly serialNumber: string | undefined;
  constructor({ entry, forget }: { entry: UsbEntry; forget: () => void });
  get opened(): boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  forget(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  releaseInterface(interfaceNumber: number): Promise<void>;
  selectAlternateInterface(interfaceNumber: number, alternateSetting: number): Promise<void>;
  controlTransferIn(
    setup: USBControlTransferParameters,
    length: number
  ): Promise<{
    data: DataView<ArrayBufferLike>;
    status: "ok";
  }>;
  controlTransferOut(
    setup: USBControlTransferParameters,
    data?: Uint8Array
  ): Promise<{
    bytesWritten: number;
    status: "ok";
  }>;
  transferIn(
    endpointNumber: number,
    length: number
  ): Promise<{
    data: DataView<ArrayBufferLike>;
    status: "ok";
  }>;
  transferOut(
    endpointNumber: number,
    data: Uint8Array
  ): Promise<{
    bytesWritten: number;
    status: "ok";
  }>;
  clearHalt(direction: USBDirection, endpointNumber: number): Promise<void>;
  reset(): Promise<void>;
}
```

Example:

```ts
await device.open();
await device.claimInterface(0);
await device.transferOut(1, new Uint8Array([1]));
```

### `USBDeviceFilter`

interface. The web's `USBDeviceFilter`.

```ts
interface USBDeviceFilter {
  vendorId?: number;
  productId?: number;
  classCode?: number;
  subclassCode?: number;
  protocolCode?: number;
  serialNumber?: string;
}
```

### `USBDirection`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `USBRecipient`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `USBRequestType`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `USBTransferStatus`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `videoDocumentation`

function. The HTML of a hover or Quick Documentation for a video: the frame larger than a thumbnail, then its length (`1:23`), size (`1920x1080`) and codec, each when the system says.

```ts
function videoDocumentation(file: string, options?: VideoPreviewOptions): Promise<string>;
```

Example:

```ts
const html = await videoDocumentation("clips/intro.mp4");
const hover = { markdown: html };
```

### `videoImage`

function. The picture of a video as `{ png }`: what an image is everywhere a plugin passes one.

```ts
function videoImage(
  file: string,
  options?: VideoPreviewOptions
): Promise<{
  png: string;
}>;
```

Example:

```ts
const icon = await videoImage("clips/intro.mp4");
const mark = { icon, tooltip: "intro.mp4" };
```

### `videoPreview`

function. The thumbnail of a video file and its facts: the picture at a time (the first frame by default), the video's size, length and codec. The system's own decoder reads the file off the editor's thread and the result is cached until the file changes, so an edit of the video refreshes the preview. The kind of file is read from its content, never its extension.

```ts
function videoPreview(
  file: string,
  options?: VideoPreviewOptions
): Promise<{
  image: {
    png: string;
  };
  thumbnail: {
    width: number;
    height: number;
  };
  width: number;
  height: number;
  duration?: number;
  codec?: string;
}>;
```

Example:

```ts
const { image, duration } = await videoPreview("clips/intro.mp4", { at: 2 });
const mark = { icon: image, tooltip: `${duration} seconds` };
```

### `VideoPreview`

interface. A video's thumbnail and what the system knows of the video.

```ts
interface VideoPreview {
  image: { png: string }; // The thumbnail, as `{ png }` is passed wherever a picture is: a gutter icon, an inlay, a completion row.
  thumbnail: { width: number; height: number }; // The thumbnail's size in pixels.
  width: number; // The video's size in pixels.
  height: number;
  duration?: number; // How long it plays, in seconds, when the decoder says.
  codec?: string; // The codec, such as `H.264`, when the decoder says.
}
```

### `VideoPreviewOptions`

interface. What a video preview is asked for.

```ts
interface VideoPreviewOptions {
  at?: number; // The time of the picture in seconds from the start; the first frame by default.
  size?: number; // The most pixels the picture has on its longer side; 320 by default.
}
```

## Reference `intellij-svelte/web-apis/gpu`

### `gpu`

const. WebGPU's entry point, the web's `navigator.gpu`. Only a plugin that imports it ships the GPU addon.

```ts
const gpu: {
    __brand: "GPU";
    wgslLanguageFeatures: ReadonlySet<string>;
    requestAdapter(options?: GPURequestAdapterOptions): Promise<GpuAdapter | null>;
    getPreferredCanvasFormat(): GPUTextureFormat;
};
```

Example:

```ts
const adapter = await gpu.requestAdapter();
const device = await adapter?.requestDevice();
```

### `GPUBufferUsage`

enum. What a buffer may be used for.

```ts
const GPUBufferUsage = {
  MAP_READ: 1,
  MAP_WRITE: 2,
  COPY_SRC: 4,
  COPY_DST: 8,
  INDEX: 16,
  VERTEX: 32,
  UNIFORM: 64,
  STORAGE: 128,
  INDIRECT: 256,
  QUERY_RESOLVE: 512
} as const;
```

### `GPUColorWrite`

enum. The channels a render target writes.

```ts
const GPUColorWrite = {
  RED: 1,
  GREEN: 2,
  BLUE: 4,
  ALPHA: 8,
  ALL: 15
} as const;
```

### `GPUInternalError`

class. The web's `GPUInternalError`: the driver failed.

```ts
class GPUInternalError extends GpuErrorBase {
  readonly __brand: "GPUInternalError";
}
```

### `GPUMapMode`

enum. How a buffer is mapped.

```ts
const GPUMapMode = {
  READ: 1,
  WRITE: 2
} as const;
```

### `GPUOutOfMemoryError`

class. The web's `GPUOutOfMemoryError`.

```ts
class GPUOutOfMemoryError extends GpuErrorBase {}
```

### `GPUShaderStage`

enum. The shader stages that see a binding.

```ts
const GPUShaderStage = {
  VERTEX: 1,
  FRAGMENT: 2,
  COMPUTE: 4
} as const;
```

### `GPUTextureUsage`

enum. What a texture may be used for.

```ts
const GPUTextureUsage = {
  COPY_SRC: 1,
  COPY_DST: 2,
  TEXTURE_BINDING: 4,
  STORAGE_BINDING: 8,
  RENDER_ATTACHMENT: 16
} as const;
```

### `GPUUncapturedErrorEvent`

class. The web's `uncapturederror` event of a device.

```ts
class GPUUncapturedErrorEvent extends Event {
  readonly __brand: "GPUUncapturedErrorEvent";
  readonly error: GPUError;
  constructor(error: GPUError);
}
```

### `GPUValidationError`

class. The web's `GPUValidationError`: a call that was not valid.

```ts
class GPUValidationError extends GpuErrorBase {}
```

### `installWebGpuGlobals`

function. Defines `navigator.gpu`, the flag globals, `self` and `requestAnimationFrame`, which libraries such as three.js read. Call it before the library's renderer starts.

```ts
function installWebGpuGlobals(): void;
```

Example:

```ts
installWebGpuGlobals();
const renderer = new WebGPURenderer({ canvas: canvas.getContext("webgpu").canvas });
```

## Reference `intellij-svelte/bridge`

### `BatchBuilder`

interface. What a batch's recording function is given: it records calls instead of making them, and chains them.

```ts
interface BatchBuilder {
  <Statics extends object>(statics: Statics, options?: ThreadOption): Recorded<Statics>;
  of: <Handle extends object>(handle: Handle, options?: ThreadOption) => Recorded<Handle>; // The methods of a handle, as calls to record.
  call: <Value = unknown>(spec: CallSpec) => PendingOf<Value>; // Any call, by name, as a result later calls may use; `Value` says what it answers, to type the calls on it.
  project: () => PendingOf<unknown>; // The open project, as a result later calls may use.
  application: () => PendingOf<unknown>; // The application, as a result later calls may use.
}
```

### `bridge`

const. The reflective bridge: call anything the IDE has, typed through `intellij-svelte/bridge/types`.

```ts
const bridge: {
    readonly call: typeof call;
    readonly batch: typeof batch;
    readonly subscribe: typeof subscribe;
    readonly on: typeof on;
    readonly implement: typeof implement;
    readonly release: typeof release;
};
```

Example:

```ts
const project = await currentProject();
const manager = await FileEditorManager.getInstance(project);
const files = await manager.getOpenFiles();
```

### `BridgeValueError`

class. An error for a value that cannot cross: a function, a symbol, a number that is not finite.

```ts
class BridgeValueError extends TypeError {
  readonly name: string;
}
```

### `CallOptions`

interface. The options every call takes.

```ts
interface CallOptions {
  thread?: ThreadDirective; // The thread the call runs on; the platform's annotations decide when left out, else a background thread.
  signal?: AbortSignal; // Cancels the call: a call not yet started does not start, a blocked background call is interrupted.
}
```

### `CallSpec`

type. One call, for `bridge.call` and `bridge.batch`: what to call and with what, when the exact descriptor matters.

```ts
type CallSpec = CallOptions & {
  readonly args?: readonly unknown[];
  readonly descriptor?: string;
} & (
    | {
        readonly kind: "root";
        readonly member: "project" | "application";
      }
    | {
        readonly kind: "static";
        readonly class: string;
        readonly member: string;
      }
    | {
        readonly kind: "new";
        readonly class: string;
      }
    | {
        readonly kind: "method";
        readonly target: unknown;
        readonly member: string;
        readonly class?: string;
      }
    | {
        readonly kind: "getField";
        readonly class?: string;
        readonly target?: unknown;
        readonly member: string;
      }
    | {
        readonly kind: "setField";
        readonly class?: string;
        readonly target?: unknown;
        readonly member: string;
      }
  );
```

### `currentApplication`

function. The application, as a handle: the IDE itself, which application services hang from.

```ts
function currentApplication(): Promise<Application>;
```

Example:

```ts
const application = await currentApplication();
const isHeadless = await application.isHeadlessEnvironment();
```

### `currentProject`

function. The open project, as a handle: where most of the IDE's services are reached from.

```ts
function currentProject(): Promise<Project>;
```

Example:

```ts
const project = await currentProject();
const manager = await FileEditorManager.getInstance(project);
```

### `Implementation`

type. What implements an interface: one function for an interface of one method, else the methods by name.

```ts
type Implementation = Method | Readonly<Record<string, Method>>;
```

### `isJavaObject`

function. Whether a value is a handle: a Java object that stays in the IDE.

```ts
function isJavaObject(value: unknown): value is JavaObject;
```

Example:

```ts
const [file] = await manager.getOpenFiles();
if (isJavaObject(file)) console.error(javaClassName(file));
```

### `javaClass`

function. The object of a Java class for the typed layer: each static method and the constructor (`new`) is a call, and `TOPIC` is the class's listener topic, when it has one. The generated typings call this; a plugin rarely needs to.

```ts
function javaClass<Statics extends object>({
  className,
  descriptors,
  topic
}: {
  className: string;
  descriptors?: Readonly<Record<string, readonly string[]>>;
  topic?: Topic<unknown>;
}): Statics;
```

Example:

```ts
const FileEditorManager = javaClass<{ getInstance(project: object): Promise<object> }>({
  className: "com.intellij.openapi.fileEditor.FileEditorManager",
  descriptors: {
    getInstance: ["(Lcom/intellij/openapi/project/Project;)Lcom/intellij/openapi/fileEditor/FileEditorManager;"]
  }
});
```

### `javaClassName`

function. The Java class of a handle's object, as the IDE reported it: the object's own class, which may be an implementation behind the interface its type says.

```ts
function javaClassName(handle: unknown): string | undefined;
```

Example:

```ts
console.error(javaClassName(project)); // com.intellij.openapi.project.impl.ProjectImpl
```

### `JavaObject`

interface. A Java object that stays in the IDE: a value of this type is a handle, and its methods are calls that answer with a promise. The class name is only for the type checker.

```ts
interface JavaObject<ClassName extends string = string> {
  $class?: ClassName;
}
```

### `Pending`

interface. What a method of a handle turns into inside `bridge.batch`: not a promise but a value the next call can use.

```ts
interface Pending<Value> {
  $pending?: Value;
}
```

### `ThreadDirective`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `Topic`

interface. A listener topic of the IDE's message bus; `Events` is what a listener of it may implement.

```ts
interface Topic<Events> {
  topicClass: string;
  topicField: string;
  listenerClass: string; // The listener interface the topic delivers to; the IDE's `Topic` object does not tell it to plugins.
  scope: (typeof TopicScope)[keyof typeof TopicScope];
  $events?: Events;
}
```

## Reference `intellij-svelte/audio`

### `AudioClip`

interface. A clip to play: 16-bit little-endian PCM, the channels interleaved.

```ts
interface AudioClip extends PcmFormat {
  pcm: Uint8Array;
}
```

### `AudioOutput`

class. A speaker line of the IDE's host (a `javax.sound.sampled` `SourceDataLine`): PCM goes in with `write`, plays in order and is never decoded or resampled here. Open one with `AudioOutput.open`; it holds a line until `close`.

```ts
class AudioOutput {
  readonly format: PcmFormat;
  static open({ deviceId, ...format }: AudioOutputOptions): Promise<AudioOutput>;
  write(pcm: Uint8Array): void;
  flush(): void;
  pause(): void;
  resume(): void;
  status(): Promise<{
    playedFrames: number;
    writtenFrames: number;
  }>;
  close(): void;
}
```

Example:

```ts
const output = await AudioOutput.open({ sampleRate: 24_000, channels: 1 });
output.write(pcm);
const { playedFrames } = await output.status();
```

### `AudioOutputOptions`

interface. What `AudioOutput.open` takes.

```ts
interface AudioOutputOptions extends PcmFormat {
  deviceId?: string; // The `deviceId` of a speaker from `navigator.mediaDevices.enumerateDevices()`; the default one when left out.
}
```

### `AudioPlayer`

class. Plays one clip through the host's speakers with the surface of an `HTMLAudioElement`: `play()`, `pause()`, `currentTime` (assign it to seek), `duration`, `paused`, `ended`, and the events `play`, `pause`, `ended` and `timeupdate`. Code written for a browser's audio element, such as a karaoke highlight that follows `currentTime`, runs on it unchanged. After `ended`, `paused` is true, and `play()` starts the clip again.

```ts
class AudioPlayer extends EventTarget {
  constructor({ pollIntervalMs }?: AudioPlayerOptions);
  get sinkId(): string;
  setSinkId(deviceId: string): Promise<void>;
  get duration(): number;
  get paused(): boolean;
  get ended(): boolean;
  get currentTime(): number;
  set currentTime(seconds: number);
  load(clip: AudioClip): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  close(): void;
}
```

Example:

```ts
const player = new AudioPlayer();
await player.load({ pcm, sampleRate: 24_000, channels: 1 });
player.addEventListener("timeupdate", () => highlight(player.currentTime));
await player.play();
```

### `AudioPlayerOptions`

interface. What `new AudioPlayer` takes.

```ts
interface AudioPlayerOptions {
  pollIntervalMs?: number; // How often the player asks the host how far the speakers have got, 40 ms by default.
}
```

### `PcmFormat`

interface. How PCM is laid out: 16-bit little-endian samples, the channels interleaved.

```ts
interface PcmFormat {
  sampleRate: number; // Frames per second.
  channels: number; // Samples per frame: 1 for mono, 2 for stereo.
}
```

## Reference `intellij-svelte/language`

### `bannerFeature`

function. Answers the host's `banner` with a provider's banner for a document, and runs the function of the action the user clicks.

```ts
function bannerFeature(
  providers: Readonly<Record<string, Pick<BannerOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [bannerFeature({ todos: { run: () => ({ message: "A todo is left" }) } })] });
```

### `beforeRunFeature`

function. Runs the before-run task the IDE names. A task that throws or returns `false` stops the run with its reason.

```ts
function beforeRunFeature(
  providers: Readonly<Record<string, Pick<BeforeRunOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [beforeRunFeature({ codegen: { run: () => {} } })] });
```

### `buildSystemFeature`

function. Answers the host's `resolveBuildProject` with a build system entrypoint's project, and runs its tasks on `runBuildTasks`. A failure is answered, not thrown, so the IDE's sync and run views say why.

```ts
function buildSystemFeature(providers: Providers): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [buildSystemFeature({ notes: buildSystem })] });
```

### `codeVisionFeature`

function. Answers the host's `codeVision` with a provider's entries, and runs the `onClick` of the one the user clicks.

```ts
function codeVisionFeature(
  providers: Readonly<Record<string, Pick<CodeLensOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [codeVisionFeature({ usages: { run: () => [] } })] });
```

### `colorsFeature`

function. Answers the host's `documentColors` and `colorPresentation` with the colors a provider finds in a document.

```ts
function colorsFeature(
  providers: Readonly<Record<string, Provider>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [colorsFeature({ palette: { run: () => [] } })] });
```

### `consoleLinksFeature`

function. Answers the host's `consoleLinks` with the links a provider finds in a printed line.

```ts
function consoleLinksFeature(
  providers: Readonly<Record<string, Pick<TerminalLinksOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [consoleLinksFeature({ tickets: { run: () => [] } })] });
```

### `defineSymbolDocs`

function. One source of documentation for every symbol a plugin adds, in every language of a file: CSS properties, values and custom properties, component tags, attributes and their values, directives, snippets, script identifiers, members, option keys and strings. `hover` answers a hover provider, `htmlFor` gives the same text to a completion row, so the popups of a symbol never differ. A tag or attribute the web-types of the file's project document (its own `package.json` `web-types`, or a dependency's) gets no second page: the IDE already shows one, so its hover is empty and a hover on one of its values shows the value alone, while resolvers still answer for it as a value's parent.

```ts
function defineSymbolDocs({ symbols, resolvers, types }: SymbolDocsOptions): {
  hover({ text, path, offset }: { text: string; path?: string | undefined; offset: number }): {
    start: number;
    end: number;
    html: string;
  } | null;
  htmlFor(query: SymbolQuery): string | undefined;
  find: ({ kind, name, parent, owner }: SymbolQuery) => SymbolDoc | undefined;
  list({ kind, parent }: { kind: SymbolKind; parent?: string }): SymbolDoc[];
};
```

Example:

```ts
const docs = defineSymbolDocs({ symbols: [{ kind: SymbolKind.CSS_PROPERTY, name: "-x-y", description: "Does y." }] });
export default defineHover({ filePatterns: ["*.svelte"], run: docs.hover });
```

### `defineXmlSchema`

function. Describes an XML dialect and returns what `defineCompletion`, `defineDiagnostics` and `defineHover` take as `run`.

```ts
function defineXmlSchema<Name extends string>(
  schema: XmlSchema<Name>
): {
  diagnose({ text }: LanguageDocument): (
    | {
        message: string;
        start: number;
        end: number;
        severity: "error";
      }
    | Diagnostic
  )[];
  complete({ text, offset }: DocumentPosition): {
    label: string;
    replaceStart: number;
    replaceEnd: number;
  }[];
  hover({ text, offset }: DocumentPosition): {
    start: number;
    end: number;
    html: string;
  } | null;
};
```

Example:

```ts
const config = defineXmlSchema({ root: "server", elements: { server: { attributes: { port: {} } } } });
export default defineDiagnostics({ filePatterns: ["server.xml"], run: config.diagnose });
export default defineCompletion({ filePatterns: ["server.xml"], run: config.complete });
```

### `DocumentPosition`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `editorActionsFeature`

function. Answers the host's `editorRanges` with a provider's selection ranges and statements, and its `editorAction` with the edits of the hook the `action` names: one handler for every action.

```ts
function editorActionsFeature(providers: Providers): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [editorActionsFeature({ markdown: { statements: ({ text }) => [] } })] });
```

### `foldingFeature`

function. Answers the host's `foldingRanges` with the ranges a provider lets the editor fold.

```ts
function foldingFeature(
  providers: Readonly<Record<string, Pick<FoldingOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [foldingFeature({ sections: { run: () => [{ start: 0, end: 10 }] } })] });
```

### `formatterFeature`

function. Answers the host's `formatDocument` with a formatter's text.

```ts
function formatterFeature(
  providers: Readonly<Record<string, Pick<FormatterOptions, (typeof FormatAction)[keyof typeof FormatAction]>>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [formatterFeature({ markdown: formatter })] });
```

### `gutterTextFeature`

function. Answers the host's `gutterText` with a provider's column for a document; the functions of its lines stay here, and `gutterClicked` runs them.

```ts
function gutterTextFeature(
  providers: Readonly<Record<string, Pick<GutterTextOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [gutterTextFeature({ blame: { run: () => [{ line: 0, text: "Avi", onClick: () => {} }] } })] });
```

### `hierarchyFeature`

function. Answers the host's `hierarchy` with what a hierarchy entrypoint says about the item.

```ts
function hierarchyFeature(
  providers: Readonly<Record<string, HierarchyProvider>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [hierarchyFeature({ classes: hierarchy })] });
```

### `highlightingFeature`

function. Answers the host's `highlighting` with the stretches a provider paints in a document, each in one of its styles or one of the IDE's keys.

```ts
function highlightingFeature(
  providers: Readonly<Record<string, Pick<HighlightingOptions, "run" | "styles">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({
  features: [highlightingFeature({ tasks: { run: () => [{ start: 0, end: 4, style: "DEFAULT_KEYWORD" }] } })]
});
// the host asks { provider: "tasks", path, text, ... } and paints 0..4 as a keyword
```

### `HINT_HEIGHT`

const. The height of a text hint, the line height of the editor's inlay hints.

```ts
const HINT_HEIGHT: 16;
```

### `imageSizeAttributes`

function. The `width` and `height` attributes of an `<img>` of an SVG, PNG or GIF data URI, as the image says of itself (the header of a raster) and narrowed (keeping its shape) to fit a popup: a popup is laid out before an image has loaded, so an image of unknown size leaves it too short and clips the text below. Empty for any other image.

```ts
function imageSizeAttributes(uri: string): string;
```

Example:

```ts
imageSizeAttributes(`data:image/svg+xml;base64,${btoa('<svg width="64" height="64"/>')}`); // ' width="64" height="64"'
```

### `labelSvg`

function. A short text as a picture, the way the editor draws an inlay hint after a value (a resolved size, a unit, a key's value), set in the framework's picture font so the IDE draws it in its UI font.

```ts
function labelSvg({ label, color }: { label: string; color?: string }): string;
```

Example:

```ts
import { labelSvg } from "intellij-svelte/language";
const inlay = { offset, image: { svg: labelSvg({ label: "= 16px" }) }, tooltip: "Resolved size" };
labelSvg({ label: "Accent", color: "#0067c0" }); // a coloured hint
```

### `labelWidth`

function. The width {@link labelSvg} gives a label, to size an inlay or lay hints side by side.

```ts
function labelWidth(label: string): number;
```

Example:

```ts
import { labelWidth } from "intellij-svelte/language";
const inlay = { offset, image: { svg: labelSvg({ label: "16px" }) }, width: labelWidth("16px") };
labelWidth(""); // 12: the padding alone
```

### `LanguageDocument`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `logColumnFeature`

function. Answers the host's `logColumnValues` with a column entrypoint's cells.

```ts
function logColumnFeature(
  providers: Readonly<Record<string, Pick<LogColumnOptions, "values">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [logColumnFeature({ ticket: column })] });
```

### `markersFeature`

function. Answers the host's `lineMarkers` with a provider's gutter icons for a document; their functions stay here, and `gutterClicked` runs them.

```ts
function markersFeature(
  providers: Readonly<Record<string, Pick<MarkersOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [markersFeature({ links: { run: () => [{ offset: 0, onClick: ({ line }) => {} }] } })] });
```

### `matchRanges`

function. Every match of a pattern in a text, each with its range; what a provider that finds things by a regular expression returns ranges from.

```ts
function matchRanges({ text, pattern }: { text: string; pattern: RegExp }): {
  start: number;
  end: number;
  text: string;
  captures: string[];
  groups: {
    [key: string]: string;
  };
}[];
```

Example:

```ts
for (const { start, end, groups } of matchRanges({ text, pattern: /#(?<hex>[0-9a-f]{6})\b/i })) {
  // text.slice(start, end) is the match, groups.hex its named group
}
```

### `nameToWords`

function. A name as the words a reader says, for every text that echoes an identifier: a description, a label, a caption.

```ts
function nameToWords(name: string): string;
```

Example:

```ts
nameToWords("AccentAAFillColorDefaultBrush"); // "accent AA fill color default brush"
nameToWords("--control-corner-radius"); // "control corner radius"
nameToWords("maxLength"); // "max length"
```

### `nameWords`

function. The words of a name, in the case a sentence writes them: PascalCase, camelCase, kebab-case and snake_case are all split, an acronym (two capitals or more) keeps its capitals, every other word is lower case, and a number is a word of its own.

```ts
function nameWords(name: string): string[];
```

Example:

```ts
nameWords("AccentAAFillColorDefaultBrush"); // ["accent", "AA", "fill", "color", "default", "brush"]
nameWords("XMLHttpRequest"); // ["XML", "http", "request"]
nameWords("system_accent-color2"); // ["system", "accent", "color", "2"]
```

### `offsetAt`

function. The offset of a line and column, both from zero.

```ts
function offsetAt({ text, line, column }: { text: string; line: number; column?: number }): number;
```

Example:

```ts
offsetAt({ text: "one\ntwo", line: 1, column: 1 }); // 5
```

### `parseXml`

function. Reads XML text into elements that know where they are, and says what is not well formed.

```ts
function parseXml(text: string): {
  documentElement: XmlElement | null;
  errors: XmlError[];
};
```

Example:

```ts
const { documentElement, errors } = parseXml('<server port="80"/>');
documentElement?.getAttribute("port"); // "80"
```

### `PICTURE_FONT`

const. {@link PICTURE_FONT_FAMILY} as the attribute a text element or the root `<svg>` carries.

```ts
const PICTURE_FONT: "font-family=\"system-ui, sans-serif\"";
```

Example:

```ts
import { PICTURE_FONT } from "intellij-svelte/language";
const label = `<text x="0" y="12" ${PICTURE_FONT} fill="currentColor">Accent</text>`;
```

### `PICTURE_FONT_FAMILY`

const. The font every picture with words in it is set in: the IDE draws it in its own UI font (the host puts that font where this list says `system-ui`), a browser in the system's UI font, and never in a renderer's default serif.

```ts
const PICTURE_FONT_FAMILY: "system-ui, sans-serif";
```

Example:

```ts
import { PICTURE_FONT_FAMILY } from "intellij-svelte/language";
const label = `<text font-family="${PICTURE_FONT_FAMILY}" fill="currentColor">Accent</text>`;
```

### `positionAt`

function. The line and column of an offset, both from zero.

```ts
function positionAt({ text, offset }: { text: string; offset: number }): {
  line: number;
  column: number;
};
```

Example:

```ts
positionAt({ text: "one\ntwo", offset: 5 }); // { line: 1, column: 1 }
```

### `postfixFeature`

function. Answers the host's `expandPostfix` with what a template makes of the expression before it.

```ts
function postfixFeature(
  providers: Readonly<Record<string, Pick<PostfixOptions, "templates">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [postfixFeature({ snippets: postfix })] });
```

### `previewsFeature`

function. Answers the host's `previews` with what a provider draws in a document, and keeps each provider's controller: a provider replaced by a hot swap is detached (its `onDidChange` unsubscribed) and the new one attached.

```ts
function previewsFeature(
  providers: Readonly<Record<string, EditorPreviewsOptions>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [previewsFeature({ colors: { filePatterns: ["*.css"], find: () => [] } })] });
```

### `propTypeNames`

function. The type names a component declares for one of its props, read (with the Svelte compiler's AST) from the `Props` interface or type alias of the `.svelte` file the tag is imported from: what a hover on the attribute can document when the component itself wrote no JSDoc. Built-in types (`string`, `undefined` ...) are left out. Empty when the component is not a relative import, has no `Props`, or does not declare the prop.

```ts
function propTypeNames({
  text,
  path: file,
  tag,
  attribute
}: {
  text: string;
  path: string;
  tag: string;
  attribute: string;
}): string[];
```

Example:

```ts
propTypeNames({
  text: '<script>import Card from "./Card.svelte";</script>',
  path: "/a/b.svelte",
  tag: "Card",
  attribute: "glyph"
});
// ["GlyphInput"] when Card.svelte declares `interface Props { glyph: GlyphInput }`
```

### `refactoringFeature`

function. Answers the host's `refactor` with a refactoring entrypoint's edits.

```ts
function refactoringFeature(
  providers: Readonly<Record<string, RefactoringProvider>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [refactoringFeature({ markdown: refactoring })] });
```

### `renameFeature`

function. Answers the host's `prepareRename` and `renameEdits` with a rename entrypoint's answers.

```ts
function renameFeature(
  providers: Readonly<Record<string, RenameProvider>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [renameFeature({ headings: rename })] });
```

### `runAnythingFeature`

function. Answers the host's `runAnythingSuggest` with a provider's `suggest`, and runs its `run` for `runAnythingRun`.

```ts
function runAnythingFeature(
  providers: Readonly<Record<string, Pick<RunAnythingOptions, "suggest" | "run">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [runAnythingFeature({ deploy: { run: command => deploy(command) } })] });
```

### `searchFeature`

function. Answers the host's `search` with what the Search Everywhere provider finds for a query.

```ts
function searchFeature(
  providers: Readonly<Record<string, Pick<SearchOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [searchFeature({ notes: { run: () => [] } })] });
```

### `servicesFeature`

function. Answers the host's `serviceItems` with a group's items, and runs its `onOpen` for `serviceOpen` on the item asked for again, so an item shown before an edit opens with the edited code.

```ts
function servicesFeature(
  providers: Readonly<Record<string, Pick<ServicesOptions, "items" | "onOpen">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({
  features: [servicesFeature({ servers: { title: "Servers", items: () => [{ id: "web", label: "Web" }] } })]
});
```

### `signatureHelpFeature`

function. Answers the host's `signatureHelp` with a provider's signatures for the caret.

```ts
function signatureHelpFeature(
  providers: Readonly<Record<string, Pick<SignatureHelpOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [signatureHelpFeature({ calls: { run: () => null } })] });
```

### `sizedImages`

function. The markdown with each data-URI image written as an `<img>` that carries its width and height; the markdown must then be rendered with HTML supported.

```ts
function sizedImages(markdown: string): string;
```

Example:

```ts
const html = markdownToHtml(sizedImages("![cursor](data:image/png;base64,...)"));
```

### `spellingFeature`

function. Answers the host's `spellingRanges` with where a provider lets the spellchecker look in a document.

```ts
function spellingFeature(
  providers: Readonly<Record<string, Pick<SpellingOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [spellingFeature({ prose: { run: ({ text }) => ({ ignore: [{ start: 0, end: 4 }] }) } })] });
// the first four characters are never spellchecked
```

### `structureFeature`

function. Answers the host's `documentSymbols` with the outline a provider makes of a document.

```ts
function structureFeature(
  providers: Readonly<Record<string, Pick<StructureOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [structureFeature({ headings: { run: () => [] } })] });
```

### `surroundFeature`

function. Answers the host's `expandSurround` with what a Surround With template (or a component) makes of the selection, and `surroundComponents` with the components the list offers for it.

```ts
function surroundFeature(
  providers: Readonly<Record<string, Pick<SurroundOptions, "components" | "templates">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [surroundFeature({ blocks: surround })] });
```

### `swatchSvg`

function. A 16 by 16 square of a CSS color with a faint outline, so a white or a transparent color still shows: the icon of a completion row, a gutter mark or an inlay of a color value.

```ts
function swatchSvg(color: string): string;
```

Example:

```ts
import { swatchSvg } from "intellij-svelte/language";
const row = { label: "accent", image: { svg: swatchSvg("#0067c0") } };
const marker = { offset, icon: { svg: swatchSvg("rgb(0 103 192 / 50%)") } };
```

### `symbolAt`

function. What the text at an offset is, in a Svelte component, a stylesheet or a script: a CSS property or one of its values, a custom property, a function, a unit, an at-rule, a pseudo-class or pseudo-element, a tag, an attribute and its value, a directive, a snippet, or a script identifier, member, option key or string. It reads the file's own language blocks, so one call serves every language of a component.

```ts
function symbolAt({ text, path, offset }: { text: string; path?: string | undefined; offset: number }):
  | SymbolContext
  | {
      kind: "script-string";
      name: string;
      start: number;
      end: number;
      parent?: never;
    }
  | {
      kind: "script-member";
      name: string;
      parent: string;
      start: number;
      end: number;
    }
  | {
      kind: "script-property";
      name: string;
      parent?: string;
      start: number;
      end: number;
    }
  | {
      parent?: never;
      kind: "script-identifier";
      name: string;
      start: number;
      end: number;
    }
  | null;
```

Example:

```ts
symbolAt({ text: "<style>a { -x-y: 1px }</style>", path: "a.svelte", offset: 12 }); // { kind: "css-property", name: "-x-y", ... }
```

### `SymbolContext`

interface. The symbol under an offset: what it is, its name, what it belongs to, and its range.

```ts
interface SymbolContext {
  kind: SymbolKind;
  name: string;
  parent?: string; // The symbol this one belongs to: a property for its value, an attribute for its value, the object of a member.
  owner?: string; // The symbol the parent belongs to: the tag of an attribute whose value this is.
  start: number;
  end: number;
}
```

### `SymbolDoc`

interface. The documentation of one symbol: written once, and shown by hover, Ctrl+Q and the completion row alike.

```ts
interface SymbolDoc {
  kind: SymbolKind;
  name: string;
  parent?: string | undefined; // The symbol it belongs to: the property of a value, the attribute of a value, the object of a member, the tag of an attribute.
  owner?: string | undefined; // The attribute's tag, for a value of an attribute.
  title?: string | undefined;
  picture?: string | undefined; // An SVG drawn as an image at the top of the popup, above the text, which stays in `description`. Draw it with `currentColor` and the IDE paints it in the editor's text colour, again when the theme changes. It is the one picture: a markdown image `description` starts with (written for an editor that cannot draw this) is left out.
  syntax?: string | undefined; // The grammar of what it accepts, such as `theme | composition`.
  description: string;
  values?: readonly SymbolValueDoc[] | undefined;
  expands?: string | undefined;
  example?: string | undefined;
  url?: string | undefined; // A link to the full reference, drawn as the last row of the popup the way the IDE does for its own docs.
  label?: string | undefined; // The text of that link, such as "MDN Reference"; "Documentation" when absent.
  links?: readonly SymbolLink[] | undefined; // More links, such as a web page and a platform page for one value: shown with `url` in one footer row.
}
```

### `symbolDocHtml`

function. The documentation popup of a symbol as HTML: the signature, the description, the values it takes, what it expands to, an example, and a picture above them all.

```ts
function symbolDocHtml({ doc, isLinked }: { doc: SymbolDoc; isLinked?: boolean }): string;
```

Example:

```ts
symbolDocHtml({ doc: { kind: "css-property", name: "-x-y", syntax: "<length>", description: "The depth." } });
```

### `SymbolDocResolver`

type. Documentation for a symbol too many to list, such as every resource key: asked for the one under the pointer.

```ts
type SymbolDocResolver = (context: SymbolContext) => SymbolDoc | undefined;
```

### `SymbolDocsOptions`

interface. The options of {@link defineSymbolDocs}.

```ts
interface SymbolDocsOptions {
  symbols?: readonly SymbolDoc[]; // The symbols that are listed, by kind and name.
  resolvers?: readonly SymbolDocResolver[]; // Resolvers for the symbols that are computed from a table, tried when no listed symbol matches.
  types?: Readonly<Record<string, SymbolDoc>>; // Documentation by the name of a TypeScript type. A hover on an attribute of a component the file imports, which has no documentation of its own, shows the doc of the type that component declares for the prop in its `Props`.
}
```

### `SymbolKind`

enum. What a stretch of text in a document is, for the documentation of it: the language it is written in and the kind of symbol. One of the kinds of symbol a place in a document can be.

```ts
const SymbolKind = {
  CSS_PROPERTY: "css-property",
  CSS_VALUE: "css-value",
  CSS_CUSTOM_PROPERTY: "css-custom-property",
  CSS_FUNCTION: "css-function",
  CSS_AT_RULE: "css-at-rule",
  CSS_PSEUDO: "css-pseudo",
  CSS_UNIT: "css-unit",
  MARKUP_TAG: "markup-tag",
  MARKUP_ATTRIBUTE: "markup-attribute",
  MARKUP_ATTRIBUTE_VALUE: "markup-attribute-value",
  MARKUP_DIRECTIVE: "markup-directive",
  MARKUP_SNIPPET: "markup-snippet",
  SCRIPT_IDENTIFIER: "script-identifier",
  SCRIPT_MEMBER: "script-member",
  SCRIPT_PROPERTY: "script-property",
  SCRIPT_STRING: "script-string"
} as const;
```

### `SymbolLink`

interface. One documentation link: where it goes and what it says.

```ts
interface SymbolLink {
  url: string;
  label?: string;
}
```

### `SymbolQuery`

interface. What is asked of the documentation: a kind and a name, with what the symbol belongs to when known.

```ts
interface SymbolQuery {
  kind: SymbolKind;
  name: string;
  parent?: string | undefined;
  owner?: string | undefined;
}
```

### `symbolsFeature`

function. Answers the host's `workspaceSymbols` with every name a provider knows.

```ts
function symbolsFeature(
  providers: Readonly<Record<string, Pick<SymbolsOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [symbolsFeature({ notes: { run: () => [] } })] });
```

### `SymbolValueDoc`

interface. One value a symbol takes, with what it means and, for a name that stands for something larger, what it expands to.

```ts
interface SymbolValueDoc {
  name: string;
  description?: string | undefined;
  expands?: string | undefined; // What the value stands for, such as the setters of a style key.
  url?: string | undefined; // A link to the value's own reference, shown in the value's popup.
  label?: string | undefined; // The text of that link; "Documentation" when absent.
  links?: readonly SymbolLink[] | undefined; // More links of the value, shown with `url` in one row.
  picture?: string | undefined; // A picture of the value, drawn above its popup; see {@link SymbolDoc.picture}.
}
```

### `templateFunctionsFeature`

function. Answers the host's `templateFunction` with what a function of a live template returns.

```ts
function templateFunctionsFeature(
  providers: Readonly<Record<string, TemplateFunctionsProvider>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [templateFunctionsFeature({ naming: templateFunctions })] });
```

### `testFilesFeature`

function. Answers the host's `relatedTestFiles` with a provider's `findTests` (or `findSubject` for a test) and `createTest` with the test it writes.

```ts
function testFilesFeature(
  providers: Readonly<Record<string, Pick<TestFilesOptions, "findTests" | "findSubject" | "createTest">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [testFilesFeature({ unit: { findTests: path => [path.replace(".ts", ".test.ts")] } })] });
```

### `treeFeature`

function. Answers the host's `treeDecorations` with how each file and folder looks and which nodes go under it.

```ts
function treeFeature(
  providers: Readonly<Record<string, Pick<FileDecorationsOptions, "run" | "children">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
const drafts = { run: () => ({ badge: "draft" }) };
runPlugin({ features: [treeFeature({ drafts })] });
```

### `vcsFeature`

function. Answers the host's version control messages with the `.vcs` entrypoints. What a function throws, or returns in a wrong shape, goes back as the problem the IDE shows.

```ts
function vcsFeature(
  providers: Readonly<Record<string, SourceControlOptions>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [vcsFeature({ snapshots: vcs })] });
```

### `wordAt`

function. The word an offset is in or touches: letters, digits and underscores.

```ts
function wordAt({ text, offset }: { text: string; offset: number }): {
  start: number;
  end: number;
  text: string;
} | null;
```

Example:

```ts
wordAt({ text: "say hello", offset: 6 }); // { start: 4, end: 9, text: "hello" }
```

### `XmlAttribute`

interface. An attribute and where its name and value are.

```ts
interface XmlAttribute {
  name: string;
  value: string;
  nameStart: number;
  nameEnd: number;
  valueStart: number; // The range between the quotes.
  valueEnd: number;
}
```

### `XmlAttributeSchema`

interface. What an attribute may hold.

```ts
interface XmlAttributeSchema {
  isRequired?: boolean;
  values?: readonly string[]; // The only values allowed, which completion offers.
  documentation?: string; // HTML shown on hover and beside the suggestion.
}
```

### `XmlElement`

interface. An element and where it is: `start` is its `<`, `end` is past its closing tag.

```ts
interface XmlElement {
  tagName: string;
  attributes: readonly XmlAttribute[];
  children: readonly XmlElement[];
  parent: XmlElement | null;
  textContent: string;
  start: number;
  end: number;
  contentStart: number; // Where the start tag ends, past its `>`.
  getAttribute: (name: string) => string | null;
  getElementsByTagName: (name: string) => XmlElement[]; // Every element below this one with the name, in order; `*` is any name.
}
```

### `XmlElementSchema`

interface. What an element may hold.

```ts
interface XmlElementSchema<Name extends string = string> {
  attributes?: Readonly<Record<string, XmlAttributeSchema>>;
  children?: readonly Name[];
  documentation?: string;
}
```

### `XmlError`

interface. What makes the text not well formed.

```ts
interface XmlError {
  message: string;
  start: number;
  end: number;
}
```

### `XmlSchema`

interface. An XML dialect: the root element's name, and every element by name.

```ts
interface XmlSchema<Name extends string = string> {
  root: NoInfer<Name>;
  elements: Readonly<Record<Name, XmlElementSchema<NoInfer<Name>>>>;
}
```

## Reference `intellij-svelte/doc-links`

### `CssDataProperty`

interface. A CSS property in custom data, with the values it lists.

```ts
interface CssDataProperty extends CssDataValue {
  values?: readonly CssDataValue[] | undefined;
}
```

### `CssDataReference`

interface. A link of a property or value in CSS custom data, as the editors show it under "MDN Reference".

```ts
interface CssDataReference {
  name: string;
  url: string;
}
```

### `CssDataValue`

interface. A value of a CSS property in custom data.

```ts
interface CssDataValue {
  name: string;
  description?: string | undefined;
  references?: readonly CssDataReference[] | undefined;
}
```

### `DocLink`

interface. A documentation link: where it goes and what it says.

```ts
interface DocLink {
  url: string;
  label: string;
}
```

### `DocSubject`

interface. What a symbol is: a CSS property or value, an HTML element or attribute, or a JS/DOM API member, and what encloses it.

```ts
interface DocSubject {
  domain: "css" | "html" | "js";
  name: string;
  parent?: string | undefined; // The property of a value, the element of an attribute, the interface of a member.
}
```

### `mdnLabel`

function. The text of the link to an MDN page, derived from its URL.

```ts
function mdnLabel(url: string): string;
```

Example:

```ts
mdnLabel("https://developer.mozilla.org/docs/Web/CSS/display#flex"); // "MDN: display flex"
```

### `mdnValueUrl`

function. The MDN page of a standard CSS property, at the anchor of a value when MDN has one for it.

```ts
function mdnValueUrl({ property, value }: { property: string; value?: string | undefined }): string | undefined;
```

Example:

```ts
mdnValueUrl({ property: "display", value: "flex" }); // ".../Web/CSS/display#flex"
```

### `resolveDocLink`

function. The one link a symbol's documentation ends with: (1) the verified MDN page or anchor of that exact value or member; (2) else `vendor`, the page a plugin supplies for a symbol of its own platform (a Microsoft Learn page, say), already labelled; (3) else the MDN page of the enclosing property, element or API, for standard web symbols only; (4) else none. Pure and cached.

```ts
function resolveDocLink({
  subject,
  vendor
}: {
  subject: DocSubject;
  vendor?: DocLink | undefined;
}): DocLink | undefined;
```

Example:

```ts
resolveDocLink({ subject: { domain: "css", name: "flex", parent: "display" } }); // MDN display#flex
resolveDocLink({
  subject: { domain: "css", name: "move", parent: "cursor" },
  vendor: { url, label: "InputSystemCursorShape" }
});
```

### `resolveDocLinks`

function. Every link a symbol's documentation ends with, in one row: the web page first (the verified MDN anchor, else the enclosing MDN page for a standard symbol), then each `vendors` page a plugin supplies for what the symbol is called on its own platform. A symbol with no MDN page (a plugin-only one) gets only the vendor pages.

```ts
function resolveDocLinks({ subject, vendors }: { subject: DocSubject; vendors?: readonly DocLink[] }): DocLink[];
```

Example:

```ts
resolveDocLinks({ subject: { domain: "css", name: "move", parent: "cursor" }, vendors: [shapePage] });
// [MDN cursor, shapePage]
```

### `withDocReferences`

function. Adds `references` (the links the IDE's documentation popup shows as "MDN Reference"-style rows) to every property and value of CSS custom data, from the same resolver the hovers use, so the popup, the hover and the completion rows never disagree. A value that is quoted in the data (`"Segoe UI"`) is looked up unquoted.

```ts
function withDocReferences<
  Property extends CssDataProperty,
  Data extends {
    properties: readonly Property[];
  }
>({
  data,
  links
}: {
  data: Data;
  links?: (subject: DocSubject) => readonly DocLink[];
}): Data & {
  properties: (Property & {
    references?: readonly CssDataReference[] | undefined;
    values?: readonly (CssDataValue & Referenced)[];
  })[];
};
```

Example:

```ts
const data = { version: 1.1, properties: [{ name: "cursor", values: [{ name: "move" }] }] };
withDocReferences({ data }); // cursor and cursor: move now carry their MDN link
```

## Reference `intellij-svelte/i18n`

### `Catalog`

type. The catalog of one locale, checked.

```ts
type Catalog = {
  [x: string]: {
    message: string;
    description?: string | undefined;
    placeholders?: Record<string, { content: string; example?: string | undefined }> | undefined;
  };
};
```

### `Catalogs`

type. The catalogs of a plugin by locale: `{ en, he }`, each a `messages.json`.

```ts
type Catalogs = Readonly<Record<string, Catalog>>;
```

### `defineI18n`

function. The `chrome.i18n` of a plugin: its catalogs, with the names typed from the default locale so a wrong one fails `tsrs`. The UI language follows the IDE.

```ts
function defineI18n<const Catalog extends Catalogs, const Default extends keyof Catalog & string>({
  catalogs,
  defaultLocale,
  extensionId
}: I18nOptions<Catalog, Default>): {
  getMessage(name: (keyof Catalog[Default] & string) | PredefinedMessage, substitutions?: Substitutions): string;
  getMessageIn(options: MessageRequest): string;
  getUILanguage: typeof getUILanguage;
  getAcceptLanguages(): string[];
  detectLanguage: typeof detectLanguage;
  onLanguageChanged: typeof onUILanguageChanged;
};
```

Example:

```ts
const i18n = defineI18n({ catalogs: { en, he }, defaultLocale: "en" });
i18n.getMessage("greeting", "Avi"); // "Hello, Avi"
```

### `DetectedLanguage`

interface. One language `detectLanguage` found: its BCP 47 code and the share of the letters it covers, in percent.

```ts
interface DetectedLanguage {
  language: string;
  percentage: number;
}
```

### `detectLanguage`

function. Guesses the languages of `text`, as `chrome.i18n.detectLanguage` answers: by script (Hebrew, Cyrillic, Han...), and for Latin script by the common words and accents of a few languages. A heuristic, not a model.

```ts
function detectLanguage(text: string): {
  isReliable: boolean;
  languages: DetectedLanguage[];
};
```

Example:

```ts
const { languages } = detectLanguage("שלום עולם"); // languages[0].language === "he"
```

### `getUILanguage`

function. The language the IDE shows its own UI in, as a BCP 47 tag (`en-US`, `he`); `en` until the host reports it.

```ts
function getUILanguage(): string;
```

Example:

```ts
const language = getUILanguage(); // "en-US"
```

### `i18n`

const. The plugin's `chrome.i18n`: call `configure` once with the catalogs (the generated `i18n-catalogs.ts` does), then `i18n.getMessage("name")` anywhere, in Svelte or TypeScript.

```ts
const i18n: {
    configure(options: {
        catalogs: Catalogs;
        defaultLocale: string;
        extensionId?: string;
    }): void;
    getDefaultMessage(name: MessageName): string;
    getMessage(name: MessageName, substitutions?: Substitutions): string;
    getUILanguage: typeof getUILanguage;
    getAcceptLanguages: () => string[];
    detectLanguage: typeof detectLanguage;
    onLanguageChanged: typeof onUILanguageChanged;
};
```

Example:

```ts
i18n.getMessage("greeting", ["Avi"]); // "Hello, Avi"
```

### `I18nOptions`

interface. What `defineI18n` takes.

```ts
interface I18nOptions<Catalog extends Catalogs, Default extends keyof Catalog & string> {
  catalogs: Catalog; // The catalogs by locale folder name: `{ en, he, pt_BR }`, each the content of a `messages.json`.
  defaultLocale: Default; // The `default_locale`: the catalog every other falls back to, and the one that types the names.
  extensionId?: string; // What `@@extension_id` answers: the plugin's id.
}
```

### `onUILanguageChanged`

function. Calls `listener` whenever the IDE's language changes.

```ts
function onUILanguageChanged(listener: (language: string) => void): () => void;
```

Example:

```ts
const stop = onUILanguageChanged(language => console.log(language));
```

### `PredefinedMessage`

enum. The names every catalog answers, as in `chrome.i18n`. One of `PredefinedMessage`'s values.

```ts
const PredefinedMessage = {
  UI_LOCALE: "@@ui_locale",
  BIDI_DIR: "@@bidi_dir",
  BIDI_REVERSED_DIR: "@@bidi_reversed_dir",
  BIDI_START_EDGE: "@@bidi_start_edge",
  BIDI_END_EDGE: "@@bidi_end_edge",
  EXTENSION_ID: "@@extension_id"
} as const;
```

### `Register`

interface. Names the plugin's default-locale catalog so `i18n.getMessage` is typed by it: in any `.d.ts` or module of the plugin write `declare module "intellij-svelte/i18n" { interface Register { messages: typeof import("./_locales/en/messages.json") } }`.

```ts
interface Register {}
```

### `Substitutions`

type. The substitutions of `getMessage`: one string fills `$1`, a list fills `$1`..`$9`.

```ts
type Substitutions = string | readonly string[];
```

## Reference `intellij-svelte/messaging`

### `CapabilityUnavailableError`

Same export as in [Reference `intellij-svelte/ide`](#reference-intellij-svelteide)

### `defineMessaging`

function. `defineExtensionMessaging` from webext-core for any link the state channel's transports provide (stdio, a worker's MessagePort, memory): `sendMessage(type, data)` resolves with what the other end's `onMessage(type, handler)` returns, and rejects with what it threw.

```ts
function defineMessaging<TProtocolMap>({
  transport,
  now,
  onError,
  onUnhandled,
  onClosed,
  timeoutMilliseconds,
  nextId,
  cancelMessage
}: MessagingSetup): Messaging<TProtocolMap>;
```

Example:

```ts
const messaging = defineMessaging<{ add(todo: string): number }>({ transport });
const count = await messaging.sendMessage("add", "Write docs");
```

### `GetDataType`

type. The data of a message in a protocol map. A map may also be written with functions, as webext-core allows: `greet(data: { name: string }): string`.

```ts
type GetDataType<TProtocol> = TProtocol extends (data: infer TData extends WireValue) => WireValue
  ? TData
  : TProtocol extends ProtocolWithReturn<infer TData, WireValue>
    ? TData
    : never;
```

### `GetReturnType`

type. What answering a message in a protocol map returns.

```ts
type GetReturnType<TProtocol> = TProtocol extends ((data: never) => infer TReturn extends WireValue)
  ? TReturn
  : TProtocol extends ProtocolWithReturn<WireValue, infer TReturn>
    ? TReturn
    : never;
```

### `Message`

interface. What a handler is given: the data with the frame's identity.

```ts
interface Message<TProtocolMap, TType extends keyof TProtocolMap> {
  id: number;
  type: TType;
  data: GetDataType<TProtocolMap[TType]>;
  timestamp: number;
}
```

### `MessageHandler`

type. A function that answers one message type.

```ts
type MessageHandler<TProtocolMap, TType extends keyof TProtocolMap> = (
  message: Message<TProtocolMap, TType>
) => GetReturnType<TProtocolMap[TType]> | Promise<GetReturnType<TProtocolMap[TType]>>;
```

### `Messaging`

interface. One end of a typed link, as `defineMessaging` returns it.

```ts
interface Messaging<TProtocolMap> {
  sendMessage: <TType extends keyof TProtocolMap & string>(
    ...parameters: SendArguments<TProtocolMap, TType>
  ) => Promise<GetReturnType<TProtocolMap[TType]>>; // Sends a message and resolves with what the other end's handler returns. Rejects with what that handler threw, with a timeout, when the link closes, or when the signal of its options aborts.
  onMessage: <TType extends keyof TProtocolMap & string>(
    type: TType,
    handler: MessageHandler<TProtocolMap, TType>
  ) => RemoveListener; // Answers messages of one type. A type takes one handler; the returned function removes it.
  notify: <TType extends keyof TProtocolMap & string>(...parameters: SendArguments<TProtocolMap, TType>) => void; // Sends a message and does not wait for the answer. A link that is closed, or closes before the other end answers, is no error: the other end is gone and there is no one to tell, so nothing is left to reject unhandled. Any other failure goes to `onError`.
  removeAllListeners: () => void; // Removes every handler, leaving the link open.
  close: () => void; // Stops listening and rejects what is still waiting.
  drain: () => void; // Ends this end without failing what it asked: handlers are removed and new messages reject, but the answers still owed settle their requests, and the end stops listening once the last has come. A close of the link rejects them.
}
```

### `MessagingClosedError`

class. What a pending `sendMessage` rejects with when the link closes first.

```ts
class MessagingClosedError extends MessagingError {
  readonly name: string;
  constructor();
}
```

### `MessagingError`

class. What goes wrong at the messaging layer: a handler that threw (the sender rejects with its message), a message nobody handles, a timeout, or a frame that is not a message.

```ts
class MessagingError extends Error {
  readonly name: string;
}
```

### `MessagingOptions`

interface. How one end of a link reacts to what it cannot answer.

```ts
interface MessagingOptions {
  timeoutMilliseconds?: number; // A request unanswered for this long rejects; unlimited when absent.
  onUnhandled?: (frame: RequestFrame) => void; // A request whose type has no handler here is answered with an error; this also reports it.
  onError?: (error: Error) => void; // A frame that is neither a request nor a response, or a handler that threw.
  now?: () => number; // The current time for a request's timestamp.
  onClosed?: () => void; // The link closed: nothing more arrives, and what was waiting has been rejected.
  nextId?: () => number; // The id of the next request; a counter of this end's own when absent. Ends that take turns on one transport share one, so an answer meant for one never settles another's request.
  cancelMessage?: string; // The message that tells the other end to stop working on a request, sent with `{ requestId }` when the signal of its `sendMessage` aborts. When absent, the other end works on and its answer is dropped.
}
```

### `MessagingSetup`

interface. One end of a link: the link's transport, and how that end reacts.

```ts
interface MessagingSetup extends MessagingOptions {
  transport: Transport<Frame>;
}
```

### `ProtocolWithReturn`

interface. A message whose data is `TData` and whose handler answers `TReturn`, both JSON values or `void`, since they cross a link. The members only carry the types; they never exist at run time.

```ts
interface ProtocolWithReturn<TData extends WireValue, TReturn extends WireValue> {
  dataType?: TData;
  returnType?: TReturn;
}
```

Example:

```ts
enum PingType {
  greet = "greet",
  count = "count"
}
interface PingProtocol {
  [PingType.greet]: ProtocolWithReturn<{ name: string }, string>;
  [PingType.count]: ProtocolWithReturn<void, number>;
}
```

### `RemoveListener`

type. Removes the handler `onMessage` registered.

```ts
type RemoveListener = () => void;
```

### `RequestFrame`

type. A request frame, as `requestFrameSchema` parses it.

```ts
type RequestFrame = {
  id: number;
  type: string;
  data?: string | number | boolean | z.core.util.JSONType[] | { [key: string]: z.core.util.JSONType };
  timestamp?: number;
};
```

### `SendArguments`

type. `sendMessage("refresh")` for a message with no data, `sendMessage("greet", data)` for one with, and `sendMessage("greet", data, { signal })` for one that can be given up.

```ts
type SendArguments<TProtocolMap, TType extends keyof TProtocolMap> = [GetDataType<TProtocolMap[TType]>] extends [
  void | undefined
]
  ? [type: TType, data?: undefined, options?: SendOptions<GetReturnType<TProtocolMap[TType]>>]
  : [type: TType, data: GetDataType<TProtocolMap[TType]>, options?: SendOptions<GetReturnType<TProtocolMap[TType]>>];
```

### `SendOptions`

interface. What ends a `sendMessage` before it is answered. Nothing is required.

```ts
interface SendOptions<TAnswer> {
  signal?: AbortSignal | undefined; // Gives the message up when it aborts: `sendMessage` rejects with the signal's reason, as an aborted `fetch` does, and the other end is told to stop working on it.
  onLateAnswer?: ((answer: TAnswer) => void) | undefined; // Gets an answer that was already on its way when the signal aborted, to let go of what it holds. Without this it is dropped.
}
```

## Reference `intellij-svelte/extensions`

### `defineExtension`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `EnumValue`

type. An enum constant of the platform: its name.

```ts
type EnumValue<Type extends string> = string & {
  readonly [TYPE]?: Type;
};
```

### `ExtensionDefinition`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `ExtensionImplementation`

type. The methods an extension of a point gives: the abstract ones, and any other the platform lets it override.

```ts
type ExtensionImplementation<Name extends PointName> = ExtensionPoints[Name]["required"] &
  Partial<ExtensionPoints[Name]["optional"]>;
```

### `ExtensionOptions`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `Handle`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `IdeObject`

type. An object of the IDE an extension answers with: one it was passed, or one a bridge call made or returned. A method that must answer an object and gives none makes the IDE report an error.

```ts
type IdeObject<Type extends string> = ClassTyping<Type>;
```

### `MaybePromise`

type. What a method may return: the value, or a promise of it.

```ts
type MaybePromise<Value> = Value | Promise<Value>;
```

### `OutCollection`

type. A collection the platform passes for the method to fill: `add` puts into the IDE's own collection.

```ts
type OutCollection<Item> = JavaObject<"java.util.Collection"> & {
  add(item: Item): Promise<boolean>;
};
```

### `PointName`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `TaggedMap`

type. A `Map` the platform passes or takes.

```ts
type TaggedMap<Key, Value> = ReadonlyMap<Key, Value>;
```

## Reference `intellij-svelte/css`

### `acceptedValues`

function. The values a property takes, from the description of what it accepts: its keywords, its functions, the ways to write a color where it takes one, and `var()` for every property.

```ts
function acceptedValues(accepts: string): string[];
```

Example:

```ts
const values = acceptedValues("none | block | flex");
```

### `cssProperties`

function. Every property the engine supports, with what it accepts and does, the values to offer, and the tags that read it. `keys` are the style keys it writes: a part of a component reads only the properties that write a key it has.

```ts
function cssProperties(): {
  name: string;
  accepts: string;
  effect: string;
  values: string[];
  tags: readonly string[] | undefined;
  keys: readonly string[];
}[];
```

Example:

```ts
const names = cssProperties().map(({ name }) => name);
```

### `cssPseudoClasses`

function. Every pseudo-class a selector may name, with what it means and the tags it is about.

```ts
function cssPseudoClasses(): {
  name: string;
  description: string;
  tags: readonly string[] | undefined;
}[];
```

Example:

```ts
const names = cssPseudoClasses().map(({ name }) => name);
```

### `cssPseudoElements`

function. Every pseudo-element a selector may name: the parts of a component, with what each reads and the tags it is on.

```ts
function cssPseudoElements(): {
  name: string;
  description: string;
  tags: readonly string[];
  keys: readonly string[];
}[];
```

Example:

```ts
const names = cssPseudoElements().map(({ name }) => name);
```

### `cssTags`

function. The tags a stylesheet can use as selectors: one per component.

```ts
function cssTags(): readonly string[];
```

Example:

```ts
const tags = cssTags();
```

### `declarationProblem`

function. Why the host does nothing with a declaration, without the file and the selector.

```ts
function declarationProblem({ property, value }: { property: string; value: string }): string | null;
```

Example:

```ts
declarationProblem({ property: "position", value: "absolute" }); // "the property \"position\" does nothing here: ..."
```

### `declarationWarning`

function. The warning the build gives for a declaration the host does not understand, word for word: the file, the selector and the property, then the reason.

```ts
function declarationWarning(options: {
  file: string;
  selector: string;
  property: string;
  value: string;
}): string | null;
```

Example:

```ts
declarationWarning({ file: "a.css", selector: ".a", property: "position", value: "absolute" });
```

## Reference `intellij-svelte/css/previews`

### `CssCustomData`

interface. The CSS custom data a plugin already ships to the IDE (`css.customData` of VS Code, version 1.1): the properties it adds, and for each the values it allows. The same object feeds the IDE's own documentation and the rows here.

```ts
interface CssCustomData {
  properties: readonly {
    name: string;
    description?: string | undefined;
    values?: readonly { name: string; description?: string | undefined }[] | undefined;
  }[];
}
```

### `CssCustomProperty`

Same export as in [Reference `intellij-svelte/entrypoints`](#reference-intellij-svelteentrypoints)

### `cssCustomValues`

function. The discrete values a plugin declares for its own CSS properties, offered after `property:` in a stylesheet, a `<style>` block or a `style=` attribute. The values come from the plugin's CSS data (the `values` of a property), so the IDE's documentation and this completion read one source. Each row carries the value's description and its documentation links (the MDN page of a standard symbol, plus whatever `links` adds), and `decorate` may give it a picture.

```ts
function cssCustomValues({
  text,
  path,
  offset,
  data,
  links,
  decorate
}: {
  text: string;
  path: string;
  offset: number;
  data: CssCustomData;
  links?: ((subject: DocSubject) => readonly DocLink[]) | undefined;
  decorate?: ((value: { property: string; value: string }) => ValueDecoration | undefined) | undefined;
}): {
  detail?: string | undefined;
  image?:
    | {
        glyph: {
          fontFamily: string;
          fontFile?: string | undefined;
          fontWeight?: number | undefined;
          fontStyle?: "italic" | "normal" | "oblique" | undefined;
          color?: string | undefined;
          size?: number | undefined;
          codePoint: number;
        };
      }
    | {
        fontFamily: string;
        fontFile?: string | undefined;
        fontWeight?: number | undefined;
        fontStyle?: "italic" | "normal" | "oblique" | undefined;
        color?: string | undefined;
        size?: number | undefined;
        text: string;
        textDecoration?: "line-through" | "none" | "underline" | undefined;
      }
    | {
        svg: string;
      }
    | {
        png: string;
      }
    | {
        readonly svg: string;
        readonly png?: never;
      }
    | {
        readonly svg?: never;
        readonly png: string;
      }
    | undefined;
  imageId?: string | undefined;
  fontFamily?: string | undefined;
  label: string;
  insertText: string;
  replaceStart: number;
  replaceEnd: number;
  documentation?: string | undefined;
}[];
```

Example:

```ts
export default defineCompletion({
  filePatterns: ["*.svelte", "*.css"],
  triggerCharacters: [":", " "],
  run: ({ text, path, offset }) => cssCustomValues({ text, path, offset, data: cssData })
});
```

### `CssDataType`

enum. The value types a CSS `@property` `syntax` names, the one vocabulary in which a plugin declares what a custom property holds and in which the framework knows what each standard property takes. One of {@link CssDataType}.

```ts
const CssDataType = {
  ANGLE: "angle",
  COLOR: "color",
  CUSTOM_IDENT: "custom-ident",
  IMAGE: "image",
  INTEGER: "integer",
  LENGTH: "length",
  LENGTH_PERCENTAGE: "length-percentage",
  NUMBER: "number",
  PERCENTAGE: "percentage",
  RESOLUTION: "resolution",
  STRING: "string",
  TIME: "time",
  TRANSFORM_FUNCTION: "transform-function",
  TRANSFORM_LIST: "transform-list",
  URL: "url"
} as const;
```

Example:

```ts
const types = syntaxDataTypes("<length> | <percentage>");
types.includes(CssDataType.LENGTH); // true
types.includes(CssDataType.COLOR); // false
```

### `cssValueFunctionRows`

function. Rows that insert a function value, each with its picture, for the property the caret is in: gradients for the background and mask properties, shadows, `transform`, `filter` and `backdrop-filter`, `clip-path`, and the `cubic-bezier()` and `steps()` of the timing properties. They are rows of their own (not `enrich`), since the IDE offers no row for a function with its arguments.

```ts
function cssValueFunctionRows({ text, path, offset }: { text: string; path: string; offset: number }): {
  label: string;
  insertText: string;
  image: {
    svg: string;
  };
  replaceStart: number;
  replaceEnd: number;
}[];
```

Example:

```ts
export default defineCompletion({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path, offset }) => cssValueFunctionRows({ text, path, offset })
});
```

### `cssValueHover`

function. The picture of the value under the pointer, for a hover: the declaration's gradient, shadow, transform, filter, clip path or easing drawn as an image, over the range of the function it is on (the whole value when the pointer is on the property or between functions).

```ts
function cssValueHover({ text, path, offset }: { text: string; path: string; offset: number }): {
  start: number;
  end: number;
  html: string;
} | null;
```

Example:

```ts
export default defineHover({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path, offset }) => cssValueHover({ text, path, offset })
});
```

### `cssValueInlays`

function. A small picture before each value of style that has one: gradients, shadows, transforms, filters, clip paths and easings in a stylesheet, a `<style>` block or a `style=`.

```ts
function cssValueInlays({ text, path }: { text: string; path: string }): {
  offset: number;
  image: {
    svg: string;
  };
  width: number;
  height: number;
  tooltip: string;
}[];
```

Example:

```ts
export default defineInlayHints({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path }) => cssValueInlays({ text, path })
});
```

### `cssValuePreviews`

function. Pictures for the values the IDE's own CSS completion offers after `property:`, in a stylesheet, a `<style>` block or a `style=` attribute. Each row enriches the IDE's row of the same name, so no value shows twice and nothing the IDE already draws (colors, for one) is touched. Cursors, border and outline styles, text decorations, list markers, easing curves, `display`, `position`, `overflow`, the flex alignments, `visibility`, the font keywords and the generic font families have a picture. Drawn once per theme color and kept, so typing costs a lookup.

```ts
function cssValuePreviews({
  text,
  path,
  offset,
  foreground
}: {
  text: string;
  path: string;
  offset: number;
  foreground?: string | undefined;
}): Promise<
  | {
      label: string;
      detail?: string | undefined;
      image?:
        | {
            glyph: {
              fontFamily: string;
              fontFile?: string | undefined;
              fontWeight?: number | undefined;
              fontStyle?: "italic" | "normal" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
              codePoint: number;
            };
          }
        | {
            fontFamily: string;
            fontFile?: string | undefined;
            fontWeight?: number | undefined;
            fontStyle?: "italic" | "normal" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            text: string;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | {
            svg: string;
          }
        | {
            png: string;
          }
        | {
            readonly svg: string;
            readonly png?: never;
          }
        | {
            readonly svg?: never;
            readonly png: string;
          }
        | undefined;
      imageId?: string | undefined;
      fontFamily?: string | undefined;
      documentation?: string | undefined;
      priority?: number | undefined;
      sortText?: string | undefined;
      enrich?: boolean | undefined;
      insertText?: string | undefined;
      replaceStart?: number | undefined;
      replaceEnd?: number | undefined;
    }[]
  | {
      items: {
        label: string;
        detail?: string | undefined;
        image?:
          | {
              glyph: {
                fontFamily: string;
                fontFile?: string | undefined;
                fontWeight?: number | undefined;
                fontStyle?: "italic" | "normal" | "oblique" | undefined;
                color?: string | undefined;
                size?: number | undefined;
                codePoint: number;
              };
            }
          | {
              fontFamily: string;
              fontFile?: string | undefined;
              fontWeight?: number | undefined;
              fontStyle?: "italic" | "normal" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
              text: string;
              textDecoration?: "line-through" | "none" | "underline" | undefined;
            }
          | {
              svg: string;
            }
          | {
              png: string;
            }
          | {
              readonly svg: string;
              readonly png?: never;
            }
          | {
              readonly svg?: never;
              readonly png: string;
            }
          | undefined;
        imageId?: string | undefined;
        fontFamily?: string | undefined;
        documentation?: string | undefined;
        priority?: number | undefined;
        sortText?: string | undefined;
        enrich?: boolean | undefined;
        insertText?: string | undefined;
        replaceStart?: number | undefined;
        replaceEnd?: number | undefined;
      }[];
      images: Record<
        string,
        {
          svg: string;
        }
      >;
    }
>;
```

Example:

```ts
export default defineCompletion({
  filePatterns: ["*.svelte", "*.css"],
  triggerCharacters: [":", " "],
  run: ({ text, path, offset }) => cssValuePreviews({ text, path, offset })
});
```

### `cssVarCompletion`

function. The custom properties a `var(` can name at the caret, filtered and ordered by whether what each holds fits the property the `var()` is a value of ({@link cssVarFit }): the ones that fit first, the ones of unknown type last, the ones that do not fit left out, so `border-radius: var(--` never offers a colour. Each row carries the property's syntax, its picture and its page.

```ts
function cssVarCompletion({
  text,
  path,
  offset,
  properties
}: {
  text: string;
  path: string;
  offset: number;
  properties: readonly CssCustomProperty[];
}): {
  label: string;
  detail?: string | undefined;
  image?:
    | {
        glyph: {
          fontFamily: string;
          fontFile?: string | undefined;
          fontWeight?: number | undefined;
          fontStyle?: "italic" | "normal" | "oblique" | undefined;
          color?: string | undefined;
          size?: number | undefined;
          codePoint: number;
        };
      }
    | {
        fontFamily: string;
        fontFile?: string | undefined;
        fontWeight?: number | undefined;
        fontStyle?: "italic" | "normal" | "oblique" | undefined;
        color?: string | undefined;
        size?: number | undefined;
        text: string;
        textDecoration?: "line-through" | "none" | "underline" | undefined;
      }
    | {
        svg: string;
      }
    | {
        png: string;
      }
    | {
        readonly svg: string;
        readonly png?: never;
      }
    | {
        readonly svg?: never;
        readonly png: string;
      }
    | undefined;
  imageId?: string | undefined;
  fontFamily?: string | undefined;
  documentation?: string | undefined;
  priority?: number | undefined;
  sortText?: string | undefined;
  enrich?: boolean | undefined;
  insertText?: string | undefined;
  replaceStart?: number | undefined;
  replaceEnd?: number | undefined;
}[];
```

Example:

```ts
export default defineCompletion({
  filePatterns: ["*.svelte", "*.css"],
  triggerCharacters: ["(", "-"],
  run: ({ text, path, offset }) => cssVarCompletion({ text, path, offset, properties: TOKENS })
});
```

### `cssVarDiagnostics`

function. One problem for each `var()` whose custom property holds a type the property it is a value of does not take, such as a `<color>` in `border-radius`, on the name inside the `var()`. A name the plugin does not define, a syntax of unknown type, a non-standard property and a `var()` inside another function raise nothing.

```ts
function cssVarDiagnostics({
  text,
  path,
  properties
}: {
  text: string;
  path: string;
  properties: readonly CssCustomProperty[];
}): Diagnostic[];
```

Example:

```ts
export default defineDiagnostics({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path }) => cssVarDiagnostics({ text, path, properties: TOKENS })
});
```

### `cssVarFit`

function. Whether a custom property of a `syntax` can be the value of a standard `property`, read from the value types the syntax names and the ones the property's grammar takes. A `<custom-ident>` is unknown where the property has keywords, since it may be one of them. The same answer orders `var()` completion and raises the stylesheet diagnostic.

```ts
function cssVarFit({
  property,
  syntax
}: {
  property: string | undefined;
  syntax: string | undefined;
}): "fits" | "unfit" | "unknown";
```

Example:

```ts
cssVarFit({ property: "border-radius", syntax: "<color>" }); // "unfit"
cssVarFit({ property: "border-radius", syntax: "<length>" }); // "fits"
cssVarFit({ property: "border-radius", syntax: "*" }); // "unknown"
```

### `cssVarReferences`

function. Every `var(--name)` in the style of a file (a stylesheet, `<style>` blocks, `style=` attributes) with what the plugin defines for that name: how it fits the property it is a value of and its picture. One scan for the features that point at a `var()`: a gutter swatch, a hover, an inline hint, a diagnostic.

```ts
function cssVarReferences({
  text,
  path,
  properties
}: {
  text: string;
  path: string;
  properties: readonly CssCustomProperty[];
}): {
  callStart: number;
  start: number;
  end: number;
  name: string;
  property: string | undefined;
  defined: CssCustomProperty | undefined;
  fit: "fits" | "unfit" | "unknown";
  picture: string | undefined;
}[];
```

Example:

```ts
export default defineLineMarkers({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path }) =>
    cssVarReferences({ text, path, properties: TOKENS }).flatMap(({ start, picture }) =>
      picture === undefined ? [] : [{ offset: start, icon: { svg: picture } }]
    )
});
```

### `cssVarValueInlays`

function. A grey hint right before every `var(--name)` in style whose property resolves to something other than a color: `[4px]var(--corner-radius)`, `[5px 11px 6px 11px]var(--padding)`, `[1 | 0.8]var(--opacity)` when the light and dark themes differ. Colors with a gutter swatch get none. Each `var()` is found by {@link cssVarReferences }, so the hint, the swatch and the type-fit read the plugin's one list of custom properties.

```ts
function cssVarValueInlays({
  text,
  path,
  properties,
  isEnabled
}: {
  text: string;
  path: string;
  properties: readonly CssCustomProperty[];
  isEnabled?: boolean | undefined;
}): {
  offset: number;
  text: string;
  tooltip: string;
}[];
```

Example:

```ts
export default defineInlayHints({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path }) => cssVarValueInlays({ text, path, properties: TOKENS, isEnabled: settings.isHintsOn })
});
```

### `CursorFile`

interface. What a cursor file shows: a picture (`png` base64, or `svg` source) and its facts.

```ts
interface CursorFile {
  image: { png: string } | { svg: string };
  size: { width: number; height: number } | undefined; // In pixels; undefined for an SVG without a size.
  hotspot: { x: number; y: number } | undefined; // The file's own hotspot (a `.cur`); the one in the CSS wins.
  bytes: number;
  raster: Raster | undefined; // The raster, to mark the hotspot on; undefined for an SVG.
}
```

### `cursorHover`

function. The hover of a cursor in a stylesheet, a `<style>` block or a `style=`: on a `url()` the picture at its real size with the pointer's pixel marked, the file's size and the fallback keyword; on a name registered with `defineCursors` its picture. Null anywhere else.

```ts
function cursorHover(options: { text: string; path: string; offset: number }): Promise<{
  start: number;
  end: number;
  html: string;
} | null>;
```

Example:

```ts
export default defineHover({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path, offset }) => cursorHover({ text, path, offset })
});
```

### `cursorInlays`

function. A small picture before each `url()` of a `cursor` in a stylesheet, a `<style>` block or a `style=`: the cursor the file holds. A url whose file is missing or unreadable gets none.

```ts
function cursorInlays({ text, path }: { text: string; path: string }): Promise<
  {
    offset: number;
    image:
      | {
          png: string;
        }
      | {
          svg: string;
        };
    width: number;
    height: number;
    tooltip: string;
  }[]
>;
```

Example:

```ts
export default defineInlayHints({
  filePatterns: ["*.svelte", "*.css"],
  run: ({ text, path }) => cursorInlays({ text, path })
});
```

### `cursorUrlCompletion`

function. The files to offer inside `url()` of a `cursor`: the cursor pictures and folders next to the typed path, each file with its picture as the row's icon and its size and hotspot as the grey text. Undefined when the caret is not in one.

```ts
function cursorUrlCompletion({ text, path, offset }: { text: string; path: string; offset: number }): Promise<
  | {
      label: string;
      detail?: string | undefined;
      image?:
        | {
            glyph: {
              fontFamily: string;
              fontFile?: string | undefined;
              fontWeight?: number | undefined;
              fontStyle?: "italic" | "normal" | "oblique" | undefined;
              color?: string | undefined;
              size?: number | undefined;
              codePoint: number;
            };
          }
        | {
            fontFamily: string;
            fontFile?: string | undefined;
            fontWeight?: number | undefined;
            fontStyle?: "italic" | "normal" | "oblique" | undefined;
            color?: string | undefined;
            size?: number | undefined;
            text: string;
            textDecoration?: "line-through" | "none" | "underline" | undefined;
          }
        | {
            svg: string;
          }
        | {
            png: string;
          }
        | {
            readonly svg: string;
            readonly png?: never;
          }
        | {
            readonly svg?: never;
            readonly png: string;
          }
        | undefined;
      imageId?: string | undefined;
      fontFamily?: string | undefined;
      documentation?: string | undefined;
      priority?: number | undefined;
      sortText?: string | undefined;
      enrich?: boolean | undefined;
      insertText?: string | undefined;
      replaceStart?: number | undefined;
      replaceEnd?: number | undefined;
    }[]
  | undefined
>;
```

Example:

```ts
const rows = await cursorUrlCompletion({ text: ".a { cursor: url(./|", path: "C:/p/a.css", offset: 20 });
```

### `CustomCursor`

interface. A cursor a plugin adds, or a built-in one it draws its own way.

```ts
interface CustomCursor {
  image: Extract<WireImage, { svg: string } | { png: string }>; // The picture, `{ svg }` or `{ png }` (base64), as completion rows and hovers show it.
  hotspot?: { x: number; y: number } | undefined; // The pixel of the picture that is the pointer.
  description?: string | undefined; // One line for the hover.
}
```

### `customPropertyPicture`

function. The picture of a custom property's value, drawn from what its `syntax` says it holds, for its completion row, its gutter mark and its hover alike: a `<color>`, or a color a `syntax` of any type holds, is a swatch over a checkerboard (split light | dark when the two themes differ), a length on a radius property one rounded corner, one to four lengths on a property of the four sides (`padding`, `margin`, `border-width`) a box with edges that thick. Nothing for anything else.

```ts
function customPropertyPicture({
  property,
  defined
}: {
  property: string;
  defined: CssCustomProperty;
}): string | undefined;
```

Example:

```ts
customPropertyPicture({ property: "border-radius", defined: { name: "--radius", syntax: "<length>", light: "4px" } });
```

### `defineCursors`

function. Registers the cursors a plugin defines, by the name a stylesheet writes after `cursor:` (`-winui-hand`, `grab`...). Once, at the module's top level: every completion and hover of `intellij-svelte/css/previews` then knows them. A name that is also a CSS keyword is drawn with this picture instead of the built-in one; calling again replaces a name.

```ts
function defineCursors(table: Readonly<Record<string, CustomCursor>>): void;
```

Example:

```ts
defineCursors({ "-app-eyedropper": { image: { svg: "<svg .../>" }, hotspot: { x: 2, y: 14 } } });
```

### `loadCursorFile`

function. Reads a cursor file (`.cur`, `.ani` first frame, `.ico`, `.png`, `.svg`) as a picture, once per change of the file: the answer is kept until its modified time changes. Undefined when the file is missing or is not one of those.

```ts
function loadCursorFile(path: string): Promise<CursorFile | undefined>;
```

Example:

```ts
const file = await loadCursorFile("C:/project/assets/hand.cur");
const hotspot = file?.hotspot;
```

### `propertyDataTypes`

function. The value types a standard property takes, read from its grammar in the standards and in mdn-data.

```ts
function propertyDataTypes(property: string): string[] | undefined;
```

Example:

```ts
propertyDataTypes("border-radius"); // ["length", "length-percentage", "percentage"]
propertyDataTypes("display"); // [] (keywords only)
propertyDataTypes("--own"); // undefined
```

### `syntaxDataTypes`

function. The value types a `@property` `syntax` such as `<length> | <percentage>` or `<color>+` names, each with the types it can stand in for. Keywords and `*` name none.

```ts
function syntaxDataTypes(syntax: string): CssDataType[];
```

Example:

```ts
syntaxDataTypes("<length-percentage>"); // ["length-percentage", "length", "percentage"]
```

### `ValueDecoration`

type. What a plugin adds to one value's row beyond the name and description the data gives.

```ts
type ValueDecoration = Pick<CompletionItem, "image" | "imageId" | "fontFamily" | "detail" | "documentation">;
```

### `valuePicture`

function. The picture of a declaration's value, as an SVG document: gradients (`background`, `background-image`, `mask-image` ...), `box-shadow` and `text-shadow`, `transform`, `translate`, `rotate` and `scale`, `filter` and `backdrop-filter`, the shapes of `clip-path`, `shape-outside`, `border-shape` and `offset-path`, `corner-shape`, the `cubic-bezier()`, `steps()` and `linear()` of `transition` and `animation`, and the `font` shorthand and `font-family` list set in their font. An `if()` is drawn as its first branch that has a picture.

```ts
function valuePicture({
  property,
  value,
  scale
}: {
  property: string;
  value: string;
  scale?: number;
}): string | undefined;
```

Example:

```ts
valuePicture({ property: "background", value: "linear-gradient(90deg, red, blue)" }); // "<svg ...>"
```

### `VarFit`

enum. Whether a custom property's value can be used for a property. One of {@link VarFit}.

```ts
const VarFit = {
  FITS: "fits",
  UNFIT: "unfit",
  UNKNOWN: "unknown"
} as const;
```

Example:

```ts
const fit = cssVarFit({ property: "color", syntax: "<color>" });
if (fit === VarFit.UNFIT) {
  return;
}
rows.push(fit === VarFit.FITS ? best : last);
```

### `varValueHint`

function. The text of the hint drawn before a `var(--name)`: the value the property resolves to, or `light | dark` when the themes differ. A color with a gutter swatch gets none, since the swatch already shows it ({@link customPropertyPaints }), and nor does a property with no value.

```ts
function varValueHint(property: HintedProperty):
  | {
      text: string;
      full: string;
    }
  | undefined;
```

Example:

```ts
varValueHint({ syntax: "<length>{1,4}", light: "4px" }); // "4px"
varValueHint({ syntax: "<number>", light: "1", dark: "0.8" }); // "1 | 0.8"
varValueHint({ syntax: "<color>", light: "#fff" }); // undefined
varValueHint({ syntax: "<color>", light: "var(--other)" }); // "var(--other)", which no swatch can show
```

## Reference `intellij-svelte/testing`

### `clickGutter`

function. Clicks what a gutter provider drew, as the user would: a line marker, one of its menu entries or a line of a gutter text column, by the `clickId` `runProvider` answered with. Its `onClick` runs with the file, line and offset given; one that throws is reported, as in the IDE.

```ts
function clickGutter({
  clickId,
  line,
  path,
  offset
}: {
  clickId: string;
  line: number;
  path?: string;
  offset?: number;
}): Promise<void>;
```

Example:

```ts
const [marker] = await runProvider({ kind: "markers", provider: markers, document: { text: "# Title" } });
await clickGutter({ clickId: marker?.clickId ?? "", line: 0 });
await clickGutter({ clickId: marker?.menu[0]?.clickId ?? "", line: 0, offset: 2 });
```

### `createFakeIde`

function. A plugin running against an IDE that is a few lines of code, over an in-memory link: the host's end records everything the plugin sends and lets a test play the IDE (open a tool window, click, run an action, change a file).

```ts
function createFakeIde({ documents, answers, ...definition }?: FakeIdeOptions): Promise<{
  bookmarks: {
    groups: {
      name: string;
      isDefault: boolean;
      bookmarks: {
        path: string;
        line: number | null;
        title: string;
        mnemonic:
          | "0"
          | "1"
          | "2"
          | "3"
          | "4"
          | "5"
          | "6"
          | "7"
          | "8"
          | "9"
          | "A"
          | "B"
          | "C"
          | "D"
          | "E"
          | "F"
          | "G"
          | "H"
          | "I"
          | "J"
          | "K"
          | "L"
          | "M"
          | "N"
          | "O"
          | "P"
          | "Q"
          | "R"
          | "S"
          | "T"
          | "U"
          | "V"
          | "W"
          | "X"
          | "Y"
          | "Z"
          | null;
      }[];
    }[];
    watched: Set<import("../protocol/areas/web/data/bookmarks.ts").WatchTopic>;
    changed(): Promise<void>;
    visit(file: string): Promise<void>;
    closeFile(file: string, closedAt?: number): Promise<void>;
    setRecentProjects(recent: import("../protocol/areas/web/data/bookmarks.ts").RecentProject[]): void;
  };
  files: Map<
    string,
    {
      text: string;
      version: number;
    }
  >;
  changeDocument(path: string, text: string): Promise<void>;
  closeEditor(path: string): Promise<void>;
  downloads: {
    transfers: {
      transferId: number;
      title: string;
      url: string;
      path: string;
      method: string;
      headers: {
        name: string;
        value: string;
      }[];
      body: string | null;
      offset: number;
      connectTimeout?: number | undefined;
      readTimeout?: number | undefined;
      redirectLimit?: number | undefined;
      useProxy?: boolean | undefined;
      forceHttps?: boolean | undefined;
    }[];
    opened: string[];
    shown: string[];
    pickSavePath(savePath: string | null): void;
    respond({
      content,
      contentDisposition,
      totalBytes,
      isPartial
    }: {
      content: string;
      contentDisposition?: string | null;
      totalBytes?: number;
      isPartial?: boolean;
    }): Promise<void>;
    fail({
      failure,
      status
    }: {
      failure: import("../protocol/areas/web/data/downloads.ts").TransferFailure;
      status?: number;
    }): Promise<void>;
  };
  choosers: {
    mode: "directory" | "open" | "save";
    isMultiple: boolean;
    extensions: string[];
    showHiddenFiles: boolean;
    title?: string | undefined;
    description?: string | undefined;
    startPath?: string | undefined;
    suggestedName?: string | undefined;
  }[];
  chooseFiles(...paths: string[]): void;
  setWindowState(state: Partial<import("../protocol/areas/web/data/files.ts").WindowState>): Promise<void>;
  keepStorage(): {
    properties: Map<string, string>;
    secrets: Map<string, string>;
  };
  canvasBatches: (string | number)[][];
  canvasCopies: {
    id: number;
    source: number;
    image: number;
  }[];
  textMeasurements: string[];
  canvasFrames: {
    id: number;
    width: number;
    height: number;
    isOpaque: boolean;
    pixels: Uint8Array;
  }[];
  microphones: {
    audioId: number;
    sampleRate: number;
    deviceId: string | null;
  }[];
  closedAudio: number[];
  setMediaDevices(...next: import("../protocol/areas/web/runtime/media.ts").MediaDevice[]): void;
  chooseMediaSource(source: import("../protocol/areas/web/runtime/media.ts").MediaSource | null): void;
  setDisplayFrame(png: Uint8Array | null): void;
  failMicrophone(next: import("../protocol/areas/platform/audio.ts").AudioFailure | null): void;
  sendMicrophoneAudio({ pcm, level }: { pcm: Uint8Array; level?: number }): Promise<void>;
  endMicrophone(error: import("../protocol/areas/platform/audio.ts").AudioFailure): Promise<void>;
  setPlugin(changes?: Partial<import("../web-apis/runtime/environment/plugin-info.ts").PluginInfo>): void;
  setOptionsPage(isThere: boolean): void;
  setProxy(next: import("../protocol/areas/web/runtime/runtime.ts").HostProxy): void;
  pluginWatches: boolean[];
  uninstallUrls: (string | null)[];
  idleWatches: {
    watchId: number;
    threshold: number | null;
  }[];
  changeIdleState(state: import("../enums.ts").UserIdleState, watchId?: number): Promise<void>;
  appBadges: (string | null)[];
  contextMenuItems: () => {
    id: string;
    parentId: string | null;
    type: "checkbox" | "normal" | "radio" | "separator";
    title: string;
    isSelected: boolean;
    isEnabled: boolean;
    isVisible: boolean;
    icon?: string | undefined;
    actionId?: string | undefined;
    contexts: ("all" | "editor" | "file" | "selection" | "tab")[];
    groups: string[];
  }[];
  clickContextMenu(
    id: string,
    place?: Partial<Omit<import("../protocol/areas/web/windows/commands.ts").MenuClick, "id">>
  ): Promise<void>;
  loadedDocuments: {
    url: string;
    allow: string[];
  }[];
  postedToDocument: unknown[];
  closedDocuments: true[];
  failDocument(next: Error | null): void;
  sendFromDocument(message: Record<string, string | number>): Promise<void>;
  openSidePanels: Set<string>;
  searchQueries: {
    text: string;
    view: import("../enums.ts").SearchView;
  }[];
  enterOmnibox(text: string): Promise<void>;
  cancelOmnibox(): Promise<void>;
  loadedWindows: {
    url: string;
    width: number;
    height: number;
  }[];
  closedWindows: true[];
  failWindow(next: Error | null): void;
  closeWindowByHand(): Promise<void>;
  printJobs: {
    printerId: string;
    contentType: string;
    document: string;
    copies: number;
  }[];
  setPrinters(...next: import("../web-apis/index.ts").Printer[]): void;
  setScreens(next: import("../protocol/areas/web/windows/screens.ts").HostScreens): void;
  tabs: {
    reloaded: number[];
    open(file: string): Promise<number>;
    close(tabId: number): Promise<void>;
  };
  host: import("../protocol/link.js").IdeLink;
  commits: {
    ops: (
      | {
          op: "create";
          id: number;
          tag: string;
        }
      | {
          op: "set";
          id: number;
          name: string;
          value: import("zod").JSONType;
        }
      | {
          op: "unset";
          id: number;
          name: string;
        }
      | {
          op: "children";
          id: number;
          children: number[];
        }
      | {
          op: "listen";
          id: number;
          event: string;
        }
      | {
          op: "unlisten";
          id: number;
          event: string;
        }
      | {
          op: "dispose";
          id: number;
        }
    )[];
    root?:
      | {
          surface: string;
          id: number;
        }
      | undefined;
  }[];
  messages: SentMessage[];
  unanswered: string[];
  ops: (
    | {
        op: "create";
        id: number;
        tag: string;
      }
    | {
        op: "set";
        id: number;
        name: string;
        value: import("zod").JSONType;
      }
    | {
        op: "unset";
        id: number;
        name: string;
      }
    | {
        op: "children";
        id: number;
        children: number[];
      }
    | {
        op: "listen";
        id: number;
        event: string;
      }
    | {
        op: "unlisten";
        id: number;
        event: string;
      }
    | {
        op: "dispose";
        id: number;
      }
  )[];
  sent(type: string): unknown[];
  answer<Type extends keyof IdeProtocolMap>(
    type: Type,
    handler: MessageHandler<IdeProtocolMap, Type>
  ): import("../messaging/protocol-map.js").RemoveListener;
  openSurface(surface: string): Promise<void>;
  closeSurface(surface: string): Promise<void>;
  fireEvent({ id, name, payload }: { id: number; name: string; payload?: Json }): Promise<void>;
  performAction(actionId: string, context?: Partial<ActionContext>): Promise<void>;
  settle: () => Promise<void>;
  close(): Promise<void>;
  stop(): Promise<void>;
}>;
```

Example:

```ts
const ide = await createFakeIde({ actions: { greet: () => notify("hi") }, documents: { "/a.txt": "hello" } });
await ide.performAction("greet");
console.log(ide.messages.map(({ type }) => type));
await ide.stop();
```

### `FakeIdeOptions`

type. What `createFakeIde` takes: what the plugin is made of, and the files the fake IDE holds.

```ts
type FakeIdeOptions = PluginDefinition &
  Pick<RunOptions, "onError" | "setup"> & {
    readonly documents?: Readonly<Record<string, string>>;
    readonly answers?: FakeIdeAnswers;
  };
```

### `findUnnamedWidgets`

function. Replays what a plugin drew and returns every button, field, list or other element the user operates that has no `label`, text, `tooltip`, `placeholder` or icon: the ones a screen reader says nothing about.

```ts
function findUnnamedWidgets(operations: readonly Operation[]): {
  id: number;
  tag: Tag;
}[];
```

Example:

```ts
assert.deepEqual(findUnnamedWidgets(ide.ops), []);
```

### `runProvider`

function. Asks a provider what the IDE would ask it, over the real message and schema, so a test sees what the host would: defaults filled in, a wrong shape refused, a failing provider answered with nothing. Host calls the provider makes are answered from `answers`; `readDocument` serves the document under test and `readSecret` finds nothing, and any other call nobody answered makes this throw, naming the call.

```ts
function runProvider(request: ProviderRequest<"diagnostics">): Promise<Answer<typeof DiagnosticsMessageType.DIAGNOSE>>;
function runProvider(request: ProviderRequest<"inlays">): Promise<Answer<typeof InlaysMessageType.INLAYS>>;
function runProvider(request: ProviderRequest<"completion">): Promise<Answer<typeof CompletionMessageType.COMPLETE>>;
function runProvider(request: ProviderRequest<"hover">): Promise<Answer<typeof HoverMessageType.HOVER>>;
function runProvider(request: ProviderRequest<"references">): Promise<Answer<typeof ReferencesMessageType.REFERENCES>>;
function runProvider(request: ProviderRequest<"markers">): Promise<Answer<typeof LineMarkersMessageType.LINE_MARKERS>>;
function runProvider(
  request: ProviderRequest<"gutter-text">
): Promise<Answer<typeof GutterTextMessageType.GUTTER_TEXT>>;
function runProvider(request: ProviderRequest<"colors">): Promise<Answer<typeof ColorsMessageType.DOCUMENT_COLORS>>;
```

Example:

```ts
const found = await runProvider({ kind: "diagnostics", provider: diagnostics, document: { text: "a TODO" } });
assert.equal(found[0]?.message, "A todo is left");
// a provider that reads the theme: answer the host call
await runProvider({
  kind: "inlays",
  provider: inlays,
  document: { text: "" },
  answers: { readThemeColors: () => colors }
});
// a gutter provider: what a click on an icon runs is reached with clickGutter
const [marker] = await runProvider({ kind: "markers", provider: markers, document: { text: "# Title" } });
```

### `SentMessage`

interface. A message the plugin sent to the IDE, in the order it was sent.

```ts
interface SentMessage {
  type: string;
  data: unknown;
}
```

### `TestDocument`

interface. A file for a provider to look at; only the text is required.

```ts
interface TestDocument {
  text: string;
  path?: string; // The absolute path; `/test/file.txt` when left out.
  languageId?: string; // The id of the IDE's language for the file; `text` when left out.
  version?: number;
  offset?: number; // Where the caret or the pointer is, for completion and hover; the end of the text when left out.
}
```

### `UnnamedWidget`

interface. An element the user operates that a screen reader would find without a name.

```ts
interface UnnamedWidget {
  id: number; // The element's id in the host's tree.
  tag: Tag; // What it is.
}
```

## Reference `intellij-svelte/vite`

### `intellijSvelte`

function. The Vite plugin that turns a plugin's sources into what the Node process runs: `.svelte` files and rune modules are compiled for the client runtime, after the preprocessors of the project's `svelte.config.*`, Svelte resolves to its browser build, and the files of its runtime that assume a real DOM are read with the edits of `runtime-patch.ts`.

```ts
function intellijSvelte(): Plugin<any>;
```

Example:

```ts
export default { plugins: [intellijSvelte()] };
```

## Reference `intellij-svelte/preprocess`

### `intellijDiagnostics`

function. The two halves of the editor setup for a plugin's `<style>`: Svelte's plain compiler cannot see that `<Panel class="row">` is the element `.row` styles, so it warns `css_unused_selector` for every rule. The preprocessor checks each component with its instances written as elements, and the `warningFilter` keeps only the warning for a selector that matches nothing even so; it drops the accessibility warnings, which are about HTML. One call in `svelte.config.js`:

```ts
function intellijDiagnostics(): {
  preprocess: {
    name: string;
    script({
      content,
      markup
    }: {
      content: string;
      attributes: Record<string, string | boolean>;
      markup: string;
      filename?: string;
    }): undefined;
    style({
      markup,
      filename
    }: {
      content: string;
      attributes: Record<string, string | boolean>;
      markup: string;
      filename?: string;
    }): undefined;
  };
  warningFilter: ({ code, message, filename }: Warning) => boolean;
};
```

Example:

```ts
export default { preprocess: [intellijDiagnostics()] };
```

## Reference `intellij-svelte/pages`

### `noticeRestartInputs`

function. Says one line, once per input, when a file a running dev server cannot apply changes; nothing is reloaded or restarted. A path that does not exist is left out.

```ts
function noticeRestartInputs({ inputs, say }: { inputs: readonly RestartInput[]; say?: (line: string) => void }): {
  stop(): void;
};
```

Example:

```ts
noticeRestartInputs({ inputs: [{ path: "scripts/dev.ts", advice: "restart `dev` to apply it" }] });
```

### `PagesOptions`

interface. What the dev server of web view pages serves.

```ts
interface PagesOptions {
  root: string; // The project: dependencies resolve from it, and its files are watched.
  pages: string; // The folder the root of the server's URLs is.
  port: number;
  alias?: Readonly<Record<string, string>>; // Import specifiers or prefixes and the files or folders they stand for; the first that matches wins.
  watch?: readonly string[]; // Folders outside the root that hold sources of the pages.
  publicFolder?: string; // A folder of files served as they are.
  routes?: Readonly<Record<string, string>>; // URL path suffixes answered by one file each.
  transform?: string; // A module that makes JavaScript or CSS of files that are no component, read again as it changes. Its default export takes `{ id, source }` and returns `{ code, inputs }`, `{ css, inputs }` or nothing to leave the file as is.
  compile?: readonly string[]; // Suffixes of script files that go to `transform` instead of being only type stripped.
}
```

### `RestartInput`

interface. An input a running dev server cannot apply: where it is, and what to do about a change to it.

```ts
interface RestartInput {
  path: string; // A file, or a folder watched with everything under it.
  advice: string; // What to do, said after the changed file's name.
}
```

### `servePages`

function. Serves web view pages with hot swapping, on `web-hot` (built with `cargo` when missing). An open page is never reloaded.

```ts
function servePages(options: PagesOptions): Promise<{
  origin: string;
  exited: Promise<number | null>;
  close(): Promise<void>;
}>;
```

Example:

```ts
const server = await servePages({ root: ".", pages: "webview", port: 5199 });
```

## Reference `intellij-svelte/grammar`

### `choice`

function. The first alternative that matches, tried in the order written, so write the longer of two that start alike first.

```ts
function choice(...members: readonly RuleInput[]): {
  type: "choice";
  members: RuleExpression[];
};
```

Example:

```ts
choice(ref.call, ref.identifier);
```

### `cut`

const. Inside `seq`: what came before is enough to know this is the construct. From here on a missing part is reported as an error on this node, instead of giving up on it, so write it after a keyword or an opening bracket.

```ts
const cut: RuleExpression;
```

Example:

```ts
seq("if", cut, "(", ref.expression, ")", ref.block);
```

### `defineGrammar`

function. A language's grammar, for `languages[].grammar`. Tokens are regular expressions: the longest match wins, a literal of the rules wins a tie, then the order written. The first rule is the whole file; every other rule makes a node of the syntax tree unless `hidden` lists it.

```ts
function defineGrammar<TokenName extends string, RuleName extends string>({
  tokens,
  rules,
  hidden,
  folds,
  structure,
  declarations,
  references: uses,
  scopes,
  exports,
  format,
  quotes,
  sample,
  template
}: {
  tokens: Readonly<Record<TokenName, RegExp | TokenDefinition>>;
  rules: Readonly<Record<RuleName, (references: References<NoInfer<TokenName | RuleName>>) => RuleInput>>;
  hidden?: readonly NoInfer<RuleName>[];
  folds?: readonly NoInfer<RuleName>[];
  structure?: Readonly<Partial<Record<NoInfer<RuleName>, NoInfer<TokenName | RuleName>>>>;
  declarations?: Readonly<Partial<Record<NoInfer<RuleName>, NoInfer<TokenName>>>>;
  references?: Readonly<Partial<Record<NoInfer<RuleName>, NoInfer<TokenName>>>>;
  scopes?: readonly NoInfer<RuleName>[];
  exports?: readonly NoInfer<RuleName>[];
  format?: Omit<GrammarFormat, "indent" | "wrap" | "align"> & {
    readonly indent?: NoInfer<RuleName>[];
    readonly wrap?: Readonly<Partial<Record<NoInfer<RuleName>, WrapStyle>>>;
    readonly align?: NoInfer<RuleName>[];
  };
  quotes?: readonly string[];
  sample?: string;
  template?: {
    readonly content: NoInfer<TokenName>;
    readonly language: string;
  };
}): {
  tokens: {
    name: string;
    pattern: {
      source: string;
      flags: string;
    };
    isSkipped: boolean;
    color:
      | "BLOCK_COMMENT"
      | "BRACES"
      | "BRACKETS"
      | "CLASS_NAME"
      | "COMMA"
      | "CONSTANT"
      | "DOC_COMMENT"
      | "DOT"
      | "FUNCTION_CALL"
      | "FUNCTION_DECLARATION"
      | "IDENTIFIER"
      | "KEYWORD"
      | "LABEL"
      | "LINE_COMMENT"
      | "LOCAL_VARIABLE"
      | "MARKUP_ATTRIBUTE"
      | "MARKUP_TAG"
      | "METADATA"
      | "NUMBER"
      | "OPERATION_SIGN"
      | "PARAMETER"
      | "PARENTHESES"
      | "PREDEFINED_SYMBOL"
      | "SEMICOLON"
      | "STRING"
      | "VALID_STRING_ESCAPE"
      | null;
  }[];
  rules: {
    name: string;
    isHidden: boolean;
    body: RuleExpression;
  }[];
  folds: string[];
  structure: {
    rule: string;
    name: string;
  }[];
  declarations: {
    rule: string;
    name: string;
  }[];
  references: {
    rule: string;
    name: string;
  }[];
  scopes: string[];
  exports: string[];
  format: {
    indent: string[];
    spaceAround: string[];
    spaceBefore: string[];
    spaceAfter: string[];
    noSpaceBefore: string[];
    noSpaceAfter: string[];
    wrap: Record<string, "always" | "chopDown" | "ifLong">;
    align: string[];
  } | null;
  quotes: string[];
  sample: string | null;
  template: {
    content: string;
    language: string;
  } | null;
};
```

Example:

```ts
export const toy = defineGrammar({
  tokens: { space: { pattern: /\s+/, isSkipped: true }, name: /[a-z]+/ },
  rules: { file: ref => repeat(ref.set), set: ref => seq("set", cut, ref.name, ";") },
  declarations: { set: "name" }
});
```

### `Grammar`

type. A grammar as data, as `defineGrammar` returns it.

```ts
type Grammar = {
  tokens: { name: string; pattern: { source: string; flags: string; }; isSkipped: boolean; color: "BLOCK_COMMENT" | "BRACES" | "BRACKETS" | "CLASS_NAME" | "COMMA" | "CONSTANT" | "DOC_COMMENT" | "DOT" | ... 18 more ... | null; }[];
  rules: { name: string; isHidden: boolean; body: RuleExpression; }[];
  folds: string[];
  structure: { rule: string; name: string; }[];
  declarations: { rule: string; name: string; }[]; // (default: [])
  references: { rule: string; name: string; }[]; // (default: [])
  scopes: string[]; // (default: [])
  exports: string[]; // (default: [])
  format: { indent: string[]; spaceAround: string[]; spaceBefore: string[]; spaceAfter: string[]; noSpaceBefore: string[]; noSpaceAfter: string[]; wrap: Record<string, "ifLong" | "chopDown" | "always">; align: string[]; } | null; // (default: null)
  quotes: string[]; // (default: [])
  sample: string | null; // (default: null)
  template: { content: string; language: string; } | null; // (default: null)
};
```

### `GrammarFormat`

type. How the IDE's formatter lays a language out.

```ts
type GrammarFormat = {
  indent?: string[]; // (default: [])
  spaceAround?: string[];
  spaceBefore?: string[];
  spaceAfter?: string[];
  noSpaceBefore?: string[];
  noSpaceAfter?: string[];
  wrap?: Record<string, "ifLong" | "chopDown" | "always">; // The rules whose items wrap, and when; the right margin is the code style's.
  align?: string[]; // The rules whose items on lines of their own line up under the first. (default: [])
};
```

### `operators`

function. Binary operators over an operand, loosest level first. It is a whole rule, and makes a node named after the rule for each operator applied: `1 + 2 * 3` is a `binary` of `1` and a `binary` of `2 * 3`.

```ts
function operators({ operand, levels }: { operand: RuleInput; levels: readonly Precedence[] }): {
  type: "operators";
  operand: RuleExpression;
  levels: (
    | {
        operators: readonly string[];
        isRightAssociative: false;
      }
    | {
        operators: readonly string[];
        isRightAssociative: true;
      }
  )[];
};
```

Example:

```ts
binary: ref => operators({ operand: ref.primary, levels: [{ left: ["+", "-"] }, { right: ["**"] }] });
```

### `optional`

function. The content or nothing.

```ts
function optional(content: RuleInput): {
  type: "optional";
  content: RuleExpression;
};
```

Example:

```ts
seq("return", optional(ref.expression), ";");
```

### `Precedence`

type. One precedence level of {@link operators}: the operators and the way a chain of them groups.

```ts
type Precedence =
  | {
      readonly left: readonly string[];
    }
  | {
      readonly right: readonly string[];
    };
```

### `References`

type. What a rule function gets: a reference to each token and rule, by name.

```ts
type References<Name extends string> = Readonly<Record<Name, RuleExpression>>;
```

### `repeat`

function. The content any number of times, none included. A repeat of rules, such as statements, also recovers: text that starts none of them is marked as an error and parsing goes on after it.

```ts
function repeat(content: RuleInput): {
  type: "repeat";
  content: RuleExpression;
  min: 0;
};
```

Example:

```ts
seq("{", repeat(ref.statement), "}");
```

### `repeat1`

function. The content one time or more.

```ts
function repeat1(content: RuleInput): {
  type: "repeat";
  content: RuleExpression;
  min: 1;
};
```

Example:

```ts
repeat1(ref.digit);
```

### `RuleExpression`

type. What a rule matches.

```ts
type RuleExpression =
  | {
      readonly type: typeof RuleType.LITERAL;
      readonly value: string;
    }
  | {
      readonly type: typeof RuleType.REF;
      readonly name: string;
    }
  | {
      readonly type: typeof RuleType.SEQ;
      readonly members: readonly RuleExpression[];
    }
  | {
      readonly type: typeof RuleType.CHOICE;
      readonly members: readonly RuleExpression[];
    }
  | {
      readonly type: typeof RuleType.REPEAT;
      readonly content: RuleExpression;
      readonly min: 0 | 1;
    }
  | {
      readonly type: typeof RuleType.OPTIONAL;
      readonly content: RuleExpression;
    }
  | {
      readonly type: typeof RuleType.CUT;
    }
  | {
      readonly type: typeof RuleType.OPERATORS;
      readonly operand: RuleExpression;
      readonly levels: readonly OperatorLevel[];
    };
```

### `RuleInput`

type. What a rule helper takes: a literal as a string, a `ref.name` reference, or another helper's result.

```ts
type RuleInput = string | RuleExpression;
```

### `seq`

function. Each part, one after the other.

```ts
function seq(...members: readonly RuleInput[]): {
  type: "seq";
  members: RuleExpression[];
};
```

Example:

```ts
seq("let", cut, ref.identifier, "=", ref.expression, ";");
```

### `TokenColor`

Same export as in [Reference `intellij-svelte/enums`](#reference-intellij-svelteenums)

### `TokenDefinition`

interface. A token with more to say than its pattern.

```ts
interface TokenDefinition {
  pattern: RegExp;
  color?: TokenColor; // The editor's color for it. A comment color also makes a skipped token a comment.
  isSkipped?: boolean; // The rules never see it: spacing and comments.
}
```

### `WrapStyle`

enum. When the formatter puts the items of a node on lines of their own. A value of {@link WrapStyle}.

```ts
const WrapStyle = {
  IF_LONG: "ifLong",
  CHOP_DOWN: "chopDown",
  ALWAYS: "always"
} as const;
```

## Internal `intellij-svelte/web-apis`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `installWebApis`

function. Puts the web APIs where a browser has them: `Notification`, `localStorage`, `sessionStorage`, `matchMedia`, `alert`, `confirm`, `prompt`, `open`, the file pickers and their handles on the global scope and `navigator.clipboard`. The entry the build generates calls this once; a plugin that prefers explicit imports takes the same objects from `intellij-svelte/web-apis` and bundles only those.

```ts
function installWebApis(): void;
```

## Internal `intellij-svelte/language`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `completionFeature`

function. Answers the host's `complete` with a provider's suggestions; one that does not say what it replaces replaces the word that ends at the caret, with its label.

```ts
function completionFeature(
  providers: Readonly<Record<string, Pick<CompletionOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

### `diagnosticsFeature`

function. Answers the host's `diagnose` with the problems a provider finds, each fix's `command` kept for `fixCommand`.

```ts
function diagnosticsFeature(
  providers: Readonly<Record<string, Pick<DiagnosticsOptions, "options" | "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

### `hoverFeature`

function. Answers the host's `hover` with a provider's documentation for a place in a document.

```ts
function hoverFeature(
  providers: Readonly<Record<string, Pick<HoverOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

### `iconProviderFeature`

function. Answers the host's `fileIcon` with a provider's icon.

```ts
function iconProviderFeature(
  providers: Readonly<Record<string, Pick<IconProviderOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [iconProviderFeature({ status: icons })] });
```

### `inlaysFeature`

function. Answers the host's `inlays` with the pictures a provider puts in a document.

```ts
function inlaysFeature(
  providers: Readonly<Record<string, Pick<InlayHintsOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

### `inlineCompletionFeature`

function. Answers the host's questions for ghost text. A provider's `signal` aborts when the host cancels (the user typed on, moved or dismissed the suggestion), when it fails or takes too long, and when the feature stops.

```ts
function inlineCompletionFeature(
  providers: Readonly<Record<string, Pick<InlineCompletionOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [inlineCompletionFeature({ words: inlineCompletion })] });
```

### `intentionsFeature`

function. Answers the host's `intentions` with a provider's actions for the caret, each `command` kept for `fixCommand`.

```ts
function intentionsFeature(
  providers: Readonly<Record<string, Pick<CodeActionsOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

### `referencesFeature`

function. Answers the host's `references` with the links a provider finds in a document.

```ts
function referencesFeature(
  providers: Readonly<Record<string, Pick<ReferencesOptions, "run">>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

### `typingFeature`

function. Answers the host's `typed` with the edits of a provider's `onTyped`. The next character typed in the same file aborts the `signal` of the one before it, whose edits are then dropped.

```ts
function typingFeature(
  providers: Readonly<Record<string, Pick<TypingRulesOptions, "onTyped">>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [typingFeature({ markdown: typing })] });
```

## Internal `intellij-svelte/i18n`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `BidiDirection`

enum. The `@@bidi_dir` values. One of `BidiDirection`'s values.

```ts
const BidiDirection = {
  LTR: "ltr",
  RTL: "rtl"
} as const;
```

### `bidiOf`

function. Which way text of `locale` runs.

```ts
function bidiOf(locale: string): "ltr" | "rtl";
```

### `catalogSchema`

const. A `_locales/<locale>/messages.json`: message name to entry, the shape `chrome.i18n` reads.

```ts
const catalogSchema: ZodRecord;
```

### `formatMessage`

function. Fills one message the way `chrome.i18n.getMessage` does: `$name$` is the placeholder of that name (matched without regard to case) whose `content` may itself hold `$1`..`$9`, `$1`..`$9` is a substitution, `$$` is a dollar sign.

```ts
function formatMessage({ entry, substitutions }: { entry: CatalogEntry; substitutions?: Substitutions }): string;
```

### `localeChain`

function. The locales to try for `locale`, as Chrome does: `xx_YY`, then `xx`, then the default locale.

```ts
function localeChain({ locale, defaultLocale }: { locale: string; defaultLocale: string }): string[];
```

### `normalizeLocale`

function. A locale as `_locales` folders spell it: `en_US`, `he`, `pt_BR`.

```ts
function normalizeLocale(locale: string): string;
```

### `parseCatalog`

function. Checks the text of a `messages.json`.

```ts
function parseCatalog({ text, file }: { text: string; file: string }): Record<
  string,
  {
    message: string;
    description?: string | undefined;
    placeholders?:
      | Record<
          string,
          {
            content: string;
            example?: string | undefined;
          }
        >
      | undefined;
  }
>;
```

### `setUILanguage`

function. Records the language the host reported and tells everyone who listens; the host calls it on connect.

```ts
function setUILanguage(language: string): void;
```

## Internal `intellij-svelte/messaging`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `requestFrameSchema`

const. A request as it travels over a transport, as

```ts
const requestFrameSchema: ZodObject;
```

### `ResponseFrame`

type. A response frame, as `responseFrameSchema` parses it.

```ts
type ResponseFrame = {
  id: number;
  type?: never;
  response?: string | number | boolean | z.core.util.JSONType[] | { [key: string]: z.core.util.JSONType };
  error?: string;
  missing?: "index" | "browser" | "terminal";
};
```

### `responseFrameSchema`

const. The answer to the request with the same `id`: `{ id, response }`, `{ id, error }`, or `{ id, error, missing }` when it failed because the project lacks a capability. A frame without a `type` is a response.

```ts
const responseFrameSchema: ZodObject;
```

## Internal `intellij-svelte/extensions`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `ExtensionBinding`

interface. One extension of the running plugin: what the generated entry hands over for each.

```ts
interface ExtensionBinding {
  id: string;
  shapes: Readonly<Record<string, Shape>>;
  definition: { readonly implementation: Readonly<Record<string, unknown>> };
}
```

### `extensionsFeature`

function. Answers the platform's calls to the extensions of the plugin. An extension that throws, or answers what its method's shape does not accept, is reported once (to stderr, which the IDE logs) and answered for with nothing, so the generated class falls back to its default and the platform never sees the failure. Bindings are looked up by id on every call, so a development run that loads the extensions again replaces them.

```ts
function extensionsFeature(
  bindings: readonly ExtensionBinding[]
): ({ link, connected }: PluginFeatureContext) => () => void;
```

## Internal `intellij-svelte/testing`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `NAMED_TAGS`

const. The tags a user operates, which therefore need a name a screen reader can say.

```ts
const NAMED_TAGS: ReadonlySet<Tag>;
```

## Internal `intellij-svelte`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `actionIdsFeature`

function. Tells the ids of the actions that name one of their own (`defineCommand({ id })`), by entrypoint name.

```ts
function actionIdsFeature(ids: Readonly<Record<string, string>>): () => () => void;
```

### `actionNamesFeature`

function. Tells which plugin is running; the entry the build generates lists it when the plugin has actions.

```ts
function actionNamesFeature(pluginId: string): () => () => void;
```

### `actionUpdatesFeature`

function. Answers the host with how an action looks where it is about to be drawn.

```ts
function actionUpdatesFeature(
  updates: Readonly<Record<string, ActionUpdater | undefined>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

### `buildToolsFeature`

function. Tells the IDE which build tools the app has, and runs the reload of the one it asks for. A run that ends takes its tools back, so one removed in a development run is gone from the IDE.

```ts
function buildToolsFeature(
  tools: Readonly<Record<string, BuildToolOptions>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

### `checkinFeature`

function. Answers the IDE's Commit with each handler's check and tells it how the commit ended. A check that throws is reported as the commit's problem, so the user decides instead of committing unchecked. A `commitMessage` that throws leaves the dialog's message as it is, and the error goes to the IDE log.

```ts
function checkinFeature(
  handlers: Readonly<Record<string, CheckinOptions>>
): ({ link, connected }: PluginFeatureContext) => () => void;
```

### `customEditorsFeature`

function. Makes each tab of a custom editor a surface the host may open: the component mounts with the file's document as its `document` prop, which follows every change of the text and a rename of the file.

```ts
function customEditorsFeature(
  editors: Readonly<Record<string, Component<EditorProps>>>
): ({ link, host, surfaceResolvers }: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [customEditorsFeature({ csv: Table })] });
```

### `errorReporterFeature`

function. Answers the IDE's report button with the plugin's `submit`. What `submit` throws travels back to the host, which tells the user the report failed; what it returns is checked, so a bad `url` fails there too, naming the field.

```ts
function errorReporterFeature(
  reporter: Pick<ErrorReporterOptions, "submit">
): ({ link, connected }: PluginFeatureContext) => import("../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [errorReporterFeature({ submit: async report => ({ url: await fileIssue(report) }) })] });
// the IDE's "Report" button now calls fileIssue
```

### `fileTemplatesFeature`

function. Runs each new-file wizard when its entry of the New menu is chosen: a dialog with the template's step, then the files `generate` returns, written by the IDE as one undoable command.

```ts
function fileTemplatesFeature(
  templates: Readonly<Record<string, TemplateEntry>>
): ({ link, host, actions }: PluginFeatureContext) => () => void;
```

### `ideTestsFeature`

function. Runs the tests once the plugin is connected. The build lists this in the generated entry of a test build; plugin code never calls it.

```ts
function ideTestsFeature(
  files: Readonly<Record<string, unknown>>
): ({ link, connected }: PluginFeatureContext) => (() => void) | undefined;
```

Example:

```ts
runPlugin({ features: [ideTestsFeature({ greeting: ideTests })] });
```

### `languageModelToolsFeature`

function. Answers the IDE's MCP server with the plugin's tools: each call's arguments are checked against the tool's zod `inputSchema`, then given to its `run`. A mismatch or a throw is answered as a failed call the agent reads.

```ts
function languageModelToolsFeature(
  tools: Readonly<Record<string, Tool>>
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [languageModelToolsFeature({ "find-todos": { description: "Lists TODOs", run: listTodos } })] });
// an agent connected to the IDE's MCP server can now call find-todos
```

### `PluginDefinition`

interface. What a plugin is made of, every part optional: a component per tool window and a handler per action, keyed by the ids in plugin.xml, and what runs once when the project opens.

```ts
interface PluginDefinition {
  toolWindows?: Readonly<Record<string, Component>>;
  actions?: Readonly<Record<string, ActionHandler>>;
  background?: Task;
  features?: readonly PluginFeature[]; // What else listens to the host: one per area the plugin uses, attached before the handshake.
}
```

### `PluginFeature`

type. One area's share of a running plugin: it is called once, before the handshake, attaches its inbound handlers, and may return what undoes it when the plugin stops. An entrypoint kind lists the features its entrypoints need in the generated entry, so an unused one is not bundled.

```ts
type PluginFeature = (context: PluginFeatureContext) => void | (() => void);
```

### `PluginFeatureContext`

interface. What a feature is given to attach itself to a running plugin.

```ts
interface PluginFeatureContext {
  link: IdeLink; // The link to the host: a feature listens with `onMessage` to the messages of its area.
  host: ReturnType<typeof createOpsHost>; // The renderer and its commits, for a feature that mounts components.
  connected: Promise<undefined>; // Settles once the host has answered and `setup` has run; a handler that runs the plugin's code awaits it.
  surfaces: Map<string, Component>; // The component of each surface the host may open, by surface id; a feature that owns surfaces adds its own.
  actions: Map<string, ActionHandler>; // What a feature that owns actions of its own runs for each, by action id.
  surfaceResolvers: Set<SurfaceResolver>; // What finds the component of a surface `surfaces` does not name, for surfaces made as the IDE asks.
}
```

### `projectTemplatesFeature`

function. Makes each project template's step a surface of the New Project wizard, reports whether its values are valid and answers with the files once the new project exists.

```ts
function projectTemplatesFeature(
  templates: Readonly<Record<string, TemplateEntry>>
): ({
  link,
  connected,
  surfaces
}: PluginFeatureContext) => import("../../../../messaging/protocol-map.ts").RemoveListener;
```

### `ProtocolVersionError`

class. The error for a host that speaks another version of the protocol.

```ts
class ProtocolVersionError extends Error {
  readonly name: string;
  readonly hostVersion: number | undefined;
  constructor(message: string, hostVersion?: number);
}
```

### `replaceIdeTestsInDevelopment`

function. Runs an edited test file again in the running IDE. The build lists this in the generated entry of a development run; plugin code never calls it.

```ts
function replaceIdeTestsInDevelopment({ name, tests }: { name: string; tests: unknown }): void;
```

Example:

```ts
replaceIdeTestsInDevelopment({ name: "greeting", tests: module?.ideTests });
```

### `replaceRunConfigurationInDevelopment`

function. Swaps one edited run configuration into the running plugin; what is open and the other types stay. The build lists this in the generated entry of a development run; plugin code never calls it.

```ts
function replaceRunConfigurationInDevelopment({ type, definition }: { type: string; definition: unknown }): void;
```

Example:

```ts
replaceRunConfigurationInDevelopment({ type: "script", definition: module?.runConfiguration });
```

### `runConfigurationsFeature`

function. Answers the IDE's questions about run configurations and mounts their editors. The build lists this in the generated entry for the `.run.ts` entrypoints; plugin code never calls it.

```ts
function runConfigurationsFeature(
  definitions: Readonly<Record<string, unknown>>
): (context: PluginFeatureContext) => () => void;
```

Example:

```ts
runPlugin({ features: [runConfigurationsFeature({ script: runConfiguration })] });
```

### `RunOptions`

interface. How the plugin reaches the host: stdin and stdout of the process, unless a test passes a link of its own.

```ts
interface RunOptions {
  transport?: Transport<Frame>;
  setup?: () => Promise<void>; // Runs once the host has answered, before any component mounts or action runs (loading storage, say).
  onError?: (error: Error) => void;
  onClosed?: () => void;
  isWizardRun?: boolean; // The app serves the New Project wizard, with no project: `background` does not run. The host says so.
}
```

### `runPlugin`

function. Starts the plugin: connects to the host, then mounts the component of each tool window when the IDE opens it and runs each action when the user invokes it. Call it once, from the entry of the bundle.

```ts
function runPlugin({
  toolWindows,
  actions,
  background,
  features,
  transport,
  setup,
  onError,
  onClosed,
  isWizardRun
}: PluginDefinition & RunOptions): Promise<() => void>;
```

### `settingsPagesFeature`

function. Makes each settings page a surface the host may open: the page mounts when the Settings dialog shows it and unmounts when the dialog closes, as a tool window does.

```ts
function settingsPagesFeature(
  pages: Readonly<Record<string, Component>>
): ({ surfaces, link }: PluginFeatureContext) => void;
```

### `statusBarWidgetsFeature`

function. Connects the widgets of the `.statusbar` files: sends what each starts with and what `update` says, and runs `onClick`. The build lists this in the generated entry; plugin code never calls it.

```ts
function statusBarWidgetsFeature(
  bindings: readonly WidgetBinding[]
): ({ link, connected, surfaces }: Pick<PluginFeatureContext, "link" | "connected" | "surfaces">) => () => void;
```

### `toolbarWidgetsFeature`

function. Connects the widgets of the `.toolbar.svelte` files: each one's component fills the surface its action shows in the top bar. The build lists this in the generated entry; plugin code never calls it.

```ts
function toolbarWidgetsFeature(
  bindings: readonly ToolbarWidgetBinding[]
): ({ surfaces }: Pick<PluginFeatureContext, "surfaces">) => () => void;
```

Example:

```ts
toolbarWidgetsFeature([{ id: "com.example.todo.counter.toolbar", component: Counter }]);
```

### `uriHandlerFeature`

function. Answers the IDE's `jetbrains://<ide>/<plugin id>/...` links with the plugin's `run`, given each link as a `URL`. What `run` throws travels back to the host, which shows its message to the user.

```ts
function uriHandlerFeature(
  handler: Pick<UriHandlerOptions, "run">
): ({ link, connected }: PluginFeatureContext) => import("../../../messaging/protocol-map.ts").RemoveListener;
```

Example:

```ts
runPlugin({ features: [uriHandlerFeature({ run: url => openTodo(url.searchParams.get("id")) })] });
// jetbrains://webstorm/com.example.todo/open?id=7 now calls openTodo("7")
```

## Internal `intellij-svelte/dev`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `provideInDevelopment`

function. Replaces the providers of every language kind with those of the entrypoint files as they are now, and has the IDE ask again. The generated `providers.js` calls it as it runs, and again after each edit.

```ts
function provideInDevelopment(modules: Readonly<Record<string, unknown>>): void;
```

Example:

```ts
provideInDevelopment(import.meta.glob("../entrypoints/*.folding.ts", { eager: true }));
```

### `providersInDevelopment`

function. The one feature of a development run that answers for every language kind, with whatever providers there are.

```ts
function providersInDevelopment(context: PluginFeatureContext): () => void;
```

Example:

```ts
runPluginInDevelopment({ features: [providersInDevelopment] });
```

### `replaceActionInDevelopment`

function. Swaps the handler of one edited action into the running plugin; the other entrypoints and their state stay.

```ts
function replaceActionInDevelopment({
  id,
  run,
  update
}: {
  id: string;
  run: ActionHandler | undefined;
  update?: ActionUpdater | undefined;
}): void;
```

### `runPluginInDevelopment`

function. `runPlugin` for the development server: the plugin talks over the link the server keeps, and a run of the entry that follows an edit updates the plugin that runs, replacing only what changed. What is open stays open. Only a change of the framework's own modules unmounts the plugin and starts it again, over the same link. The IDE keeps showing what it showed, embeds included, until the new run has drawn it, and then gets only the difference; what the user changed in an open surface is there again.

```ts
function runPluginInDevelopment(definition: LiveDefinition & RunOptions): Promise<void>;
```

Example:

```ts
await runPluginInDevelopment({ toolWindows: { Todo }, liveFeatures: [] });
```

## Internal `intellij-svelte/native-addon`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `AddonExports`

type. The exports of the runtime addon.

```ts
type AddonExports = {
  addonVersion: () => string;
  cssRegistry: () => string;
  declarationProblem: (property: string, value: string) => unknown;
  declarationWarning: (input: { file: string; selector: string; property: string; value: string }) => unknown;
  checkStylesheet: (input: { file: string; css: string; isScoped: boolean }) => unknown;
  matchMedia: (query: string, isDark: boolean, environment?: string) => unknown;
  StyleEngine: AddonClass<StyleEngine>;
  stylesheetImports?: (css: string) => unknown;
  sniffMedia?: (head: Uint8Array) => string | null;
  sniffMediaFile?: (head: Uint8Array, extension: string) => SniffedMedia | null;
  imageSize?: (bytes: Uint8Array) => { width: number; height: number } | null;
  rasterToPng?: (bytes: Uint8Array) => Buffer | null;
};
```

### `AddonSwapListener`

type. Called with the new addon after a swap.

```ts
type AddonSwapListener = (addon: AddonExports) => void;
```

### `cssRegistrySchema`

const. What the engine understands, as `cssRegistry` answers it.

```ts
const cssRegistrySchema: ZodObject;
```

### `declarationProblemSchema`

const. What `declarationProblem` and `declarationWarning` answer.

```ts
const declarationProblemSchema: ZodNullable;
```

### `flushSchema`

const. What the engine's `flush` answers; checked on the way out of the addon, as every loose boundary is.

```ts
const flushSchema: ZodObject;
```

### `mediaAnswerSchema`

const. What `matchMedia` answers.

```ts
const mediaAnswerSchema: ZodObject;
```

### `onAddonSwap`

function. Calls `listener` with the new exports whenever a dev run swaps in a rebuilt addon. Objects made by the old one (a `StyleEngine`) keep working on the old code; rebuild them from your own data, which is the state that matters.

```ts
function onAddonSwap(listener: AddonSwapListener): () => void;
```

Example:

```ts
let engine = new (runtimeAddon().StyleEngine)();
const stop = onAddonSwap(addon => {
  engine = new addon.StyleEngine();
});
```

### `runtimeAddon`

function. The runtime addon's current exports. The first call loads the one shipped beside the bundle; in a dev run the dev server has loaded the build already, and a rebuild replaces it (see {@link onAddonSwap}). Read it on every use rather than keeping it: what it returns changes on a swap.

```ts
function runtimeAddon(): {
  [x: string]: unknown;
  addonVersion: () => string;
  cssRegistry: () => string;
  declarationProblem: (property: string, value: string) => unknown;
  declarationWarning: (input: { file: string; selector: string; property: string; value: string }) => unknown;
  checkStylesheet: (input: { file: string; css: string; isScoped: boolean }) => unknown;
  stylesheetImports?: ((css: string) => unknown) | undefined;
  matchMedia: (query: string, isDark: boolean, environment?: string) => unknown;
  sniffMedia?: ((head: Uint8Array) => string | null) | undefined;
  sniffMediaFile?: ((head: Uint8Array, extension: string) => import("./exports.ts").SniffedMedia | null) | undefined;
  imageSize?:
    | ((bytes: Uint8Array) => {
        width: number;
        height: number;
      } | null)
    | undefined;
  rasterToPng?: ((bytes: Uint8Array) => Buffer | null) | undefined;
  StyleEngine: new () => import("./exports.ts").StyleEngine;
};
```

Example:

```ts
import { runtimeAddon } from "intellij-svelte/native-addon";
console.log(runtimeAddon().addonVersion());
```

### `StyleEngine`

interface. The style engine of one plugin. Its state is a cache: rebuild it from your own data after a swap.

```ts
interface StyleEngine {
  setStylesheet: (file: string, css: string, scope?: string) => void; // Registers or replaces a stylesheet; `scope` is a component's scope class.
  removeStylesheet: (file: string) => void; // Forgets a stylesheet.
  setDark: (isDark: boolean) => void; // Whether the IDE's theme is dark.
  setEnvironment: (json: string) => void; // Takes the host's `environmentChanged` payload as JSON.
  apply: (json: string) => void; // Follows a batch of tree operations, a JSON array.
  resize: (id: number, width: number, height: number) => void; // Records a size the host reported.
  setStates: (id: number, json: string) => void; // Records the states the host reported, a JSON array.
  flush: () => unknown; // Styles what was invalidated; parse the answer with {@link flushSchema}.
}
```

### `stylesheetCheckSchema`

const. What `checkStylesheet` answers.

```ts
const stylesheetCheckSchema: ZodObject;
```

### `stylesheetImportsSchema`

const. What `stylesheetImports` answers.

```ts
const stylesheetImportsSchema: ZodObject;
```

## Internal `intellij-svelte/web-apis/storage`

Framework plumbing: the generated entry module and the framework call it. A plugin does not.

### `loadStorage`

function. Reads the persistent areas from the IDE; `runPlugin` awaits it before the first component mounts.

```ts
function loadStorage(): Promise<void>;
```

Example:

```ts
await loadStorage();
```

## Reference `intellij-svelte/bridge/types`

Generated handles of the IDE's classes, 343 of them. Import by name from `intellij-svelte/bridge/types`, or one class from `intellij-svelte/bridge/types/<Java path>` (`intellij-svelte/bridge/types/com/intellij/openapi/project/Project`). "class and type" has static methods and constructors on the value; "type" only types a handle. Every method returns a promise; the members are the ones of the Java class, declared in `dist/bridge/generated/<Java path>.d.ts`

```ts
import { currentProject } from "intellij-svelte/bridge";
import { FileEditorManager } from "intellij-svelte/bridge/types";

const manager = await FileEditorManager.getInstance(await currentProject());
const files = await manager.getOpenFiles();
```

| Name                                                   | Kind           | Java class                                                                     |
| ------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------ |
| `AccessToken`                                          | class and type | `com.intellij.openapi.application.AccessToken`                                 |
| `ActionGroup`                                          | type           | `com.intellij.openapi.actionSystem.ActionGroup`                                |
| `ActionManager`                                        | class and type | `com.intellij.openapi.actionSystem.ActionManager`                              |
| `ActionPopupMenu`                                      | type           | `com.intellij.openapi.actionSystem.ActionPopupMenu`                            |
| `ActionPromoter`                                       | type           | `com.intellij.openapi.actionSystem.ActionPromoter`                             |
| `ActionToolbar`                                        | class and type | `com.intellij.openapi.actionSystem.ActionToolbar`                              |
| `ActionUpdateThreadAware`                              | type           | `com.intellij.openapi.actionSystem.ActionUpdateThreadAware`                    |
| `ActiveGutterRenderer`                                 | type           | `com.intellij.openapi.editor.markup.ActiveGutterRenderer`                      |
| `AdditionalLibraryRootsListener`                       | class and type | `com.intellij.openapi.roots.AdditionalLibraryRootsListener`                    |
| `AdditionalLibraryRootsListenerEvents`                 | type           | `com.intellij.openapi.roots.AdditionalLibraryRootsListener`                    |
| `AdditionalLibraryRootsProvider`                       | type           | `com.intellij.openapi.roots.AdditionalLibraryRootsProvider`                    |
| `AnAction`                                             | class and type | `com.intellij.openapi.actionSystem.AnAction`                                   |
| `AnActionEvent`                                        | class and type | `com.intellij.openapi.actionSystem.AnActionEvent`                              |
| `AnActionExtensionProvider`                            | type           | `com.intellij.openapi.actionSystem.AnActionExtensionProvider`                  |
| `AnActionResult`                                       | type           | `com.intellij.openapi.actionSystem.AnActionResult`                             |
| `AnActionResult_Failed`                                | type           | `com.intellij.openapi.actionSystem.AnActionResult$Failed`                      |
| `AnActionResult_Ignored`                               | type           | `com.intellij.openapi.actionSystem.AnActionResult$Ignored`                     |
| `AnActionResult_Performed`                             | type           | `com.intellij.openapi.actionSystem.AnActionResult$Performed`                   |
| `Application`                                          | type           | `com.intellij.openapi.application.Application`                                 |
| `ApplicationActivationListener`                        | class and type | `com.intellij.openapi.application.ApplicationActivationListener`               |
| `ApplicationActivationListenerEvents`                  | type           | `com.intellij.openapi.application.ApplicationActivationListener`               |
| `ApplicationManager`                                   | class and type | `com.intellij.openapi.application.ApplicationManager`                          |
| `ApplicationStarter`                                   | type           | `com.intellij.openapi.application.ApplicationStarter`                          |
| `ApplicationStarterEP`                                 | type           | `com.intellij.openapi.application.ApplicationStarterEP`                        |
| `AreaInstance`                                         | type           | `com.intellij.openapi.extensions.AreaInstance`                                 |
| `AsyncFileListener`                                    | type           | `com.intellij.openapi.vfs.AsyncFileListener`                                   |
| `AsyncFileListener_ChangeApplier`                      | type           | `com.intellij.openapi.vfs.AsyncFileListener$ChangeApplier`                     |
| `BaseKeyedLazyInstance`                                | type           | `com.intellij.serviceContainer.BaseKeyedLazyInstance`                          |
| `BaseProjectDirectoriesDiff`                           | class and type | `com.intellij.openapi.project.BaseProjectDirectoriesDiff`                      |
| `BaseProjectDirectoriesListener`                       | class and type | `com.intellij.openapi.project.BaseProjectDirectoriesListener`                  |
| `BaseProjectDirectoriesListenerEvents`                 | type           | `com.intellij.openapi.project.BaseProjectDirectoriesListener`                  |
| `BasicInspectionVisitorBean`                           | class and type | `com.intellij.psi.BasicInspectionVisitorBean`                                  |
| `BulkFileListener`                                     | class and type | `com.intellij.openapi.vfs.newvfs.BulkFileListener`                             |
| `BulkFileListenerBackgroundable`                       | class and type | `com.intellij.openapi.vfs.newvfs.BulkFileListenerBackgroundable`               |
| `BulkFileListenerBackgroundableEvents`                 | type           | `com.intellij.openapi.vfs.newvfs.BulkFileListenerBackgroundable`               |
| `BulkFileListenerEvents`                               | type           | `com.intellij.openapi.vfs.newvfs.BulkFileListener`                             |
| `BusyObject`                                           | type           | `com.intellij.openapi.util.BusyObject`                                         |
| `CachingVirtualFileSystem`                             | type           | `com.intellij.openapi.vfs.newvfs.CachingVirtualFileSystem`                     |
| `Caret`                                                | type           | `com.intellij.openapi.editor.Caret`                                            |
| `CaretActionListener`                                  | type           | `com.intellij.openapi.editor.CaretActionListener`                              |
| `CaretListener`                                        | type           | `com.intellij.openapi.editor.event.CaretListener`                              |
| `ComponentManager`                                     | type           | `com.intellij.openapi.components.ComponentManager`                             |
| `Configurable`                                         | class and type | `com.intellij.openapi.options.Configurable`                                    |
| `ContentEntry`                                         | type           | `com.intellij.openapi.roots.ContentEntry`                                      |
| `ContentFolder`                                        | type           | `com.intellij.openapi.roots.ContentFolder`                                     |
| `CustomFileDropHandler`                                | type           | `com.intellij.openapi.editor.CustomFileDropHandler`                            |
| `CustomShortcutSet`                                    | class and type | `com.intellij.openapi.actionSystem.CustomShortcutSet`                          |
| `DataContext`                                          | type           | `com.intellij.openapi.actionSystem.DataContext`                                |
| `DataKey`                                              | class and type | `com.intellij.openapi.actionSystem.DataKey`                                    |
| `DataMap`                                              | type           | `com.intellij.openapi.actionSystem.DataMap`                                    |
| `DataProvider`                                         | type           | `com.intellij.openapi.actionSystem.DataProvider`                               |
| `DataSink`                                             | class and type | `com.intellij.openapi.actionSystem.DataSink`                                   |
| `DataSnapshot`                                         | type           | `com.intellij.openapi.actionSystem.DataSnapshot`                               |
| `DefaultActionGroup`                                   | class and type | `com.intellij.openapi.actionSystem.DefaultActionGroup`                         |
| `Disposable`                                           | type           | `com.intellij.openapi.Disposable`                                              |
| `Document`                                             | type           | `com.intellij.openapi.editor.Document`                                         |
| `DocumentEvent`                                        | type           | `com.intellij.openapi.editor.event.DocumentEvent`                              |
| `DocumentListener`                                     | type           | `com.intellij.openapi.editor.event.DocumentListener`                           |
| `DumbAware`                                            | type           | `com.intellij.openapi.project.DumbAware`                                       |
| `DumbAwareAction`                                      | class and type | `com.intellij.openapi.project.DumbAwareAction`                                 |
| `DumbModeListenerBackgroundable`                       | class and type | `com.intellij.openapi.project.DumbModeListenerBackgroundable`                  |
| `DumbModeListenerBackgroundableEvents`                 | type           | `com.intellij.openapi.project.DumbModeListenerBackgroundable`                  |
| `DumbService_DumbModeListener`                         | class and type | `com.intellij.openapi.project.DumbService$DumbModeListener`                    |
| `DumbService_DumbModeListenerEvents`                   | type           | `com.intellij.openapi.project.DumbService$DumbModeListener`                    |
| `Editor`                                               | type           | `com.intellij.openapi.editor.Editor`                                           |
| `EditorCustomElementRenderer`                          | type           | `com.intellij.openapi.editor.EditorCustomElementRenderer`                      |
| `EditorEventMulticaster`                               | type           | `com.intellij.openapi.editor.event.EditorEventMulticaster`                     |
| `EditorFactory`                                        | class and type | `com.intellij.openapi.editor.EditorFactory`                                    |
| `EditorFactoryEvent`                                   | class and type | `com.intellij.openapi.editor.event.EditorFactoryEvent`                         |
| `EditorFactoryListener`                                | type           | `com.intellij.openapi.editor.event.EditorFactoryListener`                      |
| `EditorLinePainter`                                    | type           | `com.intellij.openapi.editor.EditorLinePainter`                                |
| `EditorMouseEvent`                                     | class and type | `com.intellij.openapi.editor.event.EditorMouseEvent`                           |
| `EditorMouseListener`                                  | type           | `com.intellij.openapi.editor.event.EditorMouseListener`                        |
| `EditorMouseMotionListener`                            | type           | `com.intellij.openapi.editor.event.EditorMouseMotionListener`                  |
| `EditorNavigationDelegate`                             | type           | `com.intellij.openapi.editor.EditorNavigationDelegate`                         |
| `ElementColorProvider`                                 | type           | `com.intellij.openapi.editor.ElementColorProvider`                             |
| `ElementDescriptionLocation`                           | class and type | `com.intellij.psi.ElementDescriptionLocation`                                  |
| `ElementDescriptionProvider`                           | type           | `com.intellij.psi.ElementDescriptionProvider`                                  |
| `ElementManipulator`                                   | type           | `com.intellij.psi.ElementManipulator`                                          |
| `ElfDocumentListener`                                  | type           | `com.intellij.openapi.editor.elf.ElfDocumentListener`                          |
| `ErrorStripeRenderer`                                  | type           | `com.intellij.openapi.editor.markup.ErrorStripeRenderer`                       |
| `EventLogCategory`                                     | type           | `com.intellij.notification.EventLogCategory`                                   |
| `ExperimentalFeature`                                  | type           | `com.intellij.openapi.application.ExperimentalFeature`                         |
| `ExperimentalFeatureImpl`                              | type           | `com.intellij.openapi.application.ExperimentalFeatureImpl`                     |
| `FileContextProvider`                                  | class and type | `com.intellij.psi.FileContextProvider`                                         |
| `FileDocumentManager`                                  | class and type | `com.intellij.openapi.fileEditor.FileDocumentManager`                          |
| `FileDocumentManagerListener`                          | class and type | `com.intellij.openapi.fileEditor.FileDocumentManagerListener`                  |
| `FileDocumentManagerListenerBackgroundable`            | class and type | `com.intellij.openapi.fileEditor.FileDocumentManagerListenerBackgroundable`    |
| `FileDocumentManagerListenerBackgroundableEvents`      | type           | `com.intellij.openapi.fileEditor.FileDocumentManagerListenerBackgroundable`    |
| `FileDocumentManagerListenerEvents`                    | type           | `com.intellij.openapi.fileEditor.FileDocumentManagerListener`                  |
| `FileDocumentSynchronizationVetoer`                    | type           | `com.intellij.openapi.fileEditor.FileDocumentSynchronizationVetoer`            |
| `FileDropEvent`                                        | class and type | `com.intellij.openapi.editor.FileDropEvent`                                    |
| `FileDropHandler`                                      | type           | `com.intellij.openapi.editor.FileDropHandler`                                  |
| `FileEditor`                                           | class and type | `com.intellij.openapi.fileEditor.FileEditor`                                   |
| `FileEditorComposite`                                  | type           | `com.intellij.openapi.fileEditor.FileEditorComposite`                          |
| `FileEditorManager`                                    | class and type | `com.intellij.openapi.fileEditor.FileEditorManager`                            |
| `FileEditorManagerEvent`                               | class and type | `com.intellij.openapi.fileEditor.FileEditorManagerEvent`                       |
| `FileEditorManagerListener`                            | class and type | `com.intellij.openapi.fileEditor.FileEditorManagerListener`                    |
| `FileEditorManagerListener_Before`                     | class and type | `com.intellij.openapi.fileEditor.FileEditorManagerListener$Before`             |
| `FileEditorManagerListener_BeforeEvents`               | type           | `com.intellij.openapi.fileEditor.FileEditorManagerListener$Before`             |
| `FileEditorManagerListenerEvents`                      | type           | `com.intellij.openapi.fileEditor.FileEditorManagerListener`                    |
| `FileEditorNavigatable`                                | type           | `com.intellij.openapi.fileEditor.FileEditorNavigatable`                        |
| `FileEditorOpenRequest`                                | class and type | `com.intellij.openapi.fileEditor.FileEditorOpenRequest`                        |
| `FileEditorProvider`                                   | type           | `com.intellij.openapi.fileEditor.FileEditorProvider`                           |
| `FileEditorState`                                      | type           | `com.intellij.openapi.fileEditor.FileEditorState`                              |
| `FileIndex`                                            | type           | `com.intellij.openapi.roots.FileIndex`                                         |
| `FileOpenedSyncListener`                               | class and type | `com.intellij.openapi.fileEditor.FileOpenedSyncListener`                       |
| `FileOpenedSyncListenerEvents`                         | type           | `com.intellij.openapi.fileEditor.FileOpenedSyncListener`                       |
| `FilePropertyKey`                                      | type           | `com.intellij.psi.FilePropertyKey`                                             |
| `FileResolveScopeProvider`                             | type           | `com.intellij.psi.FileResolveScopeProvider`                                    |
| `FileSystemInterface`                                  | type           | `com.intellij.openapi.vfs.newvfs.FileSystemInterface`                          |
| `FileTypeIndex_IndexChangeListener`                    | class and type | `com.intellij.psi.search.FileTypeIndex$IndexChangeListener`                    |
| `FileTypeIndex_IndexChangeListenerEvents`              | type           | `com.intellij.psi.search.FileTypeIndex$IndexChangeListener`                    |
| `FileViewProvider`                                     | type           | `com.intellij.psi.FileViewProvider`                                            |
| `FileViewProviderFactory`                              | type           | `com.intellij.psi.FileViewProviderFactory`                                     |
| `FileVisibilityProvider`                               | type           | `com.intellij.openapi.vfs.FileVisibilityProvider`                              |
| `FillingLineMarkerRenderer`                            | type           | `com.intellij.openapi.editor.markup.FillingLineMarkerRenderer`                 |
| `FilteredTraverserBase`                                | type           | `com.intellij.util.containers.FilteredTraverserBase`                           |
| `Function_`                                            | type           | `com.intellij.util.Function`                                                   |
| `GeneratedSourcesFilter`                               | class and type | `com.intellij.openapi.roots.GeneratedSourcesFilter`                            |
| `GlobalSearchScope`                                    | class and type | `com.intellij.psi.search.GlobalSearchScope`                                    |
| `GutterMarkPreprocessor`                               | type           | `com.intellij.openapi.editor.GutterMarkPreprocessor`                           |
| `HectorComponentPanel`                                 | type           | `com.intellij.openapi.editor.HectorComponentPanel`                             |
| `HectorComponentPanelsProvider`                        | type           | `com.intellij.openapi.editor.HectorComponentPanelsProvider`                    |
| `Iconable`                                             | type           | `com.intellij.openapi.util.Iconable`                                           |
| `IdeFrame`                                             | type           | `com.intellij.openapi.wm.IdeFrame`                                             |
| `IdeRootPaneNorthExtension`                            | type           | `com.intellij.openapi.wm.IdeRootPaneNorthExtension`                            |
| `IndentGuideDescriptor`                                | class and type | `com.intellij.openapi.editor.IndentGuideDescriptor`                            |
| `IndentStrategy`                                       | type           | `com.intellij.openapi.editor.IndentStrategy`                                   |
| `IndexPattern`                                         | class and type | `com.intellij.psi.search.IndexPattern`                                         |
| `IndexPatternProvider`                                 | type           | `com.intellij.psi.search.IndexPatternProvider`                                 |
| `InjectedLanguagePlaces`                               | type           | `com.intellij.psi.InjectedLanguagePlaces`                                      |
| `Inlay`                                                | type           | `com.intellij.openapi.editor.Inlay`                                            |
| `InspectionWidgetActionProvider`                       | type           | `com.intellij.openapi.editor.markup.InspectionWidgetActionProvider`            |
| `InteractiveCourseData`                                | type           | `com.intellij.openapi.wm.InteractiveCourseData`                                |
| `InteractiveCourseFactory`                             | type           | `com.intellij.openapi.wm.InteractiveCourseFactory`                             |
| `JavaClasses`                                          | type           | ``                                                                             |
| `JBProtocolCommand`                                    | type           | `com.intellij.openapi.application.JBProtocolCommand`                           |
| `KeyboardShortcut`                                     | class and type | `com.intellij.openapi.actionSystem.KeyboardShortcut`                           |
| `KeyedLazyInstance`                                    | type           | `com.intellij.util.KeyedLazyInstance`                                          |
| `LanguageInjector`                                     | type           | `com.intellij.psi.LanguageInjector`                                            |
| `LanguageSubstitutor`                                  | type           | `com.intellij.psi.LanguageSubstitutor`                                         |
| `LazyExtensionInstance`                                | type           | `com.intellij.serviceContainer.LazyExtensionInstance`                          |
| `LineMarkerRenderer`                                   | type           | `com.intellij.openapi.editor.markup.LineMarkerRenderer`                        |
| `LineMarkerRendererEx`                                 | type           | `com.intellij.openapi.editor.markup.LineMarkerRendererEx`                      |
| `LineWrapPositionStrategy`                             | type           | `com.intellij.openapi.editor.LineWrapPositionStrategy`                         |
| `LocalFileOperationsHandler`                           | type           | `com.intellij.openapi.vfs.LocalFileOperationsHandler`                          |
| `LocalFileSystem`                                      | class and type | `com.intellij.openapi.vfs.LocalFileSystem`                                     |
| `LocalFileSystem_WatchRequest`                         | type           | `com.intellij.openapi.vfs.LocalFileSystem$WatchRequest`                        |
| `MarkupModel`                                          | type           | `com.intellij.openapi.editor.markup.MarkupModel`                               |
| `ModalityState`                                        | class and type | `com.intellij.openapi.application.ModalityState`                               |
| `ModalityStateListener`                                | class and type | `com.intellij.openapi.application.ModalityStateListener`                       |
| `ModalityStateListenerEvents`                          | type           | `com.intellij.openapi.application.ModalityStateListener`                       |
| `ModifiableModuleModel`                                | type           | `com.intellij.openapi.module.ModifiableModuleModel`                            |
| `ModifiableRootModel`                                  | type           | `com.intellij.openapi.roots.ModifiableRootModel`                               |
| `ModificationTracker`                                  | type           | `com.intellij.openapi.util.ModificationTracker`                                |
| `ModNavigator`                                         | type           | `com.intellij.openapi.editor.ModNavigator`                                     |
| `Module`                                               | type           | `com.intellij.openapi.module.Module`                                           |
| `ModuleConfigurationEditor`                            | type           | `com.intellij.openapi.module.ModuleConfigurationEditor`                        |
| `ModuleDescription`                                    | type           | `com.intellij.openapi.module.ModuleDescription`                                |
| `ModuleExtension`                                      | type           | `com.intellij.openapi.roots.ModuleExtension`                                   |
| `ModuleExtensionEp`                                    | type           | `com.intellij.openapi.roots.ModuleExtensionEp`                                 |
| `ModuleGrouper`                                        | class and type | `com.intellij.openapi.module.ModuleGrouper`                                    |
| `ModuleListener`                                       | class and type | `com.intellij.openapi.project.ModuleListener`                                  |
| `ModuleListenerEvents`                                 | type           | `com.intellij.openapi.project.ModuleListener`                                  |
| `ModuleManager`                                        | class and type | `com.intellij.openapi.module.ModuleManager`                                    |
| `ModuleRootEvent`                                      | type           | `com.intellij.openapi.roots.ModuleRootEvent`                                   |
| `ModuleRootListener`                                   | class and type | `com.intellij.openapi.roots.ModuleRootListener`                                |
| `ModuleRootListenerEvents`                             | type           | `com.intellij.openapi.roots.ModuleRootListener`                                |
| `ModuleRootManager`                                    | class and type | `com.intellij.openapi.roots.ModuleRootManager`                                 |
| `ModuleRootModel`                                      | type           | `com.intellij.openapi.roots.ModuleRootModel`                                   |
| `ModuleType`                                           | class and type | `com.intellij.openapi.module.ModuleType`                                       |
| `ModuleTypeEP`                                         | class and type | `com.intellij.openapi.module.ModuleTypeEP`                                     |
| `Navigatable`                                          | type           | `com.intellij.pom.Navigatable`                                                 |
| `NavigatableFileEditor`                                | type           | `com.intellij.openapi.fileEditor.NavigatableFileEditor`                        |
| `NavigatablePsiElement`                                | type           | `com.intellij.psi.NavigatablePsiElement`                                       |
| `NavigationItem`                                       | type           | `com.intellij.navigation.NavigationItem`                                       |
| `NewVirtualFile`                                       | type           | `com.intellij.openapi.vfs.newvfs.NewVirtualFile`                               |
| `NewVirtualFileSystem`                                 | class and type | `com.intellij.openapi.vfs.newvfs.NewVirtualFileSystem`                         |
| `Notification`                                         | class and type | `com.intellij.notification.Notification`                                       |
| `NotificationGroup`                                    | class and type | `com.intellij.notification.NotificationGroup`                                  |
| `NotificationGroupManager`                             | class and type | `com.intellij.notification.NotificationGroupManager`                           |
| `NotificationRemindLaterHandler`                       | class and type | `com.intellij.notification.NotificationRemindLaterHandler`                     |
| `Notifications`                                        | class and type | `com.intellij.notification.Notifications`                                      |
| `NotificationsEvents`                                  | type           | `com.intellij.notification.Notifications`                                      |
| `OpenFileDescriptor`                                   | class and type | `com.intellij.openapi.fileEditor.OpenFileDescriptor`                           |
| `OrderEnumerationHandler`                              | type           | `com.intellij.openapi.roots.OrderEnumerationHandler`                           |
| `OrderEnumerationHandler_Factory`                      | type           | `com.intellij.openapi.roots.OrderEnumerationHandler$Factory`                   |
| `OrderEnumerator`                                      | class and type | `com.intellij.openapi.roots.OrderEnumerator`                                   |
| `OrderRootType`                                        | class and type | `com.intellij.openapi.roots.OrderRootType`                                     |
| `PathMacroContributor`                                 | type           | `com.intellij.openapi.application.PathMacroContributor`                        |
| `PathMacroFilter`                                      | type           | `com.intellij.openapi.application.PathMacroFilter`                             |
| `PersistentOrderRootType`                              | class and type | `com.intellij.openapi.roots.PersistentOrderRootType`                           |
| `PlaceProvider`                                        | type           | `com.intellij.ui.PlaceProvider`                                                |
| `PluginAware`                                          | type           | `com.intellij.openapi.extensions.PluginAware`                                  |
| `Pointer`                                              | class and type | `com.intellij.model.Pointer`                                                   |
| `PossiblyDumbAware`                                    | type           | `com.intellij.openapi.project.PossiblyDumbAware`                               |
| `Presentation`                                         | class and type | `com.intellij.openapi.actionSystem.Presentation`                               |
| `PrimaryModuleManager`                                 | class and type | `com.intellij.openapi.module.PrimaryModuleManager`                             |
| `ProgressIndicator`                                    | type           | `com.intellij.openapi.progress.ProgressIndicator`                              |
| `Progressive`                                          | type           | `com.intellij.openapi.progress.Progressive`                                    |
| `Project`                                              | type           | `com.intellij.openapi.project.Project`                                         |
| `ProjectAwareFileFilter`                               | type           | `com.intellij.psi.search.ProjectAwareFileFilter`                               |
| `ProjectCloseHandler`                                  | type           | `com.intellij.openapi.project.ProjectCloseHandler`                             |
| `ProjectCloseListener`                                 | class and type | `com.intellij.openapi.project.ProjectCloseListener`                            |
| `ProjectCloseListenerEvents`                           | type           | `com.intellij.openapi.project.ProjectCloseListener`                            |
| `ProjectCustomDataSynchronizer`                        | type           | `com.intellij.openapi.project.ProjectCustomDataSynchronizer`                   |
| `ProjectFileIndex`                                     | class and type | `com.intellij.openapi.roots.ProjectFileIndex`                                  |
| `ProjectManager`                                       | class and type | `com.intellij.openapi.project.ProjectManager`                                  |
| `ProjectManagerListener`                               | class and type | `com.intellij.openapi.project.ProjectManagerListener`                          |
| `ProjectManagerListenerEvents`                         | type           | `com.intellij.openapi.project.ProjectManagerListener`                          |
| `ProjectModelElement`                                  | type           | `com.intellij.openapi.roots.ProjectModelElement`                               |
| `ProjectNameListener`                                  | class and type | `com.intellij.openapi.project.ProjectNameListener`                             |
| `ProjectNameListenerEvents`                            | type           | `com.intellij.openapi.project.ProjectNameListener`                             |
| `ProjectRootManager`                                   | class and type | `com.intellij.openapi.roots.ProjectRootManager`                                |
| `ProjectType`                                          | class and type | `com.intellij.openapi.project.ProjectType`                                     |
| `ProjectTypesProvider`                                 | type           | `com.intellij.openapi.project.ProjectTypesProvider`                            |
| `PsiBinaryFile`                                        | type           | `com.intellij.psi.PsiBinaryFile`                                               |
| `PsiCheckedRenameElement`                              | type           | `com.intellij.psi.PsiCheckedRenameElement`                                     |
| `PsiCodeFragment`                                      | type           | `com.intellij.psi.PsiCodeFragment`                                             |
| `PsiComment`                                           | type           | `com.intellij.psi.PsiComment`                                                  |
| `PsiDirectory`                                         | type           | `com.intellij.psi.PsiDirectory`                                                |
| `PsiDocCommentBase`                                    | type           | `com.intellij.psi.PsiDocCommentBase`                                           |
| `PsiDocumentListener`                                  | class and type | `com.intellij.psi.PsiDocumentListener`                                         |
| `PsiDocumentListenerEvents`                            | type           | `com.intellij.psi.PsiDocumentListener`                                         |
| `PsiElement`                                           | type           | `com.intellij.psi.PsiElement`                                                  |
| `PsiElementVisitor`                                    | type           | `com.intellij.psi.PsiElementVisitor`                                           |
| `PsiErrorElement`                                      | type           | `com.intellij.psi.PsiErrorElement`                                             |
| `PsiExternalReferenceHost`                             | type           | `com.intellij.model.psi.PsiExternalReferenceHost`                              |
| `PsiFile`                                              | type           | `com.intellij.psi.PsiFile`                                                     |
| `PsiFileSystemItem`                                    | type           | `com.intellij.psi.PsiFileSystemItem`                                           |
| `PsiLanguageInjectionHost`                             | type           | `com.intellij.psi.PsiLanguageInjectionHost`                                    |
| `PsiLiteralValue`                                      | type           | `com.intellij.psi.PsiLiteralValue`                                             |
| `PsiManager`                                           | class and type | `com.intellij.psi.PsiManager`                                                  |
| `PsiNamedElement`                                      | type           | `com.intellij.psi.PsiNamedElement`                                             |
| `PsiNameIdentifierOwner`                               | type           | `com.intellij.psi.PsiNameIdentifierOwner`                                      |
| `PsiPlainText`                                         | type           | `com.intellij.psi.PsiPlainText`                                                |
| `PsiPlainTextFile`                                     | type           | `com.intellij.psi.PsiPlainTextFile`                                            |
| `PsiPolyVariantReference`                              | type           | `com.intellij.psi.PsiPolyVariantReference`                                     |
| `PsiQualifiedReference`                                | type           | `com.intellij.psi.PsiQualifiedReference`                                       |
| `PsiQualifiedReferenceElement`                         | type           | `com.intellij.psi.PsiQualifiedReferenceElement`                                |
| `PsiRecursiveVisitor`                                  | type           | `com.intellij.psi.PsiRecursiveVisitor`                                         |
| `PsiReference`                                         | type           | `com.intellij.psi.PsiReference`                                                |
| `PsiReferenceContributor`                              | type           | `com.intellij.psi.PsiReferenceContributor`                                     |
| `PsiReferenceProvider`                                 | type           | `com.intellij.psi.PsiReferenceProvider`                                        |
| `PsiReferenceProviderBean`                             | class and type | `com.intellij.psi.PsiReferenceProviderBean`                                    |
| `PsiReferenceRegistrar`                                | type           | `com.intellij.psi.PsiReferenceRegistrar`                                       |
| `PsiReferenceService_Hints`                            | class and type | `com.intellij.psi.PsiReferenceService$Hints`                                   |
| `PsiTreeChangeEvent`                                   | type           | `com.intellij.psi.PsiTreeChangeEvent`                                          |
| `PsiTreeChangeListener`                                | type           | `com.intellij.psi.PsiTreeChangeListener`                                       |
| `PsiWhiteSpace`                                        | type           | `com.intellij.psi.PsiWhiteSpace`                                               |
| `RangeHighlighter`                                     | type           | `com.intellij.openapi.editor.markup.RangeHighlighter`                          |
| `RangeMarker`                                          | type           | `com.intellij.openapi.editor.RangeMarker`                                      |
| `RawText`                                              | class and type | `com.intellij.openapi.editor.RawText`                                          |
| `ResolveResult`                                        | type           | `com.intellij.psi.ResolveResult`                                               |
| `ResolveScopeEnlarger`                                 | type           | `com.intellij.psi.ResolveScopeEnlarger`                                        |
| `ResolveScopeProvider`                                 | type           | `com.intellij.psi.ResolveScopeProvider`                                        |
| `ResolveState`                                         | class and type | `com.intellij.psi.ResolveState`                                                |
| `RootModelProvider`                                    | type           | `com.intellij.openapi.roots.RootModelProvider`                                 |
| `SavingRequestor`                                      | type           | `com.intellij.openapi.vfs.SavingRequestor`                                     |
| `ScopeOptimizer`                                       | class and type | `com.intellij.psi.search.ScopeOptimizer`                                       |
| `SearchCandidateBatcher_CandidateFilesBatchesIterator` | type           | `com.intellij.psi.search.SearchCandidateBatcher$CandidateFilesBatchesIterator` |
| `SearchScope`                                          | class and type | `com.intellij.psi.search.SearchScope`                                          |
| `SearchScopeProvider`                                  | type           | `com.intellij.psi.search.SearchScopeProvider`                                  |
| `Segment`                                              | type           | `com.intellij.openapi.util.Segment`                                            |
| `SelectionListener`                                    | type           | `com.intellij.openapi.editor.event.SelectionListener`                          |
| `SeverityStatusItem`                                   | class and type | `com.intellij.openapi.editor.markup.SeverityStatusItem`                        |
| `Shortcut`                                             | type           | `com.intellij.openapi.actionSystem.Shortcut`                                   |
| `ShortcutSet`                                          | type           | `com.intellij.openapi.actionSystem.ShortcutSet`                                |
| `SimpleAccessible`                                     | type           | `com.intellij.util.ui.accessibility.SimpleAccessible`                          |
| `SimpleModificationTracker`                            | class and type | `com.intellij.openapi.util.SimpleModificationTracker`                          |
| `SmartPsiElementPointer`                               | type           | `com.intellij.psi.SmartPsiElementPointer`                                      |
| `SourceFolder`                                         | type           | `com.intellij.openapi.roots.SourceFolder`                                      |
| `StandardProgressIndicator`                            | type           | `com.intellij.openapi.progress.StandardProgressIndicator`                      |
| `StatusBar`                                            | type           | `com.intellij.openapi.wm.StatusBar`                                            |
| `StatusBarInfo`                                        | class and type | `com.intellij.openapi.wm.StatusBarInfo`                                        |
| `StatusBarInfoEvents`                                  | type           | `com.intellij.openapi.wm.StatusBarInfo`                                        |
| `StatusBarWidget`                                      | type           | `com.intellij.openapi.wm.StatusBarWidget`                                      |
| `StatusBarWidgetFactory`                               | type           | `com.intellij.openapi.wm.StatusBarWidgetFactory`                               |
| `StatusBarWidgetProvider`                              | type           | `com.intellij.openapi.wm.StatusBarWidgetProvider`                              |
| `StripTrailingSpacesFilter`                            | type           | `com.intellij.openapi.editor.StripTrailingSpacesFilter`                        |
| `StripTrailingSpacesFilterFactory`                     | type           | `com.intellij.openapi.editor.StripTrailingSpacesFilterFactory`                 |
| `StubBasedPsiElement`                                  | type           | `com.intellij.psi.StubBasedPsiElement`                                         |
| `StubBuilder`                                          | type           | `com.intellij.psi.StubBuilder`                                                 |
| `SyntaxTraverser`                                      | class and type | `com.intellij.psi.SyntaxTraverser`                                             |
| `SyntaxTraverser_Api`                                  | type           | `com.intellij.psi.SyntaxTraverser$Api`                                         |
| `Synthetic`                                            | type           | `com.intellij.openapi.roots.Synthetic`                                         |
| `Task`                                                 | type           | `com.intellij.openapi.progress.Task`                                           |
| `TaskInfo`                                             | type           | `com.intellij.openapi.progress.TaskInfo`                                       |
| `TestSourcesFilter`                                    | class and type | `com.intellij.openapi.roots.TestSourcesFilter`                                 |
| `TextAttributes`                                       | class and type | `com.intellij.openapi.editor.markup.TextAttributes`                            |
| `TextEditor`                                           | type           | `com.intellij.openapi.fileEditor.TextEditor`                                   |
| `TextRange`                                            | class and type | `com.intellij.openapi.util.TextRange`                                          |
| `TimerListener`                                        | type           | `com.intellij.openapi.actionSystem.TimerListener`                              |
| `Toggleable`                                           | class and type | `com.intellij.openapi.actionSystem.Toggleable`                                 |
| `ToggleAction`                                         | type           | `com.intellij.openapi.actionSystem.ToggleAction`                               |
| `ToolWindow`                                           | type           | `com.intellij.openapi.wm.ToolWindow`                                           |
| `ToolWindowAllowlistEP`                                | class and type | `com.intellij.openapi.wm.ToolWindowAllowlistEP`                                |
| `ToolWindowAnchor`                                     | class and type | `com.intellij.openapi.wm.ToolWindowAnchor`                                     |
| `ToolWindowEP`                                         | class and type | `com.intellij.openapi.wm.ToolWindowEP`                                         |
| `ToolWindowFactory`                                    | type           | `com.intellij.openapi.wm.ToolWindowFactory`                                    |
| `ToolWindowManager`                                    | class and type | `com.intellij.openapi.wm.ToolWindowManager`                                    |
| `Topic_`                                               | class and type | `com.intellij.util.messages.Topic`                                             |
| `TrailingSpacesOptionsProvider`                        | type           | `com.intellij.openapi.fileEditor.TrailingSpacesOptionsProvider`                |
| `TrailingSpacesOptionsProvider_Options`                | type           | `com.intellij.openapi.fileEditor.TrailingSpacesOptionsProvider$Options`        |
| `UiCompatibleDataProvider`                             | type           | `com.intellij.openapi.actionSystem.UiCompatibleDataProvider`                   |
| `UiDataProvider`                                       | class and type | `com.intellij.openapi.actionSystem.UiDataProvider`                             |
| `UiDataRule`                                           | class and type | `com.intellij.openapi.actionSystem.UiDataRule`                                 |
| `UnloadedModuleDescription`                            | type           | `com.intellij.openapi.module.UnloadedModuleDescription`                        |
| `UnnamedConfigurable`                                  | type           | `com.intellij.openapi.options.UnnamedConfigurable`                             |
| `UrlReferenceHost`                                     | type           | `com.intellij.model.psi.UrlReferenceHost`                                      |
| `UserDataHolder`                                       | type           | `com.intellij.openapi.util.UserDataHolder`                                     |
| `UserDataHolderBase`                                   | class and type | `com.intellij.openapi.util.UserDataHolderBase`                                 |
| `UserDataHolderEx`                                     | type           | `com.intellij.openapi.util.UserDataHolderEx`                                   |
| `UseScopeEnlarger`                                     | type           | `com.intellij.psi.search.UseScopeEnlarger`                                     |
| `VetoableProjectManagerListener`                       | type           | `com.intellij.openapi.project.VetoableProjectManagerListener`                  |
| `VirtualFile`                                          | type           | `com.intellij.openapi.vfs.VirtualFile`                                         |
| `VirtualFileCustomDataConsumer`                        | type           | `com.intellij.openapi.vfs.VirtualFileCustomDataConsumer`                       |
| `VirtualFileCustomDataProvider`                        | type           | `com.intellij.openapi.vfs.VirtualFileCustomDataProvider`                       |
| `VirtualFileCustomDataSynchronizer`                    | type           | `com.intellij.openapi.vfs.VirtualFileCustomDataSynchronizer`                   |
| `VirtualFileFilter`                                    | type           | `com.intellij.openapi.vfs.VirtualFileFilter`                                   |
| `VirtualFileListener`                                  | type           | `com.intellij.openapi.vfs.VirtualFileListener`                                 |
| `VirtualFileManager`                                   | class and type | `com.intellij.openapi.vfs.VirtualFileManager`                                  |
| `VirtualFileManagerListener`                           | class and type | `com.intellij.openapi.vfs.VirtualFileManagerListener`                          |
| `VirtualFileManagerListenerEvents`                     | type           | `com.intellij.openapi.vfs.VirtualFileManagerListener`                          |
| `VirtualFilePreCloseCheck`                             | type           | `com.intellij.openapi.vfs.VirtualFilePreCloseCheck`                            |
| `VirtualFileSystem`                                    | type           | `com.intellij.openapi.vfs.VirtualFileSystem`                                   |
| `VirtualFileWithId`                                    | type           | `com.intellij.openapi.vfs.VirtualFileWithId`                                   |
| `VisibleAreaListener`                                  | type           | `com.intellij.openapi.editor.event.VisibleAreaListener`                        |
| `WatchedRootsProvider`                                 | type           | `com.intellij.openapi.roots.WatchedRootsProvider`                              |
| `Weigher`                                              | type           | `com.intellij.psi.Weigher`                                                     |
| `WeigherExtensionPoint`                                | class and type | `com.intellij.psi.WeigherExtensionPoint`                                       |
| `WelcomeFrameProvider`                                 | type           | `com.intellij.openapi.wm.WelcomeFrameProvider`                                 |
| `WelcomeScreen`                                        | type           | `com.intellij.openapi.wm.WelcomeScreen`                                        |
| `WelcomeScreenCustomization`                           | type           | `com.intellij.openapi.wm.WelcomeScreenCustomization`                           |
| `WelcomeScreenProvider`                                | type           | `com.intellij.openapi.wm.WelcomeScreenProvider`                                |
| `WelcomeScreenTab`                                     | type           | `com.intellij.openapi.wm.WelcomeScreenTab`                                     |
| `WelcomeTabFactory`                                    | type           | `com.intellij.openapi.wm.WelcomeTabFactory`                                    |
| `WorkingDirectoryProvider`                             | type           | `com.intellij.openapi.module.WorkingDirectoryProvider`                         |
| `WriteActionAware`                                     | type           | `com.intellij.openapi.application.WriteActionAware`                            |
| `WritingAccessProvider`                                | class and type | `com.intellij.openapi.vfs.WritingAccessProvider`                               |
| `XmlCustomTagHighlightingStrategy`                     | type           | `com.intellij.openapi.editor.XmlCustomTagHighlightingStrategy`                 |
| `XmlTypedHandlersAdditionalSupport`                    | class and type | `com.intellij.openapi.editor.XmlTypedHandlersAdditionalSupport`                |

<!-- /api:reference -->
