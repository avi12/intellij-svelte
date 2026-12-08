import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

import { z } from "zod";

// The speech engine each system ships, spawned from Node: the IDE has none, and no request goes through the IDE.
import { NodePlatform } from "#src/lib/node-platform.js";

import type { SpeechSynthesisUtterance, SpeechSynthesisVoice } from "./utterance.ts";

const run = promisify(execFile);

/** One utterance being spoken. */
export interface Speech {
  /** Resolves when the engine finished, rejects when it failed or was cancelled. */
  readonly done: Promise<void>;
  cancel(): void;
  /** Absent where the system's engine cannot pause. */
  pause?(): void;
  resume?(): void;
}

/** What a system's speech engine does. */
export interface SpeechEngine {
  speak(utterance: SpeechSynthesisUtterance): Speech;
  voices(): Promise<SpeechSynthesisVoice[]>;
}

const RATE_RANGE = 3;
const SAPI_RATE_LIMIT = 10;
const SPD_LIMIT = 100;
const PERCENT = 100;
const PITCH_PERCENT = 50;
const SAY_WORDS_PER_MINUTE = 175;

function clamp({ value, limit }: { value: number; limit: number }) {
  return Math.round(Math.max(-limit, Math.min(limit, value)));
}

/** The web's rate (1 is normal, 3 triples) on a scale around 0. */
function rateOnScale({ rate, limit }: { rate: number; limit: number }) {
  return clamp({
    value: (Math.log(rate) / Math.log(RATE_RANGE)) * limit,
    limit
  });
}

function voiceOf({ name, lang, isDefault = false }: { name: string; lang: string; isDefault?: boolean }) {
  return {
    voiceURI: name,
    name,
    lang: lang.replace("_", "-"),
    localService: true,
    default: isDefault
  };
}

function start({ command, args }: { command: string; args: readonly string[] }) {
  const child = spawn(command, args, {
    stdio: ["pipe", "ignore", "ignore"],
    windowsHide: true
  });
  // A process that is gone before its input is read must not crash the plugin
  child.stdin.on("error", () => {});
  const done = new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", code => (code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`))));
  });
  return {
    child,
    done
  };
}

const POWERSHELL = "powershell.exe";

// The first line of the input is the request; later lines pause and resume. Closing the input stops it.
const SAPI_SPEAK = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$reader = New-Object IO.StreamReader([Console]::OpenStandardInput())
$request = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($reader.ReadLine())) | ConvertFrom-Json
$synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($request.voice) { $synthesizer.SelectVoice($request.voice) }
$synthesizer.Rate = $request.rate
$synthesizer.Volume = $request.volume
$prompt = $synthesizer.SpeakSsmlAsync($request.ssml)
$line = $reader.ReadLineAsync()
while (-not $prompt.IsCompleted) {
  if ($line.IsCompleted) {
    if ($null -eq $line.Result) { exit 1 }
    if ($line.Result -eq 'pause') { $synthesizer.Pause() }
    if ($line.Result -eq 'resume') { $synthesizer.Resume() }
    $line = $reader.ReadLineAsync()
  }
  Start-Sleep -Milliseconds 40
}
exit 0
`;

const SAPI_VOICES = `
Add-Type -AssemblyName System.Speech
$synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = @($synthesizer.GetInstalledVoices() | Where-Object Enabled | ForEach-Object {
  @{ name = $_.VoiceInfo.Name; lang = $_.VoiceInfo.Culture.Name; isDefault = $_.VoiceInfo.Name -eq $synthesizer.Voice.Name }
})
[Console]::OutputEncoding = [Text.Encoding]::UTF8
ConvertTo-Json -Compress -InputObject $voices
`;

const sapiVoicesSchema = z.array(
  z.object({
    name: z.string(),
    lang: z.string(),
    isDefault: z.boolean()
  })
);

function powershellArgs(script: string) {
  return ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")];
}

function escapeXml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The line that hands Windows' engine one utterance. */
export function sapiRequest({ text, lang, voice, rate, pitch, volume }: SpeechSynthesisUtterance) {
  const percent = Math.round((pitch - 1) * PITCH_PERCENT);
  const language = escapeXml(voice?.lang ?? (lang || "en-US"));
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${language}"><prosody pitch="${percent < 0 ? "" : "+"}${percent}%">${escapeXml(text)}</prosody></speak>`;
  const request = {
    ssml,
    voice: voice?.name ?? "",
    rate: rateOnScale({
      rate,
      limit: SAPI_RATE_LIMIT
    }),
    volume: Math.round(volume * PERCENT)
  };
  return Buffer.from(JSON.stringify(request)).toString("base64");
}

