import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Shirt } from "lucide-react";
import {
  formatConcertDate,
  getPastConcerts,
  getUpcomingConcerts,
  type ChoirConcert,
} from "@/lib/choir";
import { getConcerts } from "@/lib/server/concerts";
import {
  concertDetails,
  countdown,
  dateBadge,
  monthSpan,
  pictureFor,
  shortDate,
} from "./concert-details";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Concerts & events",
  description:
    "Upcoming and recent concerts, major liturgies and choir performances at St. Paul's Catholic Chapel.",
};

const VIEWS = ["all", "upcoming", "recent"] as const;
type View = (typeof VIEWS)[number];

export default async function ConcertsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await searchParams;
  const view: View = VIEWS.includes(show as View) ? (show as View) : "all";

  const concerts = await getConcerts();
  const upcoming = getUpcomingConcerts(concerts);
  const past = getPastConcerts(concerts);
  const [next, ...later] = upcoming;

  const tabs: { view: View; label: string; count: number }[] = [
    { view: "all", label: "All events", count: upcoming.length + past.length },
    { view: "upcoming", label: "Upcoming", count: upcoming.length },
    { view: "recent", label: "Recent", count: past.length },
  ];

  return (
    <>
      <section className="border-b py-12 sm:py-14">
        <div className="container flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-gold-subtle px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-secondary">
              <CalendarDays className="h-3.5 w-3.5" />
              Concerts &amp; events
            </div>
            <h1 className="mt-3 font-serif text-4xl font-semibold text-primary sm:text-5xl">
              Where you can hear us next
            </h1>
            <p className="mt-3 max-w-2xl text-base text-foreground/75">
              Concerts, major liturgies and seasonal traditions. All times East Africa Time.
            </p>
          </div>
          <nav
            aria-label="Show"
            className="inline-flex self-start rounded-full border bg-card p-1 text-sm shadow-sm md:self-auto"
          >
            {tabs.map((t) => (
              <Link
                key={t.view}
                href={t.view === "all" ? "/concerts" : `/concerts?show=${t.view}`}
                scroll={false}
                aria-current={view === t.view ? "page" : undefined}
                className={
                  view === t.view
                    ? "rounded-full bg-primary px-4 py-1.5 font-medium text-primary-foreground"
                    : "rounded-full px-4 py-1.5 text-foreground/75 hover:text-primary"
                }
              >
                {t.label} ({t.count})
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {view !== "recent" && (
        <section className="py-12 sm:py-14">
          <div className="container">
            <SectionHeading title="Upcoming" count={upcoming.length} note={monthSpan(upcoming)} />
            {!next ? (
              <p className="mt-6 text-muted-foreground">
                Nothing on the calendar right now — check back soon, or{" "}
                <a href="/contact" className="text-primary underline-offset-4 hover:underline">
                  ask us
                </a>{" "}
                what we&apos;re rehearsing.
              </p>
            ) : (
              <div className="mt-6 space-y-6">
                <FeaturedCard concert={next} />
                {later.length > 0 && (
                  <div className="grid gap-6 md:grid-cols-2">
                    {later.map((c, i) => (
                      <UpcomingCard key={c.slug} concert={c} index={i + 1} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {view !== "upcoming" && past.length > 0 && (
        <section className={view === "all" ? "border-t py-12 sm:py-14" : "py-12 sm:py-14"}>
          <div className="container">
            <SectionHeading
              title="Recent"
              count={past.length}
              note="Past liturgies, retreats and outreach"
            />
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {past.map((c) => (
                <RecentCard key={c.slug} concert={c} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function SectionHeading({ title, count, note }: { title: string; count: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="flex items-center gap-3 font-serif text-3xl font-semibold text-primary">
        {title}
        <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-xs font-semibold text-muted-foreground">
          {count}
        </span>
      </h2>
      {note && <p className="text-xs font-medium text-muted-strong">{note}</p>}
    </div>
  );
}

function DateAndPlace({ concert, time }: { concert: ChoirConcert; time: string }) {
  return (
    <div className="space-y-1 text-[13px] text-foreground/75">
      <p className="flex items-center gap-2">
        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-secondary" />
        {formatConcertDate(concert.startsAt)} · {time}
      </p>
      <p className="flex items-start gap-2">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
        {concert.venue}
      </p>
    </div>
  );
}

function detailsLabel(concert: ChoirConcert) {
  return concert.poster ? "View details & poster" : "View details";
}

/** The next concert, given the width of the page. */
function FeaturedCard({ concert }: { concert: ChoirConcert }) {
  const { time, uniform, dress } = concertDetails(concert);
  return (
    <article className="grid overflow-hidden rounded-xl border bg-card shadow-sm md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="relative aspect-[16/10] bg-muted md:aspect-auto md:min-h-[18rem]">
        <Image
          src={pictureFor(concert, 0)}
          alt=""
          fill
          priority
          sizes="(min-width: 768px) 42vw, 100vw"
          className="object-cover object-[center_top]"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-card/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          {concert.pinned ? "Featured" : "Next performance"}
        </span>
      </div>
      <div className="flex flex-col p-6 sm:p-7">
        <DateAndPlace concert={concert} time={time} />
        <h3 className="mt-3 font-serif text-2xl font-semibold text-primary">{concert.title}</h3>
        <p className="mt-3 text-foreground/80">{concert.blurb}</p>
        {uniform && (
          <div className="mt-4 flex gap-2.5 rounded-lg bg-muted p-3.5 text-sm text-foreground/80">
            <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
            <p>
              <span className="font-semibold text-foreground">Uniform:</span> {uniform}.{" "}
              {dress.join(" ")}
            </p>
          </div>
        )}
        <div className="min-h-6 flex-1" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <span className="text-xs font-medium text-muted-strong">
            {countdown(concert.startsAt)} · East Africa Time
          </span>
          <Link
            href={`/concerts/${concert.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-deep"
          >
            {detailsLabel(concert)} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function UpcomingCard({ concert, index }: { concert: ChoirConcert; index: number }) {
  const { time, uniform } = concertDetails(concert);
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="relative aspect-[16/8] bg-muted">
        <Image
          src={pictureFor(concert, index)}
          alt=""
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover object-[center_top]"
        />
        <span className="absolute left-3 top-3 rounded-full bg-card/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-primary shadow-sm">
          {dateBadge(concert.startsAt)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-serif text-xl font-semibold text-primary">{concert.title}</h3>
        <div className="mt-2">
          <DateAndPlace concert={concert} time={time} />
        </div>
        <p className="mt-3 text-sm text-foreground/80">{concert.blurb}</p>
        {uniform && (
          <span className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-muted px-3 py-1 text-xs text-foreground/75">
            <Shirt className="h-3.5 w-3.5 text-secondary" />
            Uniform: {uniform}
          </span>
        )}
        <div className="min-h-5 flex-1" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <span className="text-xs font-medium text-muted-strong">{countdown(concert.startsAt)}</span>
          <Link
            href={`/concerts/${concert.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium text-primary hover:border-primary"
          >
            {detailsLabel(concert)} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function RecentCard({ concert }: { concert: ChoirConcert }) {
  const { time, uniform } = concertDetails(concert);
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
      {concert.poster && (
        <div className="relative aspect-[16/9] bg-muted">
          <Image
            src={concert.poster}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover object-[center_top]"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
          {shortDate(concert.startsAt)} · {time}
        </p>
        <h3 className="mt-1 font-serif text-lg font-semibold text-primary">{concert.title}</h3>
        <p className="mt-1 flex items-start gap-1.5 text-[13px] text-foreground/70">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
          {concert.venue}
        </p>
        <p className="mt-3 text-sm text-foreground/80">{concert.blurb}</p>
        <div className="min-h-4 flex-1" />
        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <span className="truncate text-xs text-muted-strong">
            {uniform ? `Uniform: ${uniform}` : ""}
          </span>
          <Link
            href={`/concerts/${concert.slug}`}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Details <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
