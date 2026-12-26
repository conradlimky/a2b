/**
 * Development only. A picture of the page as it is on screen, without the note window. Browsers
 * can't photograph themselves, so the page is copied into an SVG with everything it needs inside.
 */
import { redraws } from "./redraws";

const X = "http://www.w3.org/1999/xhtml";
const S = "http://www.w3.org/2000/svg";
const LIVE = ["transform", "translate", "rotate", "scale", "opacity", "clip-path", "visibility", "background-color"];

const got = new Map<string, Promise<string>>();
function packed(url: string) {
  let p = got.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url))))
      .then((b) => new Promise<string>((ok, no) => {
        const f = new FileReader();
        f.onload = () => ok(f.result as string);
        f.onerror = no;
        f.readAsDataURL(b);
      }));
    got.set(url, p);
  }
  return p;
}

export async function capture(): Promise<string> {
  await new Promise((r) => requestAnimationFrame(r));
  redraws.forEach((f) => f());
  const w = innerWidth, h = innerHeight;
  const copy = document.body.cloneNode(true) as HTMLElement;
  const from = [...document.body.querySelectorAll<HTMLElement>("*")];
  const to = [...copy.querySelectorAll<HTMLElement>("*")];
  const moving = new Set(document.getAnimations().map((a) => a.effect as KeyframeEffect).filter((e) => !e.pseudoElement).map((e) => e.target));
  const jobs: Promise<unknown>[] = [];
  const drop: Element[] = [];
  from.forEach((a, i) => {
    const b = to[i]!;
    if (a.matches("script, iframe, nextjs-portal, #dev")) return void drop.push(b);
    const css = getComputedStyle(a);
    if (moving.has(a)) for (const k of LIVE) b.style.setProperty(k, css.getPropertyValue(k));
    if (a.scrollTop || a.scrollLeft) for (const k of b.children) if (k instanceof HTMLElement) k.style.translate = `${-a.scrollLeft}px ${-a.scrollTop}px`;
    if (css.position === "sticky") {
      // the copy doesn't scroll: put it where it is now
      b.style.position = "relative";
      const r = a.getBoundingClientRect(), p = a.parentElement!.getBoundingClientRect();
      if (r.top > p.top && scrollY) b.style.top = `${Math.max(0, -p.top)}px`;
      else b.style.top = "0";
    }
    if (a instanceof HTMLInputElement) {
      b.setAttribute("value", a.value);
      b.toggleAttribute("checked", a.checked);
    }
    if (a instanceof HTMLTextAreaElement) b.textContent = a.value;
    if (a instanceof HTMLSelectElement) [...b.querySelectorAll("option")].forEach((o, n) => o.toggleAttribute("selected", n === a.selectedIndex));
    if (a instanceof HTMLImageElement) {
      b.removeAttribute("loading");
      b.removeAttribute("srcset");
      jobs.push(packed(a.currentSrc || a.src).then((d) => b.setAttribute("src", d), () => {}));
    }
    if (a instanceof HTMLCanvasElement) {
      const m = document.createElement("img");
      m.src = a.toDataURL();
      m.className = a.className;
      m.style.cssText = `display:block;position:${css.position};inset:${css.inset};margin:${css.margin};width:${css.width};height:${css.height};max-width:none`;
      b.replaceWith(m);
    }
  });
  drop.forEach((b) => b.remove());
  await Promise.all(jobs);

  const svg = document.createElementNS(S, "svg");
  for (const a of document.documentElement.attributes) svg.setAttribute(a.name, a.value);
  svg.setAttribute("width", `${w}`);
  svg.setAttribute("height", `${h}`);
  const style = document.createElementNS(X, "style");
  const rules = [...document.styleSheets].flatMap((s) => {
    try {
      return [...s.cssRules].map((r) => r.cssText);
    } catch {
      return []; // another site's stylesheet
    }
  });
  style.textContent = `${rules.join("\n")}\n*,*::before,*::after{animation:none!important;transition:none!important}`;
  const hole = document.createElementNS(S, "foreignObject");
  hole.setAttribute("width", "100%");
  hole.setAttribute("height", "100%");
  copy.style.cssText += `;margin:${-scrollY}px 0 0;min-height:${document.documentElement.scrollHeight}px`;
  hole.append(copy);
  svg.append(style, hole);
  let text = new XMLSerializer().serializeToString(svg);

  // fonts and pictures named in the styles are packed inside too
  const URLS = /url\((?:&quot;|["'])?((?:https?:\/\/|\/)[^)"'&]+)(?:&quot;|["'])?\)/g;
  const all = new Map<string, string>();
  await Promise.all([...new Set([...text.matchAll(URLS)].map((m) => m[1]!))].map((u) => packed(u).then((d) => all.set(u, d), () => {})));
  text = text.replace(URLS, (was, u: string) => (all.has(u) ? `url(${all.get(u)})` : was));

  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  await img.decode();
  const k = Math.min(2, devicePixelRatio);
  const out = document.createElement("canvas");
  out.width = w * k;
  out.height = h * k;
  out.getContext("2d")!.drawImage(img, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
