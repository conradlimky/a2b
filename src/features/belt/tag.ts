/** The luggage tag tied to a trip's case: a three-letter code, like an airport's, and the dates. */
import type { CanvasTexture } from "three";
import { INK } from "@/design/places";
import { draw } from "@/three/models";

export const FONT = "Gabarito, Pretendard, sans-serif";
/** pictures are drawn once, so the font has to be there first */
export const fontReady = () => document.fonts?.load(`800 40px ${FONT}`).catch(() => null);

export const tripCode = (t: { destinationLabel: string; title: string }) =>
  (t.destinationLabel || t.title).normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "A2B";

export const tagPicture = (code: string, when: string, colour: string): CanvasTexture =>
  draw(200, 320, (c) => {
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 200, 320);
    c.fillStyle = colour;
    c.fillRect(0, 0, 200, 74);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `800 82px ${FONT}`;
    c.fillText(code, 100, 166, 184);
    c.font = `700 25px ${FONT}`;
    c.fillText(when, 100, 206, 180);
    for (let x = 22, k = 3; x < 178; k = (k * 7 + 5) % 11) {
      const w = 2 + (k % 4) * 2;
      c.fillRect(x, 232, w, 64);
      x += w + 3 + (k % 3) * 2;
    }
  });
