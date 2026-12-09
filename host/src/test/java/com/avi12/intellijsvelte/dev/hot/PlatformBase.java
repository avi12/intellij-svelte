package com.avi12.intellijsvelte.dev.hot;

/** Stands for a class of the platform: outside the plugin, called by name from inside the IDE. */
public class PlatformBase {
  public String label() {
    return "base";
  }

  public String shout(int times) {
    return label().repeat(times);
  }

  public String call() {
    return label() + "!";
  }

  @Override
  public String toString() {
    return "platform";
  }
}
