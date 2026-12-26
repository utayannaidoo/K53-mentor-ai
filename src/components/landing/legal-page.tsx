import * as React from "react";
import Link from "next/link";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { Footer } from "@/components/landing/footer";
import { FOUNDER_NAME, SITE_URL, SUPPORT_EMAIL } from "@/lib/constants";
import { AUTHOR, JsonLd, PUBLISHER, breadcrumbSchema } from "@/lib/seo";
import { GUIDES, RELATED_GUIDES } from "@/app/guides/guides";
import { GuideQuiz } from "@/components/guides/guide-quiz";
import { PublicAdSlot } from "@/components/ads/public-ad-slot";
import type { CategoryId, SignCategory } from "@/types";

/**
 * A guide's sections with an ad between them, halfway down. A reader who gets
 * their answer early never reaches the end of the article, so the closing slot
 * alone misses them. Every guide has at least four sections today; a shorter one
 * would keep just the closing slot.
 */
function withMidArticleAd(children: React.ReactNode): React.ReactNode {
  const sections = React.Children.toArray(children);
  if (sections.length < 4) return children;
  const middle = Math.ceil(sections.length / 2);
  return [
    ...sections.slice(0, middle),
    <PublicAdSlot key="mid-article-ad" />,
    ...sections.slice(middle),
  ];
}

