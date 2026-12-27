import Link from "next/link";
import { PageCard } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import { serverT } from "@/i18n";

export default function NotFound() {
  return (
    <PageCard place={PAGE.lost}>
      <p className="text-[17px]">{serverT("lost.missing")}</p>
      <Link href="/" className="font-semibold text-action hover:underline">
        {serverT("planner.backHome")}
      </Link>
    </PageCard>
  );
}
