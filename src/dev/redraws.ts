/** Development only: things that draw on a canvas, asked to draw again just before a note photographs them (a canvas can only be read in the same breath). */
export const redraws = new Set<() => void>();
