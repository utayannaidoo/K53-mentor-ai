import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { signImageDimensions } from "@/lib/content/signs-dimensions";
import { signHref } from "@/lib/content/sign-category-pages";
import { SIGN_FAMILY_COPY, SIGN_PAGES } from "@/lib/content/sign-pages";

/**
 * Pictures for the guides: the official sign or marking beside the text that
 * explains it.
 *
 * Server-only by use: SIGN_PAGES carries the whole sign catalogue, so rendering
 * this from a client component would ship it to the browser.
 *
 * Signs are named by slug, the anchor each one has on the /road-signs pages, and
 * an unknown slug fails the build rather than leaving a gap. The caption is the
 * guide's own words, about the point being made, not the library's meaning
 * repeated.
 */
export function SignFigures({
  signs,
  className,
}: {
  signs: { slug: string; caption: string }[];
  className?: string;
}) {
  return (
    // Not a list: the guide shell styles every <ul> in the article as bullets.
    <div
      className={cn(
        "mt-5 grid gap-y-6 sm:gap-x-4",
        // Three stay in a row on a phone too: two columns would strand the last.
        signs.length === 3 ? "grid-cols-3 gap-x-2.5" : "grid-cols-2 gap-x-4 sm:grid-cols-4",
        className,
      )}
    >
      {signs.map(({ slug, caption }) => {
        const entry = SIGN_PAGES.find((p) => p.slug === slug);
        if (!entry) throw new Error(`SignFigures: no sign has the slug "${slug}"`);
        const { sign } = entry;
        const dims = signImageDimensions(sign.image) ?? { w: 400, h: 400 };
        return (
          <figure key={slug} className="min-w-0">
            <div className="flex h-24 items-center justify-center rounded-xl border border-border bg-white p-2 sm:h-32 sm:p-3">
              <Image
                src={sign.image}
                alt={`${sign.name}, a South African ${SIGN_FAMILY_COPY[sign.category].noun}`}
                width={dims.w}
                height={dims.h}
                sizes="180px"
                className="h-full w-full object-contain"
              />
            </div>
            <figcaption className="mt-2 text-xs leading-relaxed text-muted-foreground">
              <Link href={signHref(sign, slug)}>{sign.name}</Link>
              <span className="block">{caption}</span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