/** Shared chrome + prose layout for the legal/info pages linked from the footer. */
export function LegalPage({
  title,
  intro,
  updated,
  articleSlug,
  quiz,
  faq,
  children,
}: {
  title: string;
  intro: string;
  /**
   * ISO date (YYYY-MM-DD) the page was last substantively revised. Displayed
   * as a readable line and emitted verbatim as the Article schema's
   * datePublished/dateModified — Google's guidance for maintained articles
   * (rather than news) is that one honest date for both beats two invented
   * ones, and schema.org requires ISO 8601.
   *
   * Guides leave this unset: their date comes from the catalogue, which the
   * sitemap reads too, so the two can never disagree.
   */
  updated?: string;
  /**
   * Slug of the guide this page is, when it is one. Emits Article structured
   * data so the guides can earn a rich result — they exist to rank, and shipped
   * with no schema at all. Legal pages leave this unset.
   */
  articleSlug?: string;
  /**
   * Guides only: end the article with a five-question quiz from the starter
   * pack, optionally narrowed to the categories the guide is about, and to one
   * family of signs within them.
   */
  quiz?: { categories?: CategoryId[]; signFamily?: SignCategory };
  /**
   * Guides only: the follow-up questions a reader of this guide searches next,
   * rendered as a closing section and emitted as FAQPage structured data.
   * Plain-text answers — the schema serialises them verbatim.
   */
  faq?: { question: string; answer: string }[];
  children: React.ReactNode;
}) {
  const guide = articleSlug ? GUIDES.find((g) => g.slug === articleSlug) : undefined;
  const revised = updated ?? guide?.updated;
  const articleUrl = articleSlug ? `${SITE_URL}/guides/${articleSlug}` : null;

  const schemas: object[] = articleUrl
    ? [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description: intro,
          url: articleUrl,
          // The guide's own share card. Google requires an image for an
          // Article to be eligible for the larger result treatments.
          image: `${articleUrl}/opengraph-image`,
          ...(revised && { datePublished: revised, dateModified: revised }),
          inLanguage: "en-ZA",
          isAccessibleForFree: true,
          author: AUTHOR,
          publisher: PUBLISHER,
          mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        },
        breadcrumbSchema([
          { name: "K53 guides", path: "/guides" },
          { name: title, path: `/guides/${articleSlug}` },
        ]),
        ...(faq?.length
          ? [
              {
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: faq.map((item) => ({
                  "@type": "Question",
                  name: item.question,
                  acceptedAnswer: { "@type": "Answer", text: item.answer },
                })),
              },
            ]
          : []),
      ]
    : [];

  // Every guide links to three related guides: a reader who landed on one
  // answer gets signposted to the next question they were going to search
  // anyway. Three, not all of them; see RELATED_GUIDES for why.
  const siblings = guide
    ? RELATED_GUIDES[guide.slug].map((slug) => GUIDES.find((g) => g.slug === slug)!)
    : [];

  /** ISO → "1 August 2026". Manual so the output never shifts with the
   * server's locale or timezone — an ISO date parsed as UTC must not render
   * as the last day of July in a UTC+2 runtime. */
  const updatedLabel = revised
    ? (() => {
        const [y, m, d] = revised.split("-").map(Number);
        const months = [
          "January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December",
        ];
        return `${d} ${months[m - 1]} ${y}`;
      })()
    : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={schemas} />
      <MarketingNav />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="container max-w-3xl py-16 lg:py-20">
          {/* `text-4xl` is 3.5rem here, at which "cancellation" is 298px wide —
              36px past the 262px column a 320px phone leaves, so the Refunds
              title alone pushed the whole document sideways. Titles whose
              longest word is shorter (Privacy, Terms) happened to fit, which is
              why this only showed on one page. Step down at the narrow end and
              let a word that still cannot fit break instead of overflow. */}
          <h1 className="text-balance break-words font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          {updatedLabel && (
            <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
              Last updated: {updatedLabel}
              {/* Guides only: a byline that leads to who we are, as Google's
                  helpful-content guidance asks of articles. */}
              {articleSlug && (
                <>
                  {" · By "}
                  <Link
                    href="/about#who-runs-it"
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    {FOUNDER_NAME}
                  </Link>
                </>
              )}
            </p>
          )}
          <p className="mt-4 text-muted-foreground">{intro}</p>
          <div className="mt-10 space-y-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-2 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-muted-foreground [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_li]:text-sm [&_li]:leading-relaxed [&_li]:text-muted-foreground [&_section_a]:font-medium [&_section_a]:text-primary [&_section_a]:underline [&_section_a]:underline-offset-4">
            {/* Guides only. Terms, privacy and refunds never carry an ad. */}
            {articleSlug ? withMidArticleAd(children) : children}
            {faq && faq.length > 0 && (
              <section>
                <h2>Common questions</h2>
                {faq.map((item) => (
                  <div key={item.question} className="mt-5">
                    <h3 className="text-base font-semibold text-foreground">{item.question}</h3>
                    <p>{item.answer}</p>
                  </div>
                ))}
              </section>
            )}
          </div>
          {/* Outside the prose wrapper, whose descendant selectors would
              restyle the quiz's own paragraphs and lists. */}
          {articleSlug && quiz && (
            <div className="mt-12">
              <GuideQuiz
                slug={articleSlug}
                categories={quiz.categories}
                signFamily={quiz.signFamily}
              />
            </div>
          )}
          {/* Who wrote it, how it was checked, and how to report an error: the
              "who" and "how" that Google's helpful-content guidance asks pages
              to make clear. Every claim here is one the About page makes for
              all of the site's writing. */}
          {articleSlug && (
            <aside
              aria-labelledby="about-this-guide"
              className="mt-12 rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-muted-foreground"
            >
              <h2
                id="about-this-guide"
                className="font-display text-base font-semibold tracking-tight text-foreground"
              >
                About this guide
              </h2>
              <p className="mt-2">
                Written by {FOUNDER_NAME} with the help of AI tools, against official South
                African sources such as the National Road Traffic Act and its Regulations, the
                Department of Transport&apos;s manual of road traffic signs and the published K53
                practical test procedure. Every fact is recorded with the source it comes from, and
                facts with legal weight, such as distances, speed limits and licence codes, are
                checked against the Act and current regulations.{" "}
                <Link href="/sources" className="font-medium text-primary underline underline-offset-4">
                  Our sources
                </Link>{" "}
                lists them with links, and{" "}
                <Link href="/about" className="font-medium text-primary underline underline-offset-4">
                  About us
                </Link>{" "}
                explains how we check what we publish.
              </p>
              <p className="mt-2">
                Spotted a mistake or something out of date? Email{" "}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {SUPPORT_EMAIL}
                </a>{" "}
                and we will correct it in the next update.
              </p>
            </aside>
          )}
          {articleSlug && <PublicAdSlot className="mt-12" />}
          {siblings.length > 0 && (
            <nav aria-label="More K53 guides" className="mt-14 border-t border-border pt-8">
              {/* Same type scale as the article's own sections — this reads as
                  part of the page, not a widget bolted under it. */}
              <h2 className="font-display text-xl font-semibold tracking-tight">Keep reading</h2>
              <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                {siblings.map((g) => (
                  <li key={g.slug}>
                    <Link
                      href={`/guides/${g.slug}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {g.title}
                    </Link>{" "}
                    — {g.description}
                  </li>
                ))}
              </ul>
              {/* The index page, so the trail back is one hop from anywhere. */}
              <p className="mt-4 text-sm">
                <Link
                  href="/guides"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  All K53 guides
                </Link>
              </p>
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
