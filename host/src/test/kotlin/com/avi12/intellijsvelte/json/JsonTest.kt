package com.avi12.intellijsvelte.json

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class JsonTest {
  private fun parse(text: String): JsonValue = JsonReader(text).readDocument()

  private fun roundTrip(value: JsonValue): JsonValue = parse(JsonWriter.write(value))

  @Test
  fun `reads every kind of value`() {
    val parsed = parse(""" { "a" : [ 1 , -2.5 , 1e3 , true , false , null ] , "b" : { } , "c" : [ ] } """)
    val numbers = listOf(JsonNumber(1.0), JsonNumber(-2.5), JsonNumber(1000.0))
    val expected =
      jsonObject(
        "a" to JsonArray(numbers + listOf(JsonBoolean(true), JsonBoolean(false), JsonNull)),
        "b" to JsonObject(emptyMap()),
        "c" to JsonArray(emptyList())
      )
    assertEquals(expected, parsed)
  }

  @Test
  fun `reads escapes and surrogate pairs`() {
    val parsed = parse(""""q\" b\\ s\/ \b\f\n\r\t \u00e9 \ud83d\ude00"""")
    assertEquals(JsonString("q\" b\\ s/ \b\u000C\n\r\t \u00e9 \ud83d\ude00"), parsed)
  }

  @Test
  fun `writes one line whatever the text holds`() {
    val text = "line\nbreak \u2028 tab\t quote\" slash\\ bell\u0007 \u05e9\u05dc\u05d5\u05dd \ud83d\ude00"
    val written = JsonWriter.write(JsonString(text))
    assertEquals(false, written.any { it == '\n' || it == '\r' || it == '\u2028' })
    assertEquals(JsonString(text), parse(written))
  }

  @Test
  fun `writes whole numbers without a fraction`() {
    val numbers = JsonArray(listOf(JsonNumber(3.0), JsonNumber(-0.5), JsonNumber(1e21), JsonNumber(Double.NaN)))
    assertEquals("[3,-0.5,1.0E21,null]", JsonWriter.write(numbers))
    assertEquals(JsonNumber(1e21), roundTrip(JsonNumber(1e21)))
  }

  @Test
  fun `round trips a nested document in member order`() {
    val document =
      jsonObject(
        "id" to 7.toJson(),
        "type" to "commit".toJson(),
        "data" to
          jsonObject(
            "ops" to JsonArray(listOf(jsonObject("op" to "create".toJson(), "isOn" to true.toJson())))
          ),
        "nothing" to null.toJson()
      )
    assertEquals(document, roundTrip(document))
    assertEquals(listOf("id", "type", "data", "nothing"), (roundTrip(document) as JsonObject).members.keys.toList())
  }

  @Test
  fun `rejects what is not JSON`() {
    val broken =
      listOf("", "{", "[1,]", "{\"a\":1,}", "01", "1.", "tru", "\"open", "\"\\x\"", "\"\\u12g4\"", "1 2", "nul")
    for (text in broken) {
      assertThrows(JsonParseException::class.java, { parse(text) }, text)
    }
  }

  @Test
  fun `reads members by shape`() {
    val value = parse("""{"count":3,"ratio":0.5,"names":["a",1,"b"],"isOn":true}""")
    assertEquals(3, value.member("count").intOrNull())
    assertEquals(null, value.member("ratio").intOrNull())
    assertEquals(listOf("a", "b"), value.member("names").stringsOrEmpty())
    assertEquals(true, value.member("isOn").booleanOrNull())
    assertEquals(JsonNull, value.member("missing"))
    assertThrows(JsonShapeException::class.java) { value.requireString("count") }
  }
}
