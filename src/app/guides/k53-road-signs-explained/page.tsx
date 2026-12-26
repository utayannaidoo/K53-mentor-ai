import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";
import { SignFigures } from "@/components/guides/guide-figures";

export const metadata: Metadata = {
  title: "South African road signs explained: shapes, colours & categories",
  description:
    "Regulatory, warning and guidance signs — what each shape and colour tells you before you read a word, and how the test examines them across 28 questions.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="k53-road-signs-explained"
      quiz={{ categories: ["signs"] }}
      title="South African road signs explained: shapes, colours & categories"
      intro="Nobody memorises South Africa's road signs one plate at a time — there are too many, and the test knows it. Category, shape and colour form a grammar that tells you what a sign is allowed to do before you've read it."
      faq={[
        {
          question: "What are the main types of road signs in South Africa?",
          answer:
            "Regulatory signs give orders you must obey, such as stop, yield and speed limits. Warning signs tell you about a hazard ahead. Guidance and information signs help you find your way. Road markings and traffic signals are examined in the same section of the learner's test.",
        },
        {
          question: "What does a red circle on a road sign mean?",
          answer:
            "A red ring prohibits something: overtaking, stopping, turning, a class of vehicle, or driving faster than the number inside it. A blue circle is the opposite kind of order, because it tells you what you must do.",
        },
        {
          question: "What does a blue circle with a number on it mean?",
          answer:
            "It is a minimum speed. You may not drive slower than the number shown, in km/h. The same number inside a red ring is a speed limit, which is the most you may drive.",
        },
        {
          question: "What is the difference between no parking and no stopping?",
          answer:
            "Under a no-parking sign (a P with a red line through it) you may still stop briefly to load or to let someone out. Under a no-stopping sign (an S with a red line through it) you may not stop even for a moment.",
        },
      ]}
    >
      <section>
        <h2>The three jobs a sign can do</h2>
        <p>
          Every sign on a South African road does one of three jobs, defined
          under the National Road Traffic Act framework:
        </p>
        <ul>
          <li>
            <strong>Regulatory (control) signs</strong> are orders with the
            force of law — stop, yield, speed limits, no entry. Disobeying one
            isn't a preference, it's an offence.
          </li>
          <li>
            <strong>Warning signs</strong> flag a hazard ahead: a sharp bend,
            pedestrians, a level crossing. They advise rather than command.
          </li>
          <li>
            <strong>Guidance and information signs</strong> help you navigate —
            routes, directions, distances, facilities. Ignoring them costs you
            nothing but time.
          </li>
        </ul>
        <SignFigures
          signs={[
            { slug: "stop", caption: "Regulatory: an order. Stop completely, every time." },
            { slug: "children-ahead", caption: "Warning: a hazard ahead. You decide how much to slow down." },
            { slug: "information-centre", caption: "Information: useful, and entirely optional." },
          ]}
        />
        <p>
          Identify the job first and you already know how much the sign can
          demand of you — which is most of what sign questions actually ask.
        </p>
      </section>
      <section>
        <h2>Shapes carry meaning before words do</h2>
        <ul>
          <li>
            <strong>Octagon</strong> — stop. The only other place you will see
            the shape is on the back of a flag person's stop/go board, where the
            yellow side says GO.
          </li>
          <li>
            <strong>Inverted triangle</strong> — yield. A symbol inside it says
            what you are yielding at, such as a traffic circle or a pedestrian
            crossing.
          </li>
          <li>
            <strong>Circles (discs)</strong> — regulatory orders: prohibitions
            and restrictions in a red ring, positive commands such as a
            compulsory direction on blue discs.
          </li>
          <li>
            <strong>Upright triangles</strong> — warnings about conditions on
            the road ahead.
          </li>
          <li>
            <strong>Rectangles</strong> — information and guidance: directions,
            distances, route markers, services.
          </li>
          <li>
            <strong>Diamonds</strong> — only two signs in the K53 manual use
            the shape: the red pedestrian-priority sign and the yellow
            priority-road sign. Neither is a warning, unlike in countries such
            as the United States, where warning signs are diamonds.
          </li>
        </ul>
        <SignFigures
          signs={[
            { slug: "yield", caption: "Upside-down triangle: give way." },
            { slug: "no-overtaking", caption: "Red ring: something you may not do." },
            { slug: "pass-on-the-side-shown", caption: "Blue disc: something you must do." },
            { slug: "priority-road", caption: "Yellow diamond: you have priority at the junction ahead." },
          ]}
        />
        <p>
          Learn these shapes once and "hundreds of signs" collapses into a
          handful of buckets — the shape narrows the job before you've read a
          word.
        </p>
      </section>
      <section>
        <h2>Colours narrow it further</h2>
        <ul>
          <li>
            <strong>Red</strong> — prohibition and restriction: the ring around
            a speed limit, the border on stop and yield.
          </li>
          <li>
            <strong>Blue</strong> — discs that give compulsory instructions, and
            parking, lane-reservation and freeway signs.
          </li>
          <li>
            <strong>Yellow</strong> — temporary conditions. A familiar sign on a
            yellow background means roadworks or a deviation: the normal rule is
            suspended here, the temporary one applies.
          </li>
          <li>
            <strong>Green</strong> — routes, directions and distances on the big
            roadside boards, and information signs such as no through road.
          </li>
          <li>
            <strong>Brown</strong> — tourism and leisure facilities.
          </li>
        </ul>
        <p>
          Shape plus colour identifies most plates at a glance — which is
          exactly the fluency the test rewards and exam pressure requires.
        </p>
      </section>
      <section>
        <h2>Same number, opposite meaning</h2>
        <p>
          Speed signs show why colour matters more than the figure on the sign.
          A number in a <strong>red ring</strong> is a maximum: go faster and you
          are breaking the limit. A number on a <strong>blue disc</strong> is a{" "}
          <strong>minimum</strong>: you may not drive slower than it, because the
          sign is used where slow vehicles would disrupt the traffic. A number on
          a plate below a warning sign is only advice, worked out by road
          engineers for that hazard — though if you crash above it, it can count
          against you.
        </p>
        <SignFigures
          signs={[
            { slug: "speed-limit", caption: "Red ring: 60 km/h is the most you may drive." },
            { slug: "minimum-speed", caption: "Blue disc: 50 km/h is the least you may drive." },
            { slug: "recommended-speed-plate", caption: "Plate under a warning: a recommended speed for that hazard." },
          ]}
        />
      </section>
      <section>
        <h2>Signs learners mix up</h2>
        <ul>
          <li>
            <strong>No parking and no stopping.</strong> Under the crossed-out P
            you may stop briefly to load or let someone out. Under the
            crossed-out S you may not stop at all.
          </li>
          <li>
            <strong>Traffic circle ahead and go clockwise.</strong> The
            upside-down triangle comes before the circle and tells you to be
            ready to yield.
            The blue disc is the order to travel clockwise around it.
          </li>
          <li>
            <strong>A restriction warning and the restriction.</strong> A
            triangle with a height or width on it says a limit is coming. The
            red ring further on is the limit itself, and driving past that one is
            the offence.
          </li>
        </ul>
        <SignFigures
          signs={[
            { slug: "no-parking", caption: "A quick stop is still allowed." },
            { slug: "no-stopping", caption: "Not even a quick stop." },
            { slug: "traffic-circle-ahead", caption: "Get ready to yield." },
            { slug: "proceed-clockwise-at-the-junction", caption: "Drive clockwise around it." },
          ]}
        />
      </section>
      <section>
        <h2>Temporary signs, and signs that end a rule</h2>
        <p>
          A yellow background marks a sign as temporary. It is put up for
          roadworks or an incident, and it binds you exactly as the permanent
          one does. A red cross through a sign you already know means that its
          rule stops there: past the crossed-out headlight sign, for example, you
          no longer have to drive with your headlights on because of it.
        </p>
        <SignFigures
          signs={[
            { slug: "loose-stones-ahead-temporary", caption: "Yellow inside the triangle: a temporary warning." },
            { slug: "proceed-in-the-direction-shown-temporary", caption: "A yellow disc is a temporary command." },
            { slug: "headlights-on", caption: "Headlights on from here." },
            { slug: "end-of-headlights-on-requirement", caption: "The headlight rule ends here." },
          ]}
        />
        <p>
          Every sign mentioned here is in our{" "}
          <Link href="/road-signs">road signs library</Link> with its full
          meaning. The Department of Transport publishes its own{" "}
          <a href="https://www.natis.gov.za/images/learners/2_Manual_on_Road_Traffic_Signs_v100_Jun_2012.pdf">
            learner driver manual on road traffic signs
          </a>
          , which is free to download.
        </p>
      </section>
      <section>
        <h2>Signals and markings share the section</h2>
        <p>
          The exam section is officially <em>road signs, signals and markings</em>
          {" "}— traffic lights, painted road markings and the hand signals an
          officer uses to direct traffic are examined inside it too. Study them
          as one subject, because the paper does.
        </p>
      </section>
      <section>
        <h2>How the test examines signs</h2>
        <p>
          This section carries <strong>28 of the 64 questions</strong>, with a
          pass mark of <strong>23</strong>. And the questions go beyond naming a
          plate — expect applications: who gives way under this sign, what it
          permits at this hour. That's where{" "}
          <strong>qualifier plates</strong> catch people out: a small
          supplementary panel beneath a sign changes its meaning — hours
          (<em>06:00–09:00</em>), vehicle classes, distances. Always read the
          plate under the plate.
        </p>
      </section>
      <section>
        <h2>How to study them</h2>
        <p>
          Categories and shapes first, individual plates second, applications
          last. Once shape and colour carry the meaning for you, new signs slot
          into buckets instead of stacking onto a memorisation pile — and
          application questions become reading comprehension rather than
          recall.
        </p>
        {/* /study/* is auth-gated — organic readers landing here from search
            were sent to a login screen. The free assessment is the public
            entry point. */}
        <p>
          K53 Mentor's <Link href="/onboarding">free practice</Link> checks
          your signs against the real pass mark and feeds whatever you miss back
          into your study plan until it sticks.
        </p>
      </section>
    </LegalPage>
  );
}
