import { ramp } from "./colour";

/** Horizon sky colour by sun altitude (degrees): indigo night → violet blue hour → rose/orange sunset → pale blue noon. */
export const SKY = [
  [-90, "#0c1035"],
  [-18, "#151a4a"],
  [-12, "#272b74"],
  [-8, "#4a3a9e"],
  [-5, "#7b45a6"],
  [-2.5, "#c9508a"],
  [0, "#f0607a"],
  [2, "#ff7f55"],
  [5, "#ffa64d"],
  [9, "#ffd27a"],
  [14, "#c3e5f3"],
  [20, "#93cff3"],
  [30, "#62b6ef"],
  [90, "#4aa3e8"],
] as const;

/** Temperature (°C) → ice blue … coral. */
export const TEMP = [
  [-14, "#3346c9"],
  [-8, "#3f7fe0"],
  [-3, "#5cc0ee"],
  [0, "#9fe3ec"],
  [4, "#ffd27a"],
  [10, "#ff9a5b"],
  [20, "#e8455f"],
] as const;

export const skyColour = (altitude: number) => ramp(SKY, altitude);
export const tempColour = (celsius: number) => ramp(TEMP, celsius);
