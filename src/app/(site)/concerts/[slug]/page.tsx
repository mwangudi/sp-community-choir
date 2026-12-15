import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Shirt } from "lucide-react";
import { formatConcertDate, isUpcoming } from "@/lib/choir";
import { getConcerts } from "@/lib/server/concerts";
import { concertDetails, countdown } from "../concert-details";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function findConcert(slug: string) {
  return (await getConcerts()).find((c) => c.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const concert = await findConcert((await params).slug);
  if (!concert) return { title: "Concert not found" };
  return {
    title: concert.title,
    description: concert.blurb,
    openGraph: concert.poster ? { images: [concert.poster] } : undefined,
  };
}

export default async function ConcertPage({ params }: Props) {
  const concert = await findConcert((await params).slug);
  if (!concert) notFound();

  const { time, uniform, dress, programme, songs } = concertDetails(concert);
  const upcoming = isUpcoming(concert);

  return (
    <section className="py-10 sm:py-14">
      <div className="container max-w-5xl">
        <Link
          href="/concerts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> All concerts &amp; events
        </Link>

        <div
          className={
            concert.poster
              ? "mt-6 grid items-start gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
              : "mt-6"
          }
        >
          {concert.poster && (
            <a
              href={concert.poster}
              target="_blank"
              rel="noopener"
              className="block overflow-hidden rounded-xl border bg-card shadow-sm"
            >
              <Image
                src={concert.poster}
                alt={`Poster for ${concert.title}`}
                width={1200}
                height={1600}
                priority
                sizes="(min-width: 768px) 45vw, 100vw"
                className="h-auto w-full"
              />
            </a>
          )}

          <div>
            <span className="inline-flex rounded-full bg-gold-subtle px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-secondary">
              {upcoming ? countdown(concert.startsAt) : "Past event"}
            </span>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-primary sm:text-4xl">
              {concert.title}
            </h1>
            <div className="mt-4 space-y-1.5 text-foreground/80">
              <p className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0 text-secondary" />
                {formatConcertDate(concert.startsAt)} · {time}
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-secondary" />
                {concert.venue}
              </p>
            </div>

            <p className="mt-5 text-lg leading-relaxed text-foreground/85">{concert.blurb}</p>

            {uniform && (
              <div className="mt-5 flex gap-2.5 rounded-lg bg-muted p-4 text-foreground/80">
                <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                <p>
                  <span className="font-semibold text-foreground">Uniform:</span> {uniform}.{" "}
                  {dress.join(" ")}
                </p>
              </div>
            )}

            {programme.length > 0 && (
              <ul className="mt-5 space-y-2 border-t pt-5 text-foreground/80">
                {programme.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}

            {songs.length > 0 && (
              <div className="mt-6 border-t pt-5">
                <h2 className="font-serif text-xl font-semibold text-primary">Programme</h2>
                {songs.some((s) => s.slug) && (
                  <p className="mt-1 text-sm text-muted-foreground">Tap a song for its lyrics.</p>
                )}
                <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-foreground/80 marker:text-secondary">
                  {songs.map((song, i) => (
                    <li key={i}>
                      {song.slug ? (
                        <Link
                          href={`/repertoire/${song.slug}`}
                          className="text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
                        >
                          {song.title}
                        </Link>
                      ) : (
                        song.title
                      )}
                      {song.credit && (
                        <span className="text-muted-foreground"> ({song.credit})</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {concert.ctaHref && (
              <a
                href={concert.ctaHref}
                // Links off the site, such as a video, open in a new tab.
                {...(/^https?:\/\//.test(concert.ctaHref)
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-deep"
              >
                {concert.ctaLabel || "Find out more"} <ArrowRight className="h-4 w-4" />
              </a>
            )}

            <p className="mt-6 text-xs text-muted-strong">All times East Africa Time.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
