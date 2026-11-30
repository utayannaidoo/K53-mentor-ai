import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = {
  title: "Code 8 vs Code 10 vs Code 14 — which SA licence do you need?",
  description:
    "What each South African driving licence code covers (B, EB, C1, C, EC1, EC and motorcycle A1/A), what each one also lets you drive, minimum ages, the eyesight standard per code, and which learner's licence to book.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="which-licence-code-8-10-14"
      title="Code 8 vs Code 10 vs Code 14: which licence do you need?"
      intro="South Africans still use the old code numbers, the cards print the new letters, and the DLTC forms use both. Here's the translation, what each code lets you drive, and which learner's licence gets you there."
      faq={[
        {
          question: "Is Code 8 the same as Code B?",
          answer:
            "Yes. Code 8 is the old name for what the regulations now call Code B: a car, bakkie or other light vehicle up to 3 500 kg, towing a trailer of up to 750 kg. Code 10 is now C1 and Code 14 is now EC.",
        },
        {
          question: "Can I drive a truck with a Code 8 licence?",
          answer:
            "Only a light one. Code B covers goods vehicles and buses up to 3 500 kg GVM. Anything heavier needs a heavy-vehicle code, starting with C1 (Code 10) for rigid vehicles up to 16 000 kg.",
        },
        {
          question: "Do I need a Code 10 before I can get a Code 14?",
          answer:
            "No. To take a driving test you need a learner's licence that covers the class you're applying for, and the heavy learner's licence (Code 3) covers every heavy vehicle. Nothing in the regulations makes you hold Code 10 first.",
        },
        {
          question: "Does a car licence let me ride a motorcycle?",
          answer:
            "No. Motorcycle codes A1 and A are separate, and no car or truck code includes them. You need a Code 1 learner's licence and then a motorcycle driving licence.",
        },
      ]}
    >
      <section>
        <h2>Old numbers, new letters</h2>
        <p>
          The codes in the law today are letters. <strong>Regulation 99</strong> of the National
          Road Traffic Regulations defines <strong>B, EB, C1, C, EC1 and EC</strong> for cars and
          heavy vehicles, plus <strong>A1 and A</strong> for motorcycles. The numbers most people
          use are the names from before 1998, and they stuck. The three you'll hear most:
        </p>
        <ul>
          <li>
            <strong>Code 8 = B</strong>: cars, bakkies and other light vehicles.
          </li>
          <li>
            <strong>Code 10 = C1</strong>: rigid trucks and buses up to 16&nbsp;000&nbsp;kg.
          </li>
          <li>
            <strong>Code 14 = EC</strong>: the big articulated rigs and heavy combinations.
          </li>
        </ul>
        <p>
          The letters are worth learning, because they're what your card and the DLTC forms use.
          The codes C and EC1 sit between the three famous ones.
        </p>
      </section>
      <section>
        <h2>What each code covers</h2>
        <p>Straight from regulation 99, with the weights that decide which one you need:</p>
        <ul>
          <li>
            <strong>B (Code 8)</strong>: a motor vehicle up to 3&nbsp;500&nbsp;kg tare, or a bus
            or goods vehicle up to 3&nbsp;500&nbsp;kg GVM, towing a trailer of up to
            750&nbsp;kg GVM. This is the licence most people mean by "a driver's licence".
          </li>
          <li>
            <strong>EB</strong>: the same light vehicle towing a trailer of{" "}
            <strong>more than 750&nbsp;kg</strong> GVM, even when it's empty. Our <Link href="/guides/code-eb-trailer-licence">Code EB guide</Link> shows
            how to tell.
          </li>
          <li>
            <strong>C1 (Code 10)</strong>: a rigid vehicle over 3&nbsp;500&nbsp;kg and up to
            16&nbsp;000&nbsp;kg, such as a delivery truck or a mid-size bus, with a trailer of up
            to 750&nbsp;kg.
          </li>
          <li>
            <strong>C</strong>: a rigid bus or goods vehicle over 16&nbsp;000&nbsp;kg GVM, with a
            trailer of up to 750&nbsp;kg.
          </li>
          <li>
            <strong>EC1</strong>: an articulated vehicle whose truck-tractor has a gross
            combination mass over 3&nbsp;500&nbsp;kg and up to 16&nbsp;000&nbsp;kg, or a C1-size
            vehicle towing a trailer over 750&nbsp;kg.
          </li>
          <li>
            <strong>EC (Code 14)</strong>: an articulated vehicle whose truck-tractor has a
            gross combination mass over 16&nbsp;000&nbsp;kg, or a bus or goods vehicle over 16&nbsp;000&nbsp;kg towing a trailer over
            750&nbsp;kg: the truck-tractor and semi-trailer most people picture.
          </li>
        </ul>
        <p>
          GVM, the gross vehicle mass, is the maximum the vehicle is rated to weigh fully loaded,
          as printed on its plate. It's the rating that counts, not what's on board today.
        </p>
      </section>
      <section>
        <h2>What each licence also lets you drive</h2>
        <p>
          Bigger codes include smaller ones, so you never need two cards for a car and a truck.
          Under regulation 99:
        </p>
        <ul>
          <li>
            <strong>EB</strong> includes B.
          </li>
          <li>
            <strong>C1</strong> includes B.
          </li>
          <li>
            <strong>C</strong> includes B and C1.
          </li>
          <li>
            <strong>EC1</strong> includes B, C1 and EB.
          </li>
          <li>
            <strong>EC</strong> includes B, C1, C, EB and EC1: everything except motorcycles.
          </li>
        </ul>
        <p>
          Notice what C1 does <em>not</em> include: EB. A Code 10 driver who wants to tow a heavy
          caravan behind the family car still needs EB, EC1 or EC.
        </p>
      </section>
      <section>
        <h2>Motorcycles are separate</h2>
        <p>
          No car or truck code includes a motorcycle, so a Code 8 doesn't let you ride.{" "}
          <strong>A1</strong> covers motorcycles up to 125&nbsp;cm³ and <strong>A</strong> covers
          anything bigger. You start with a <strong>Code 1</strong> learner's licence, from 16 for
          a motorcycle up to 125&nbsp;cm³ and from 18 above that. A motorcycle learner doesn't
          need a supervisor alongside, but may not carry a passenger. Our{" "}
          <Link href="/guides/motorcycle-learners-licence">motorcycle learner's guide</Link>{" "}
          covers what the rider's test adds.
        </p>
      </section>
      <section>
        <h2>Minimum ages</h2>
        <p>The government's service pages give these ages, on the date of the test:</p>
        <ul>
          <li>
            <strong>Learner's licence</strong>: Code 1 from 16 (up to 125&nbsp;cm³) or 18 (above);
            Code 2 from 17; Code 3 from 18.
          </li>
          <li>
            <strong>Driving licence</strong>: A1 from 17; A, B, EB, C1, EC1 and EC from 18. The
            government page doesn't list C, but the Act sets 18 as the floor for every licence not
            given a lower age.
          </li>
        </ul>
        <p>
          So a 17-year-old can hold a Code 2 learner's licence and practise in a car, but has to
          wait until 18 for the Code B driving test.
        </p>
      </section>
      <section>
        <h2>Which learner's licence to book</h2>
        <p>
          The learner's test comes in three classes, and you book the one that matches the
          licence you're working toward:
        </p>
        <ul>
          <li>
            <strong>Code 1</strong> for motorcycles, tricycles and quadricycles (A1, A).
          </li>
          <li>
            <strong>Code 2</strong> for light vehicles up to 3&nbsp;500&nbsp;kg, including
            light combinations (B, EB).
          </li>
          <li>
            <strong>Code 3</strong> for everything heavier (C1, C, EC1, EC).
          </li>
        </ul>
        <p>
          The road signs and rules of the road are the same for everyone, but regulation 104 says
          the controls questions are about a vehicle of the class you're applying for. A Code 3
          candidate gets heavy-vehicle controls questions, so practise those specifically. There
          is no separate EB learner's licence: Code 2 covers light combinations.
        </p>
        <p>
          There's also no ladder to climb. To take a driving test you need a learner's licence
          for that class, and nothing in the regulations makes you hold Code 10 before Code 14.
          See our guides to the{" "}
          <Link href="/guides/code-10-code-14-learners-licence">heavy-vehicle learner's</Link>{" "}
          and the <Link href="/guides/code-10-code-14-driving-test">heavy driving test</Link>.
        </p>
      </section>
      <section>
        <h2>Your eyesight has to match the code</h2>
        <p>
          The eye test isn't the same for every code. Under <strong>regulation 102</strong>, A1,
          A, B and EB need <strong>6/12 in each eye</strong>, or 6/9 in the better eye if the
          other is weaker or blind. The heavy codes, C1, C, EC1 and EC, need{" "}
          <strong>6/9 in each eye</strong>, with no one-eye alternative. Glasses and contact
          lenses count. If you're planning a heavy licence and know one eye is weak, check before
          you pay for lessons. Our{" "}
          <Link href="/guides/learners-licence-eye-test">eye test guide</Link> has worked examples.
        </p>
      </section>
      <section>
        <h2>Driving for a living</h2>
        <p>
          A licence code says what you may drive. Driving certain vehicles for work also needs a{" "}
          <Link href="/guides/prdp-professional-driving-permit">
            professional driving permit (PrDP)
          </Link>
          . Under regulation 115 that includes the driver of a goods vehicle over
          3&nbsp;500&nbsp;kg GVM, a bus, and any vehicle carrying people for reward. The
          passenger category starts at 21 and the dangerous-goods category at 25, and a PrDP only
          works for vehicles your licence code already covers.
        </p>
      </section>
      <section>
        <h2>Studying for a specific code</h2>
        <p>
          Most study apps only cover cars. K53 Mentor has dedicated question banks, flashcards
          and scenarios for motorcycle (A1/A) and heavy-vehicle (Code 10/14) learners, covering
          air brakes, tail swing, lane positioning, helmet law and the rest. They're served
          automatically when you pick your code during onboarding.
        </p>
      </section>
    </LegalPage>
  );
}
