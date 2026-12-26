import { describe, expect, it } from "vitest";
import { parseRich, plainText, toggleBold, toggleList } from "./rich";

describe("formatted notes", () => {
  it("reads bold, lists and links", () => {
    expect(parseRich("Go **early**\n- tteokbokki\n- **hotteok**")).toEqual([
      { list: false, lines: [[{ text: "Go " }, { text: "early", bold: true }]] },
      { list: true, lines: [[{ text: "tteokbokki" }], [{ text: "hotteok", bold: true }]] },
    ]);
    expect(parseRich("Book (https://a.kr/x?y=1).")[0]!.lines[0]).toEqual([{ text: "Book (" }, { text: "https://a.kr/x?y=1", href: "https://a.kr/x?y=1" }, { text: ")." }]);
    expect(parseRich("**https://a.kr**")[0]!.lines[0]).toEqual([{ text: "https://a.kr", href: "https://a.kr", bold: true }]);
  });
  it("only ever links to web pages, and leaves loose stars alone", () => {
    expect(parseRich("javascript:alert(1) 2 ** 3 ** 4")[0]!.lines[0]).toEqual([{ text: "javascript:alert(1) 2 ** 3 ** 4" }]);
  });
  it("drops the marks for exports", () => {
    expect(plainText("Go **early**\n- tteokbokki")).toBe("Go early\n• tteokbokki");
  });
  it("switches bold on and off", () => {
    const on = toggleBold({ text: "Go early ok", from: 3, to: 9 });
    expect(on).toEqual({ text: "Go **early** ok", from: 5, to: 10 });
    expect(toggleBold(on)).toEqual({ text: "Go early ok", from: 3, to: 8 });
    expect(toggleBold({ text: "", from: 0, to: 0 })).toEqual({ text: "****", from: 2, to: 2 });
  });
  it("switches a list on and off for the lines touched", () => {
    const on = toggleList({ text: "Eat\na\nb\nEnd", from: 4, to: 7 });
    expect(on.text).toBe("Eat\n- a\n- b\nEnd");
    expect(toggleList({ text: on.text, from: 5, to: 9 }).text).toBe("Eat\na\nb\nEnd");
    expect(toggleList({ text: "", from: 0, to: 0 })).toEqual({ text: "- ", from: 2, to: 2 });
  });
});
