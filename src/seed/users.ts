import { seedUuid } from "./ids";

/**
 * Demo accounts that own the seed trips. In fixture mode they are picked on the sign-in page;
 * locally in Supabase they are real auth users (password in scripts/gen-seed-sql.ts).
 */
export interface DemoUser {
  id: string;
  email: string;
  name: string;
  homeCurrency: string;
}

export const DEMO_USERS: DemoUser[] = [
  { key: "you", email: "you@a2b.test", name: "You", homeCurrency: "SGD" },
  { key: "maya", email: "maya@a2b.test", name: "Maya", homeCurrency: "SGD" },
  { key: "ken", email: "ken@a2b.test", name: "Ken", homeCurrency: "SGD" },
  { key: "priya", email: "priya@a2b.test", name: "Priya", homeCurrency: "SGD" },
].map(({ key, ...u }) => ({ ...u, id: seedUuid(`user:${key}`) }));

export const demoUserByName = (name: string) => DEMO_USERS.find((u) => u.name === name) ?? null;
