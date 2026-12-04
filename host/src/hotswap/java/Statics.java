import java.lang.instrument.ClassDefinition;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import sun.misc.Unsafe;

/**
 * Gives the static fields a redefinition added their initial values. The JVM never runs a loaded class's initializer
 * again, so a Kotlin `object` would hold null in a new property: the new class is initialized once more under a
 * loader of its own, and what its added fields hold there is copied over. Every other field keeps its state.
 */
final class Statics {
  private final Map<Class<?>, Set<String>> before;

  private Statics(Map<Class<?>, Set<String>> before) {
    this.before = before;
  }

  /** Which static fields the classes about to be redefined have now. */
  static Statics before(List<ClassDefinition> changed) {
    Map<Class<?>, Set<String>> fields = new HashMap<>();
    for (ClassDefinition definition : changed) {
      Class<?> type = definition.getDefinitionClass();
      fields.put(type, namesOf(type));
    }
    return new Statics(fields);
  }

  private static Set<String> namesOf(Class<?> type) {
    return statics(type).stream().map(Field::getName).collect(Collectors.toSet());
  }

  private static List<Field> statics(Class<?> type) {
    List<Field> found = new ArrayList<>();
    for (Field field : type.getDeclaredFields()) {
      if (Modifier.isStatic(field.getModifiers())) {
        found.add(field);
      }
    }
    return found;
  }

  /** Answers what could not be initialized, as the end of the agent's answer. */
  String initialize(ClassLoader pluginLoader, Map<String, byte[]> built) {
    int initialized = 0;
    List<String> unset = new ArrayList<>();
    for (var entry : before.entrySet()) {
      Class<?> type = entry.getKey();
      List<Field> added;
      try {
        added = statics(type).stream().filter(field -> !entry.getValue().contains(field.getName())).toList();
      } catch (LinkageError unreadable) {
        continue;
      }
      if (added.isEmpty()) {
        continue;
      }
      try {
        Class<?> fresh = new Fresh(pluginLoader, type.getName(), built.get(type.getName())).initialized();
        for (Field field : added) {
          copy(fresh, field);
          initialized++;
        }
      } catch (Throwable error) {
        unset.add(type.getName() + " (" + error + ")");
      }
    }
    String unsaid = unset.isEmpty() ? "" : " unset=" + String.join(", ", unset);
    return (initialized == 0 ? "" : " initialized=" + initialized) + unsaid;
  }

  /** Writes past `final`, which reflection refuses for a static field. */
  @SuppressWarnings("removal")
  private static void copy(Class<?> fresh, Field target) throws ReflectiveOperationException {
    Field source = fresh.getDeclaredField(target.getName());
    source.setAccessible(true);
    Object value = source.get(null);
    Class<?> type = target.getType();
    boolean isForeign = value != null && !type.isPrimitive() && !type.isInstance(value);
    if (isForeign) {
      throw new IllegalStateException(target.getName() + " holds an instance of the class itself");
    }
    Field handle = Unsafe.class.getDeclaredField("theUnsafe");
    handle.setAccessible(true);
    Unsafe unsafe = (Unsafe) handle.get(null);
    Object base = unsafe.staticFieldBase(target);
    long offset = unsafe.staticFieldOffset(target);
    if (!type.isPrimitive()) {
      unsafe.putObjectVolatile(base, offset, value);
    } else if (type == boolean.class) {
      unsafe.putBooleanVolatile(base, offset, (Boolean) value);
    } else if (type == byte.class) {
      unsafe.putByteVolatile(base, offset, (Byte) value);
    } else if (type == short.class) {
      unsafe.putShortVolatile(base, offset, (Short) value);
    } else if (type == char.class) {
      unsafe.putCharVolatile(base, offset, (Character) value);
    } else if (type == int.class) {
      unsafe.putIntVolatile(base, offset, (Integer) value);
    } else if (type == long.class) {
      unsafe.putLongVolatile(base, offset, (Long) value);
    } else if (type == float.class) {
      unsafe.putFloatVolatile(base, offset, (Float) value);
    } else {
      unsafe.putDoubleVolatile(base, offset, (Double) value);
    }
  }

  /** Defines one class again, apart from the plugin's, which resolves everything else. */
  private static final class Fresh extends ClassLoader {
    private final String name;
    private final byte[] bytes;

    Fresh(ClassLoader parent, String name, byte[] bytes) {
      super(parent);
      this.name = name;
      this.bytes = bytes;
    }

    Class<?> initialized() throws ClassNotFoundException {
      return Class.forName(name, true, this);
    }

    @Override
    protected Class<?> loadClass(String requested, boolean isResolved) throws ClassNotFoundException {
      if (!requested.equals(name)) {
        return super.loadClass(requested, isResolved);
      }
      Class<?> loaded = findLoadedClass(requested);
      return loaded != null ? loaded : defineClass(requested, bytes, 0, bytes.length);
    }
  }
}
