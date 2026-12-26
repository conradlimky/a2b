/** The pictures drawn onto things in the case: the folded map, the phone's screen, the cube letters. */
import type { CanvasTexture } from "three";
import { INK } from "@/design/places";
import { FONT } from "@/features/belt/tag";
import { fitPoints, type LatLngPoint } from "@/lib/sketch";
import { draw } from "@/three/models";

export interface MapRoute {
  colour: string;
  points: LatLngPoint[];
}
export interface PhoneScreen {
  top: string;
  big: string;
  rows: { small: string; text: string }[];
}

/** the trip's own routes on a paper map; the parks and streets behind them are only paper */
export const mapPicture = (routes: MapRoute[]): CanvasTexture =>
  draw(800, 500, (c) => {
    c.fillStyle = "#f3e7cf";
    c.fillRect(0, 0, 800, 500);
    c.fillStyle = "#b9e59a";
    for (const [x, y, w, h] of [[90, 90, 120, 60], [690, 70, 110, 50], [640, 420, 130, 60], [120, 440, 110, 40], [420, 60, 70, 36], [300, 300, 60, 30]]) {
      c.beginPath();
      c.ellipse(x, y, w, h, 0.2, 0, 7);
      c.fill();
    }
    c.strokeStyle = "#ffffff";
    c.lineWidth = 7;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(-20, 30 + i * 62);
      c.quadraticCurveTo(380, (i * 97) % 500, 820, 70 + ((i * 131) % 420));
      c.stroke();
    }
    c.strokeStyle = "#69b9f5";
    c.lineWidth = 34;
    c.beginPath();
    c.moveTo(-20, 300);
    c.bezierCurveTo(220, 190, 360, 390, 560, 270);
    c.bezierCurveTo(660, 220, 740, 260, 820, 250);
    c.stroke();
    // outliers (a day trip far away) would squash the city: fit the middle of the crowd
    const all = routes.flatMap((r) => r.points);
    if (!all.length) return;
    const mid = (f: (p: LatLngPoint) => number, q: number) => all.map(f).sort((a, b) => a - b)[Math.floor((all.length - 1) * q)];
    const near = all.filter((p) => p.lat >= mid((x) => x.lat, 0.1) && p.lat <= mid((x) => x.lat, 0.9) && p.lng >= mid((x) => x.lng, 0.1) && p.lng <= mid((x) => x.lng, 0.9));
    const at = fitPoints(near.length > 1 ? near : all, { w: 800, h: 500, pad: 80 });
    for (const r of routes.slice(0, 5)) {
      const pts = r.points.map(at);
      c.strokeStyle = r.colour;
      c.lineWidth = 9;
      c.lineJoin = c.lineCap = "round";
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.stroke();
      pts.forEach((p, i) => {
        c.beginPath();
        c.arc(p.x, p.y, 19, 0, 7);
        c.fillStyle = "#ffffff";
        c.fill();
        c.beginPath();
        c.arc(p.x, p.y, 15, 0, 7);
        c.fillStyle = r.colour;
        c.fill();
        c.fillStyle = "#ffffff";
        c.font = `800 20px ${FONT}`;
        c.textAlign = "center";
        c.fillText(String(i + 1), p.x, p.y + 7);
      });
    }
  });

const fit = (c: CanvasRenderingContext2D, text: string, w: number) => {
  let s = text;
  while (s.length > 1 && c.measureText(s).width > w) s = s.slice(0, -2) + "…";
  return s;
};

export const phonePicture = (p: PhoneScreen): CanvasTexture =>
  draw(312, 640, (c) => {
    c.fillStyle = "#1f7fd6";
    c.fillRect(0, 0, 312, 640);
    c.fillStyle = "#ffffff";
    c.textAlign = "left";
    c.font = `700 32px ${FONT}`;
    c.fillText(fit(c, p.top, 260), 28, 74);
    c.font = `800 82px ${FONT}`;
    c.fillText(p.big, 26, 158, 264);
    p.rows.slice(0, 3).forEach((r, i) => {
      const y = 194 + i * 140;
      c.fillStyle = i ? "#4e9fe6" : "#ffffff";
      c.beginPath();
      c.roundRect(22, y, 268, 122, 22);
      c.fill();
      c.fillStyle = i ? "#ffffff" : INK;
      c.font = `600 27px ${FONT}`;
      c.fillText(r.small, 42, y + 46);
      c.font = `800 31px ${FONT}`;
      c.fillText(fit(c, r.text, 232), 42, y + 90);
    });
  });

/** a big letter; `turned` for the phone layout, where the case lies the other way round */
export const letterPicture = (letter: string, turned: boolean): CanvasTexture =>
  draw(128, 128, (c) => {
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 128, 128);
    c.translate(64, 64);
    if (turned) c.rotate(-Math.PI / 2);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `900 92px ${FONT}`;
    c.fillText(letter, 0, 32);
  });
