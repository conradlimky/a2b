/** The sample guide (not from a trip), so Explore and recommendations have something to show. */
import type { Guide, GuideStop } from "@/domain/guides";
import { guideStopCount } from "@/domain/guides";
import type { ItemKind } from "@/domain/types";
import { seedUuid } from "./ids";
import { demoUserByName } from "./users";

const s = (name: string, lat: number, lng: number, kind: ItemKind, address: string, startTime: string | null, durationMinutes: number | null, notes = ""): GuideStop => ({
  name, kind, type: "place", lat, lng, address, startTime, durationMinutes, notes,
  travelModeToNext: "transit", openingHoursText: "", closedWeekdays: [], placeRef: null,
});

const content: Guide["content"] = {
  version: 1,
  title: "Seoul in two winter days",
  description: "Palaces in the morning, markets for lunch, warm museums when the wind picks up.",
  destinationLabel: "Seoul, South Korea",
  cityPack: "seoul",
  timezone: "Asia/Seoul",
  center: { lat: 37.5665, lng: 126.978 },
  days: [
    {
      title: "Palaces and old lanes",
      colour: null,
      plans: [{
        label: "A", title: "", isPrimary: true,
        stops: [
          s("Gyeongbokgung Palace", 37.5796, 126.977, "sight", "Jongno-gu, Seoul", "09:30", 120, "Go at opening; the guard ceremony is at 10:00."),
          s("Seochon Village", 37.58, 126.9695, "sight", "Jongno-gu, Seoul", "12:00", 60),
          s("Gwangjang Market", 37.57, 126.9996, "food", "Jongno-gu, Seoul", "13:30", 75, "Bindaetteok and mayak gimbap."),
          s("Cheonggyecheon Stream", 37.5692, 126.9787, "outdoor", "Jung-gu, Seoul", "16:00", 45),
          s("N Seoul Tower", 37.5512, 126.9882, "sight", "Yongsan-gu, Seoul", "17:30", 90, "Sunset is around 17:20 in January."),
        ],
      }],
    },
    {
      title: "East side, and a plan for the cold",
      colour: null,
      plans: [
        {
          label: "A", title: "", isPrimary: true,
          stops: [
            s("Changdeokgung Palace", 37.5794, 126.991, "sight", "Jongno-gu, Seoul", "09:30", 90),
            s("Ikseon-dong Hanok Street", 37.5745, 126.9897, "sight", "Jongno-gu, Seoul", "11:15", 60),
            s("Seoul Forest", 37.5444, 127.0374, "outdoor", "Seongdong-gu, Seoul", "14:00", 90),
            s("Dongdaemun Design Plaza", 37.5665, 127.0092, "sight", "Jung-gu, Seoul", "17:00", 60),
          ],
        },
        {
          label: "B", title: "Too cold outside", isPrimary: false,
          stops: [
            s("National Museum of Korea", 37.524, 126.9803, "sight", "Yongsan-gu, Seoul", "10:00", 150),
            s("Leeum Museum of Art", 37.5384, 126.999, "sight", "Yongsan-gu, Seoul", "14:00", 90),
          ],
        },
      ],
    },
  ],
};

const maya = demoUserByName("Maya")!;

export const DEMO_GUIDES: (Guide & { authorId: string })[] = [{
  id: seedUuid("guide:seoul-winter"),
  slug: "seoul-in-two-winter-days",
  tripId: null,
  authorId: maya.id,
  authorName: "A2B",
  title: content.title,
  destinationLabel: content.destinationLabel,
  cityPack: content.cityPack,
  summary: "Two compact days for a first winter visit.",
  dayCount: content.days.length,
  stopCount: guideStopCount(content),
  publishedAt: "2026-11-20T09:00:00.000Z",
  season: "winter",
  content,
}];
