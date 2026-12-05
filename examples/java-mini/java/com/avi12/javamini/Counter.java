package com.avi12.javamini;

/** An object TypeScript makes with {@code Counter.new()} and keeps a handle of. */
public class Counter {
  private int count;

  public int next() {
    count++;
    return count;
  }
}