const windows: SpeechEngine = {
  speak(utterance) {
    const { child, done } = start({
      command: POWERSHELL,
      args: powershellArgs(SAPI_SPEAK)
    });
    child.stdin.write(`${sapiRequest(utterance)}\n`);
    return {
      done,
      cancel: () => child.kill(),
      pause: () => child.stdin.write("pause\n"),
      resume: () => child.stdin.write("resume\n")
    };
  },
  async voices() {
    const { stdout } = await run(POWERSHELL, powershellArgs(SAPI_VOICES), { windowsHide: true });
    return sapiVoicesSchema.parse(JSON.parse(stdout)).map(voiceOf);
  }
};

/** The voices of `say -v ?`: a name, its locale and a sample after `#`. */
export function parseSayVoices(output: string) {
  return output.split("\n").flatMap(line => {
    const match = /^(.+?)\s+([a-z]{2,3}[_-]\w+)\s+#/.exec(line);
    return match?.[1] && match[2]
      ? [
          voiceOf({
            name: match[1],
            lang: match[2]
          })
        ]
      : [];
  });
}

const mac: SpeechEngine = {
  speak({ text, voice, rate, volume }) {
    const wordsPerMinute = String(Math.round(SAY_WORDS_PER_MINUTE * rate));
    const { child, done } = start({
      command: "say",
      args: [...(voice ? ["-v", voice.name] : []), "-r", wordsPerMinute, "-f", "-"]
    });
    // `[[...]]` is a command to `say`: only the volume's own may reach it
    child.stdin.end(`[[volm ${volume}]] ${text.replaceAll("[[", "[ [")}`);
    return {
      done,
      cancel() {
        child.kill("SIGCONT");
        child.kill();
      },
      pause: () => child.kill("SIGSTOP"),
      resume: () => child.kill("SIGCONT")
    };
  },
  async voices() {
    const { stdout } = await run("say", ["-v", "?"]);
    return parseSayVoices(stdout);
  }
};

/** The voices of `spd-say -L`: columns of name, language and variant under a header. */
export function parseSpeechDispatcherVoices(output: string) {
  return output
    .split("\n")
    .slice(1)
    .flatMap(line => {
      const [name, lang] = line.trim().split(/\s{2,}/);
      return name && lang
        ? [
            voiceOf({
              name,
              lang
            })
          ]
        : [];
    });
}

const SPD = "spd-say";

const linux: SpeechEngine = {
  speak({ text, lang, voice, rate, pitch, volume }) {
    const { done, child } = start({
      command: SPD,
      args: [
        "-w",
        "-r",
        String(
          rateOnScale({
            rate,
            limit: SPD_LIMIT
          })
        ),
        "-p",
        String(
          clamp({
            value: (pitch - 1) * SPD_LIMIT,
            limit: SPD_LIMIT
          })
        ),
        "-i",
        String(
          clamp({
            value: volume * SPD_LIMIT * 2 - SPD_LIMIT,
            limit: SPD_LIMIT
          })
        ),
        ...(voice ? ["-y", voice.name] : []),
        ...(lang ? ["-l", lang] : []),
        "--",
        text
      ]
    });
    return {
      done,
      cancel() {
        child.kill();
        // The daemon keeps speaking after its client is gone
        run(SPD, ["-C"]).catch(() => {});
      }
    };
  },
  async voices() {
    const { stdout } = await run(SPD, ["-L"]);
    return parseSpeechDispatcherVoices(stdout);
  }
};

/** The engine of the system the plugin runs on. */
export function systemEngine() {
  if (process.platform === NodePlatform.WINDOWS) {
    return windows;
  }

  return process.platform === NodePlatform.MAC ? mac : linux;
}
