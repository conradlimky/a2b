// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isPublic, linkPreview, openable, readHead } from "./link-preview";

describe("which pages the server opens", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.100.100.200", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "fe80::1", "fd00:ec2::254", "64:ff9b::a00:1", "2002:7f00:1::", "2001:0:1::1", "nonsense"])("not %s", (ip) => expect(isPublic(ip)).toBe(false));
  it.each(["8.8.8.8", "172.32.0.1", "2606:4700::1111"])("%s is public", (ip) => expect(isPublic(ip)).toBe(true));
  it.each(["https://127.0.0.1/", "https://2130706433/", "https://0x7f.1/", "https://[::1]/", "https://8.8.8.8/", "https://shop.example:8443/", "ftp://shop.example/"])("not %s", (u) => expect(openable(u)).toBeNull());
  it("a name that points at this machine is refused when connecting", async () => {
    await expect(linkPreview("https://localhost./")).resolves.toBeNull();
    await expect(linkPreview("https://127.0.0.1.nip.invalid/")).resolves.toBeNull();
  });
});

describe("reading a page's head", () => {
  const at = new URL("https://shop.example/p/1");
  it("takes the title and picture, in any attribute order, with entities and relative addresses", () => {
    expect(readHead(`<head><meta content="Tom &amp; Jerry&#39;s &#xB9D8;" property='og:title'/><meta property=og:image content="/i/1.jpg"></head>`, at)).toEqual({ title: "Tom & Jerry's 맘", image: "https://shop.example/i/1.jpg" });
  });
  it("falls back to the page's own title, and gives nothing when there is nothing", () => {
    expect(readHead("<title>\n Cream  30 ml </title>", at)).toEqual({ title: "Cream 30 ml", image: null });
    expect(readHead("<p>hi</p>", at)).toBeNull();
  });
  it("leaves an unknown entity as it is", () => {
    expect(readHead("<title>A &constructor; B</title>", at)?.title).toBe("A &constructor; B");
  });
  it("never passes on an address that isn't a web page", () => {
    expect(readHead(`<meta property="og:title" content="x"><meta property="og:image" content="javascript:alert(1)">`, at)).toEqual({ title: "x", image: null });
  });
});
