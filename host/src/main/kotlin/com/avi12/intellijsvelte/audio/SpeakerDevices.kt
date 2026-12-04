package com.avi12.intellijsvelte.audio

import javax.sound.sampled.AudioSystem
import javax.sound.sampled.Mixer
import javax.sound.sampled.SourceDataLine

/** Every device that can play, named as the system names it; two with one name collapse into the first. */
internal fun speakerDevices(): List<Mixer.Info> =
  AudioSystem
    .getMixerInfo()
    .filter { AudioSystem.getMixer(it).sourceLineInfo.any { info -> info.lineClass == SourceDataLine::class.java } }
    .distinctBy { it.name }
