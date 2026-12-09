/** Each person's import address: forward confirmations to trips+<token>@<domain>. */
export const inboundDomain = () => process.env.NEXT_PUBLIC_INBOUND_EMAIL_DOMAIN || "in.a2b.localhost";

export const inboundAddress = (token: string) => `trips+${token}@${inboundDomain()}`;

/** The token from any "To" header that holds an import address ("Name <trips+abc@…>" too). */
export function inboundToken(to: string): string | null {
  const m = /trips\+([a-z0-9]{6,32})@/i.exec(to);
  return m ? m[1].toLowerCase() : null;
}
