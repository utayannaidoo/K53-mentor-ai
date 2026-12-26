import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";
import { SignFigures } from "@/components/guides/guide-figures";

export const metadata: Metadata = {
  title: "K53 road markings explained: lines, blocks & arrows",
  description:
    "What every painted line, block and arrow on South African roads actually means — and exactly how those markings are examined in the learner's licence test.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="k53-road-markings"
      quiz={{ categories: ["signs"], signFamily: "marking" }}
      title="K53 road markings explained: lines, blocks & arrows"
      intro="Paint never shouts, but the learner's test grades it as strictly as any sign. Learn the grammar once — colour, pattern, orientation — and the road-scene diagrams start reading themselves."
      faq={[
        {
          question: "What does a solid yellow line on the side of the road mean?",
          answer:
            "It depends where it is. Along the left edge of the road, with a shoulder beyond it, it is the left edge line: do not drive or overtake on the shoulder. Beside the kerb in town it means no parking at any time, although you may stop briefly to load or drop someone off.",
        },
        {
          question: "What does a red line on the side of the road mean?",
          answer:
            "No stopping. A solid red line bans stopping at all times, except in an emergency, and a broken red line bans it during the times on the accompanying sign.",
        },
        {
          question: "May you cross a solid white line in South Africa?",
          answer:
            "Not to overtake. You may cross a single solid line only to reach or leave an entrance on the other side, or to pass a stationary obstruction, and only when it is safe. Two solid lines side by side may be crossed only to pass a stationary vehicle or obstruction.",
        },
        {
          question: "What is the difference between a stop line and a yield line?",
          answer:
            "A stop line is a solid white line across your lane, and you must stop completely behind it every time. A yield line is a broken white line across your lane, where you give way and stop only if you have to.",
        },
      ]}
    >
      <section>
        <h2>Markings live inside the signs section</h2>
        <p>
          Markings aren't examined as a standalone topic. The exam section is
          officially <em>road signs, signals and markings</em> —{" "}
          <strong>28 of the 64 questions</strong>, with a pass mark of{" "}
          <strong>23</strong> — and painted lines, blocks and arrows share it
          with the plates and the traffic lights. Study the three together,
          because the paper does. If you haven't yet,{" "}
          <Link href="/guides/k53-road-signs-explained">
            our guide to South African road signs
          </Link>{" "}
          covers the plated half of the section; this page is the paint.
        </p>
      </section>
      <section>
        <h2>Lines that run with the road</h2>
        <p>
          Longitudinal markings run parallel to your travel, and each pattern
          is a complete instruction:
        </p>
        <ul>
          <li>
            <strong>Continuous yellow line along the left edge</strong> — the
            left edge line. The shoulder beyond it isn't a lane, so don't drive
            or overtake on it. It doesn't ban stopping: in an emergency, get
            the whole car to the left of it.
          </li>
          <li>
            <strong>Solid yellow line beside the kerb in town</strong> — no
            parking at any time, though you may halt briefly to load or drop
            off. A <strong>broken</strong> yellow line bans parking only during
            the hours on its sign.
          </li>
          <li>
            <strong>Solid red line beside the kerb</strong> — no stopping at
            all, at any time. A <strong>broken</strong> red line bans stopping
            during the hours on its sign.
          </li>
          <li>
            <strong>Continuous white line along the right edge</strong> — the
            right edge line beside a median. Don't drive or cross to the right
            of it.
          </li>
          <li>
            <strong>Continuous white line between you and another lane</strong>{" "}
            — a wall. Stay on your side; don't cross or overtake across it.
          </li>
          <li>
            <strong>Broken white lane line</strong> — divides lanes travelling
            the same way; move across it when it's safe to do so.
          </li>
        </ul>
        <SignFigures
          signs={[
            { slug: "no-parking-solid-yellow-line", caption: "Solid yellow at the kerb: no parking, but a quick stop is allowed." },
            { slug: "no-stopping-solid-red-line", caption: "Solid red at the kerb: no stopping, not even to drop someone off." },
            { slug: "no-overtaking-line", caption: "One solid white line: stay on your side of it." },
            { slug: "no-crossing-double-line", caption: "Two solid white lines: nobody crosses, from either side." },
          ]}
        />
        <p>
          The centre of a two-way road is <strong>white</strong> too, and the
          pattern carries the whole message: a <strong>broken</strong> white
          line may be crossed to overtake when it's safe; a{" "}
          <strong>continuous</strong> white line means stay on your side;{" "}
          <strong>two continuous white lines</strong> forbid crossing or
          overtaking in <em>either</em> direction; and where a continuous line
          is paired with a broken one, only traffic on the broken side may
          cross.
        </p>
      </section>
      <section>
        <h2>Lines and blocks that run across the road</h2>
        <ul>
          <li>
            <strong>Stop lines</strong> — a solid white bar across your lane at
            a stop sign or red light: come to a complete standstill behind it.
          </li>
          <li>
            <strong>Yield lines</strong> — a broken white line across the lane,
            where a stop line is solid: slow down and give way before you cross
            it, and stop only if you have to.
          </li>
          <li>
            <strong>Zebra crossings</strong> — broad white stripes across the
            road: pedestrians on the crossing go first, so slow down and stop
            if anyone is on it.
          </li>
          <li>
            <strong>Hatched and boxed areas</strong> — diagonally striped zones
            edged in continuous lines are out of bounds; where the edging is
            broken, cross or enter only when you must and it's safe. Busy city
            intersections are often boxed grid-style to keep standing traffic
            out of the junction itself — the scheme varies by municipality, so
            treat any box as "don't enter unless your exit is clear".
          </li>
        </ul>
        <SignFigures
          signs={[
            { slug: "stop-line", caption: "Solid across your lane: stop behind it, every time." },
            { slug: "yield-line", caption: "Broken across your lane: give way, and stop only if you must." },
            { slug: "block-pedestrian-crossing", caption: "White blocks: people crossing go first." },
            { slug: "box-junction", caption: "Yellow box: stay out until your exit is clear." },
          ]}
        />
      </section>
      <section>
        <h2>Arrows and words painted on the tar</h2>
        <p>
          Lane-use arrows near intersections commit your lane — straight-only,
          left-only, right-only, or a combination — and they carry the same
          weight as the sign that hangs above the same spot. Directional arrows
          through merges and complex bends steer you into the correct path;
          painted words such as <strong>SLOW</strong> or school warnings back up
          the roadside signs on approaches. Councils differ in how much they
          paint, so treat surface lettering as reinforcement: the sign is the
          authority, the paint is the reminder you can't miss.
        </p>
        <SignFigures
          signs={[
            { slug: "mandatory-direction-arrows", caption: "Yellow arrows are compulsory: choose your lane before you reach them." },
            { slug: "no-overtaking-line-ahead", caption: "These arrows warn that a solid line is about to start, so move back left." },
            { slug: "yield-ahead-marking", caption: "A long white triangle: a yield sign or yield line is coming up." },
          ]}
        />
      </section>
      <section>
        <h2>Why white, yellow and red mean different things</h2>
        <ul>
          <li>
            <strong>White</strong> organises moving traffic: centre lines, lane
            dividers and the right edge line. It also carries nearly all the
            across-the-road commands: stop lines, yield lines and pedestrian
            crossings.
          </li>
          <li>
            <strong>Yellow</strong> marks the left edge of the road and limits
            how you may use it: no-parking lines, box junctions, reserved lanes
            and compulsory lane arrows.
          </li>
          <li>
            <strong>Red</strong> has one job on the road edge: no stopping.
          </li>
        </ul>
        <p>
          Read the colour first and half the meaning is settled before you've
          looked at the pattern.
        </p>
      </section>
      <section>
        <h2>How the test examines markings</h2>
        <p>
          Expect a drawing or photograph of a road scene with the question
          hanging off the paint: what does this line permit, who gives way
          here, may you cross to overtake? Three habits catch nearly
          everything:
        </p>
        <ul>
          <li>
            <strong>Read the whole scene before the options.</strong> Which
            marking applies depends on where the question's vehicle sits — the
            same line means different things on either side of it.
          </li>
          <li>
            <strong>Watch the qualifier verbs.</strong> <em>May</em> asks what
            is allowed; <em>must</em> asks what is required. Swapping them
            silently is the classic lost mark.
          </li>
          <li>
            <strong>Note the pattern precisely.</strong> Single versus double,
            continuous versus broken — each flip rewrites the rule, and
            examiners choose the variant you weren't expecting.
          </li>
        </ul>
      </section>
      <section>
        <h2>Practise reading scenes, not just plates</h2>
        <p>
          Marking questions are scene-reading under a clock, which makes them
          prime mock material — a{" "}
          <Link href="/guides/k53-pass-mark-and-test-format#mock-test">timed mock test</Link> rehearses
          the real per-section pass marks, including this shared signs,
          signals and markings section.
        </p>
        {/* /study/* is auth-gated — organic readers landing here from search
            were sent to a login screen. The free assessment is the public
            entry point. */}
        <p>
          Not sure how your marking knowledge scores? K53 Mentor's{" "}
          <Link href="/onboarding">free practice</Link> marks you the way the
          examiner will, section by section, and feeds what you miss back into
          your study plan until it sticks.
        </p>
      </section>
    </LegalPage>
  );
}
