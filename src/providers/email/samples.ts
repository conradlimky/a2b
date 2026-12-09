/**
 * Sample confirmation emails written for A2B's demo and tests (no real sender's wording or
 * branding). The mock mailbox serves them; e2e pastes the first one.
 */
export interface SampleEmail {
  from: string;
  subject: string;
  text: string;
}

export const SAMPLE_FLIGHT: SampleEmail = {
  from: "bookings@example-air.test",
  subject: "Your e-ticket: MU-580 Seoul Incheon to Kunming",
  text: `Thank you for booking with us.

Booking reference: K7Q2PX
Passenger: Conrad Lim

Flight MU-580
From: Seoul Incheon (ICN)
To: Kunming Changshui (KMG), via Nanjing (NKG)
Departs: 11 Jan 2027, 12:15
Arrives: 11 Jan 2027, 20:40

Please be at the airport three hours before departure.`,
};

export const SAMPLE_HOTEL: SampleEmail = {
  from: "stay@example-hotels.test",
  subject: "Reservation confirmed: Hotel Namsan View, 2 nights",
  text: `Your stay is confirmed.

Hotel Namsan View
Address: 12 Sopa-ro, Jung-gu, Seoul
Confirmation number: HNV88213
Check-in: 2027-01-07 15:00
Check-out: 2027-01-09 11:00
Guests: 1`,
};

export const SAMPLE_EMAILS: SampleEmail[] = [SAMPLE_FLIGHT, SAMPLE_HOTEL];
