/** Flight status (delays, gate changes). Off by default; real providers need an account. */
export interface FlightStatus {
  flightNo: string;
  date: string;
  state: "scheduled" | "delayed" | "departed" | "landed" | "cancelled";
  delayMinutes: number;
  gate: string | null;
  terminal: string | null;
  updatedAt: string;
  provider: string;
}

export interface FlightStatusProvider {
  readonly id: string;
  status(flightNo: string, date: string): Promise<FlightStatus | null>;
}

/** Deterministic script: flight numbers ending in an odd digit run 25 min late with a gate change. */
export const mockFlights: FlightStatusProvider = {
  id: "mock",
  async status(flightNo, date) {
    const digits = flightNo.replace(/\D/g, "");
    if (!digits) return null;
    const late = Number(digits.slice(-1)) % 2 === 1;
    return {
      flightNo,
      date,
      state: late ? "delayed" : "scheduled",
      delayMinutes: late ? 25 : 0,
      gate: late ? "B12" : "B7",
      terminal: "1",
      updatedAt: `${date}T00:00:00Z`,
      provider: "mock",
    };
  },
};
