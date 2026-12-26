import { expect, test } from "vitest";
import { diffLines } from "./diff";

const marks = { same: " ", removed: "-", added: "+" };
const run = (a: string, b: string) =>
  diffLines(a, b).map((l) => marks[l.type] + l.text);

test.each([
  ["distant edits", "a\nb\nc\nd\ne", "A\nb\nc\nd\nE", ["-a", "+A", " b", " c", " d", "-e", "+E"]],
  ["insertion", "a\nc", "a\nb\nc", [" a", "+b", " c"]],
  ["deletion", "a\nb\nc", "a\nc", [" a", "-b", " c"]],
  ["replacement", "a\nb\nc", "a\nx\nc", [" a", "-b", "+x", " c"]],
  ["repeated lines", "}\n}", "}\n}\n}", [" }", " }", "+}"]],
  ["identical input", "a\n\n  b", "a\n\n  b", [" a", " ", "   b"]],
  ["HTML-like text", "<b>a</b>", "<i>a</i>", ["-<b>a</b>", "+<i>a</i>"]],
  ["CRLF and final newline", "a\r\nb\r\n", "a\nb", [" a", " b"]],
])("%s", (_, before, after, expected) => {
  expect(run(before, after)).toEqual(expected);
});

test("numbers lines on both sides", () => {
  expect(diffLines("a\nc", "a\nb\nc")[2]).toEqual({
    type: "same",
    text: "c",
    oldLine: 2,
    newLine: 3,
  });
});

test("falls back safely on many short lines", () => {
  const result = diffLines("a\n".repeat(8000), "b\n".repeat(8000));
  expect(result).toHaveLength(16000);
  expect(result[0].type).toBe("removed");
  expect(result[8000].type).toBe("added");
});
