import { PAGE_UPDATED } from "@/lib/page-dates";
import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { APP_NAME, BUSINESS } from "@/lib/constants";
import { ANALYTICS_RETENTION_MONTHS } from "@/lib/account/deletion-retention";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What K53 Mentor AI collects, why, and the choices you have.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated={PAGE_UPDATED["/privacy"]}
      intro={`This policy explains what ${APP_NAME} collects, why we collect it, and the choices you have. We collect as little as we can get away with — your study data exists to teach you, not to sell you. It covers the ${APP_NAME} website and the K53 Mentor Android app, which is the same service.`}
    >
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account details</strong> — your name and email address, used to create and
            secure your account.
          </li>
          <li>
            <strong>Study profile</strong> — your licence goal, vehicle code, test date(s) and the
            answers you give during onboarding, used to personalise your plan.
          </li>
          <li>
            <strong>Study activity</strong> — question attempts, flashcard reviews, mock-exam
            results, scenario answers and streaks, used to compute your readiness and schedule
            revision.
          </li>
          <li>
            <strong>Plan emails without an account</strong> — if you finish the starting check and
            ask us to email your plan, we keep that address, the result you asked us to send and
            the time you ticked the consent box. Every one of those emails carries a one-click
            unsubscribe, and asking us to stop removes the address from all our email.
          </li>
          <li>
            <strong>Tutor conversations</strong> — messages you send to the AI tutor, used to
            generate replies. Your conversation history is kept on your device, not on our
            servers: we don&apos;t store the text of your messages or of the replies.
          </li>
          <li>
            <strong>Reports of AI replies</strong> — if you report a reply from the tutor, the sign
            scanner or the coach, we keep that reply, the question you asked, the reason you chose
            and your note, with your account, so we can check it and fix the answer. A report is
            deleted with your account.
          </li>
          <li>
            <strong>Your driving school, if you link to it</strong> — if a driving school gives you
            a link code and you enter it and agree, that school can see your readiness score (and
            the day it was last updated) and how strong you are in each question category. It
            can&apos;t see your answers, your tutor conversations or when you study. You or the
            school can end the link at any time, and deleting your account ends it.
          </li>
        </ul>
      </section>

      <section>
        <h2>Where your data lives</h2>
        <p>
          Your study data is stored locally in your browser and, on a full account, synced to our
          database (hosted on Supabase) so you can continue on other devices. Tutor conversations
          are the exception: they stay on the device you had them on. In the local demo mode,
          everything stays in your browser — clearing your browser data erases it.
        </p>
      </section>

      <section>
        <h2>Payments</h2>
        <p>
          Payments are processed by Paystack. Your card number never touches our servers — we receive
          only confirmation of payment and the subscription status needed to unlock your plan.
          Nothing can be bought in the Android app: it takes no payments and never opens Paystack.
        </p>
      </section>

      <section>
        <h2>AI processing</h2>
        <p>
          When you use the AI tutor, the content of your question (and a short summary of your
          study context, such as your weak categories) is sent to our AI provider to generate the
          reply. We do not send your name, email or payment details with tutor requests.
        </p>
        <p>
          If you attach a photo — to the sign scanner or to a tutor message — the image itself is
          sent to whichever AI provider can analyse images. Photos are not sent to DeepSeek (which
          handles text only), and they are not stored by us after the reply is generated.
        </p>
      </section>

      <section>
        <h2>Cookies & local storage</h2>
        <p>
          We use local storage for the things that make the app work: your session, your study
          progress cache, and preferences like dark mode and data-saver.
        </p>
        <p>
          We also use PostHog for product analytics, which stores an identifier in your browser&apos;s
          local storage so we can tell whether the same person finished onboarding, and count how
          many people get stuck where. It records the pages you open and a short list of named
          actions (signing up, finishing a diagnostic, starting a checkout). We have turned off its
          automatic capture of every click and keystroke, so it only receives events we have named
          deliberately, and it never records your screen. Once you sign in, those events are
          linked to your account ID, so your visits on two devices count as one person. PostHog
          also receives reports of errors the app runs into (the error message and the page it
          happened on) and the campaign tags (such as utm_source) on the link that first brought
          you to us, and it works out your approximate location (country and region) from your IP
          address. PostHog keeps these events for {ANALYTICS_RETENTION_MONTHS} months and clears
          older ones once a month.
        </p>
        <p>
          We also use Vercel Web Analytics and Speed Insights, on every page and in the Android
          app. They count page views and record the country (from your IP address), the kind of
          device and browser, and how quickly pages load.
        </p>
        <p>
          We do not sell your data, and we do not give advertisers your name, email
          address, study results or tutor conversations.
        </p>
      </section>

      <section>
        <h2>Advertising</h2>
        <p>
          The Free plan is paid for by adverts from Google AdSense, shown inside the app and on our
          public pages, such as the home page, guides and road-sign pages. Signed in on a paid plan,
          you see no adverts and no advertising code is loaded at all. The Android app shows no
          adverts on any plan.
        </p>
        <p>
          We ask Google for <strong>non-personalised</strong> adverts only. That means the adverts
          you see are chosen from the page you are on and your general location, not from a
          profile of your interests or your browsing elsewhere. To show an advert, your browser
          contacts Google directly, so Google receives your IP address, details of your device and
          browser, and the address of the page the advert is on. Google, as a third-party vendor,
          may place and read cookies in your browser, and may use web beacons or your IP address
          to collect information as a result of serving the advert: to limit how often you see the
          same advert, to measure advert performance, and to detect fraud. We do not send Google
          your name, email address, answers, readiness score or tutor conversations.
        </p>
        <p>
          If you visit from the European Economic Area, the United Kingdom or Switzerland, Google&apos;s
          consent message asks for your choice before advertising cookies are used, and you can
          consent, refuse, or choose what to allow.
        </p>
        <p>
          You can read how Google uses this information at{" "}
          <a
            href="https://policies.google.com/technologies/partner-sites"
            className="underline"
            rel="noopener noreferrer"
          >
            policies.google.com/technologies/partner-sites
          </a>
          . If you would rather see no adverts and have no advertising code loaded, any paid plan
          removes them.
        </p>
      </section>

      <section>
        <h2>Who processes your data</h2>
        <p>
          We are a small operation and rely on established providers rather than running our own
          infrastructure. Each of these receives only what it needs to do its job:
        </p>
        <ul>
          <li>
            <strong>Supabase</strong> — database and sign-in. Holds your account details and study
            data.
          </li>
          <li>
            <strong>Vercel</strong> — hosting, Web Analytics and Speed Insights. Processes the
            requests your browser makes, including your IP address, and counts page views and page
            speed as described above.
          </li>
          <li>
            <strong>Cloudflare (Turnstile)</strong> — a bot check when you sign up, reset your
            password or ask for a new confirmation email. Receives your IP address and signals from
            your browser that tell a person from a bot.
          </li>
          <li>
            <strong>Paystack</strong> — payments and subscription status. Handles your card details
            directly; we never receive them.
          </li>
          <li>
            <strong>DeepSeek</strong>, <strong>Anthropic</strong> and <strong>OpenAI</strong> — the
            AI tutor and the sign scanner. Receive your question and a short summary of your study
            context, without your name, email or payment details. DeepSeek answers most tutor
            messages and is based in China; the others handle anything involving a photo, and stand
            in when DeepSeek is unavailable.
          </li>
          <li>
            <strong>Resend</strong> — transactional and reminder email. Receives your email address
            and the message we are sending you.
          </li>
          <li>
            <strong>PostHog</strong> — product analytics, as described above.
          </li>
          <li>
            <strong>Google (AdSense)</strong> — adverts on the Free plan and our public pages, as described above.
            Receives your IP address, device and browser details and the page address directly
            from your browser. Not used on paid plans.
          </li>
          <li>
            <strong>Upstash</strong> — usage limits. Holds counters keyed to your account ID or your
            IP address, so the AI features can enforce a daily allowance and nobody can flood the
            sign-in, email or AI features.
          </li>
        </ul>
      </section>

      <section>
        <h2>Sending data outside South Africa</h2>
        <p>
          Every provider listed above operates outside South Africa, so using this service means
          your personal information is processed abroad — principally in the European Union and the
          United States, and, for most AI tutor messages, in <strong>China</strong>, where DeepSeek
          is based. Section 72 of POPIA allows this where the transfer is necessary to perform the
          contract between us, which is the basis we rely on: we cannot host your account, process
          your payment, or generate a tutor reply without sending the relevant data to the provider
          that does it.
        </p>
        <p>
          We want to be specific about the China transfer rather than bury it in a list. What is
          sent is the question you type and a short summary of your study context — which topics
          you are weak on, and the item you asked about. Your name, email address, payment details
          and account identifier are not included. China has no data-protection law that South
          Africa recognises as comparable to POPIA, so we rely on DeepSeek&rsquo;s published
          processing terms rather than on its home jurisdiction. If you would rather no tutor
          message left for China, do not use the AI tutor; every other part of the app — questions,
          flashcards, mocks, scenarios and progress — works without it. The AI tutor is part of
          the paid plans only, so nothing you do on the Free plan is sent to an AI provider.
        </p>
        <p>
          We choose providers that publish a data-processing agreement and commit to protection
          comparable to POPIA. We do not transfer your personal information to anyone else, and we
          do not sell it.
        </p>
      </section>

      <section>
        <h2>Your rights (POPIA)</h2>
        <p>
          Under the Protection of Personal Information Act you may ask what personal information we
          hold about you, ask us to correct it, or ask us to delete it. You can delete your study
          progress yourself at any time from Account → Reset all progress, and Account → Delete
          account deletes your account and the personal information in it straight away.
        </p>
        <p>
          <a href="/delete-account" className="underline">
            How to delete your account
          </a>{" "}
          explains the steps, including what to do if you can&apos;t sign in or no longer have the
          app, and lists exactly what is deleted and the few records we keep.
        </p>
        <p>
          You do not need an account, or access to one, to make a request — email us from the{" "}
          <a href="/contact" className="underline">
            contact page
          </a>{" "}
          and we will handle it. We do not charge for this.
          {BUSINESS.informationOfficer
            ? ` Our Information Officer is ${BUSINESS.informationOfficer}.`
            : ""}
        </p>
        <p>
          If you are not satisfied with how we have handled a request, you may complain to the
          Information Regulator of South Africa, which oversees POPIA.
        </p>
      </section>

      <section>
        <h2>Retention</h2>
        <p>
          We keep your data for as long as your account is active. If your account is inactive for
          an extended period we may delete it after notice to your email address. An address left by someone who asked for
          a plan email but never created an account is kept only until you unsubscribe or ask us
          to delete it.
        </p>
      </section>

      <section>
        <h2>Children</h2>
        <p>
          The service is intended for people preparing for a South African learner&apos;s or
          driving licence (16 years and older). We do not knowingly collect information from
          children under 16.
        </p>
      </section>

      <section>
        <h2>Changes & contact</h2>
        <p>
          If this policy changes materially we&apos;ll note it here with a new date. Questions or
          requests about your personal information can be sent to us from the{" "}
          <a href="/contact" className="underline">
            contact page
          </a>
          , or from your account page if you have one.
        </p>
      </section>
    </LegalPage>
  );
}
