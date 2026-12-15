import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";
import { APP_NAME, BUSINESS, SUPPORT_EMAIL } from "@/lib/constants";
import { PAGE_UPDATED } from "@/lib/page-dates";
import { MONEY_BACK_DAYS } from "@/lib/billing/refund-policy";
import { DELETED_ON_DELETION, KEPT_AFTER_DELETION } from "@/lib/account/deletion-retention";
import { cn, glassSubtle } from "@/lib/utils";

export const metadata: Metadata = {
  // Absolute: the root template would append the app name a second time.
  title: { absolute: `Delete your ${APP_NAME} account` },
  description: `How to delete your ${APP_NAME} account and data, in the K53 Mentor app or on the website, even if you no longer have the app. What is deleted, what is kept, and for how long.`,
};

const DELETION_EMAIL_SUBJECT = "Delete my K53 Mentor account";

/**
 * The "Delete account URL" in Google Play's Data safety form
 * (docs/mobile/handoff.md, "Account deletion"). Play requires it to name the
 * app, list the steps, say what is deleted and what is kept, and work for
 * someone who no longer has the app — so it is public and static, and asks for
 * nothing but an email from anyone who can't sign in.
 *
 * The store app shows this page too. Nothing here may quote a price or link to
 * buying a plan (tests/delete-account-page.test.ts; CLAUDE.md, rule 7), and
 * nothing here is `web-only`: deletion must stay visible in the app.
 *
 * It links to /login and /reset-password, never to /account directly: that is
 * auth-gated, and a signed-out visitor would bounce off it (public-links test).
 */
export default function DeleteAccountPage() {
  return (
    <LegalPage
      title={`Delete your ${APP_NAME} account`}
      updated={PAGE_UPDATED["/delete-account"]}
      intro={`This page explains how to delete your ${APP_NAME} account and the personal information that goes with it. It applies to the K53 Mentor app for Android and to the website, k53mentorai.co.za. You don't need the app installed to use it.`}
    >
      <section aria-labelledby="in-the-app">
        <h2 id="in-the-app">Option 1: delete it yourself, in the app or on the website</h2>
        <div className={cn(glassSubtle, "glass-edge mt-3 rounded-2xl p-5")}>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-semibold marker:text-foreground">
            <li>
              Open the K53 Mentor app, or go to <strong>k53mentorai.co.za</strong> in any browser, and{" "}
              <Link href="/login?next=%2Faccount">sign in</Link>.
            </li>
            <li>
              Go to <strong>Account</strong> and scroll to <strong>Account actions</strong>.
            </li>
            <li>
              Tap <strong>Delete account</strong> and type <strong>DELETE</strong> to confirm.
            </li>
            <li>
              Prove it&apos;s you. If you sign in with a password, enter it. If you sign in with
              Google, tap <strong>Email me a code</strong> and enter the 6-digit code we send to
              your email address. The code expires after 10 minutes.
            </li>
            <li>
              Tap <strong>Delete forever</strong>. Your account is deleted straight away and you are
              signed out.
            </li>
          </ol>
        </div>
        <p>
          Google sign-in isn&apos;t available inside the Android app yet. If your account uses Google
          sign-in, follow these steps on the website in a browser instead.
        </p>
        <p>Deletion is permanent. We can&apos;t restore a deleted account or its study history.</p>
      </section>

      <section aria-labelledby="cant-sign-in">
        <h2 id="cant-sign-in">Option 2: if you can&apos;t sign in</h2>
        <ul>
          <li>
            <strong>Forgot your password?</strong> If you can still open the email inbox your
            account uses, <Link href="/reset-password">reset your password</Link>, sign in, and
            follow Option 1.
          </li>
          <li>
            <strong>Lost access to that inbox, or no longer have the app?</strong> Email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(DELETION_EMAIL_SUBJECT)}`}
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            with the subject &ldquo;{DELETION_EMAIL_SUBJECT}&rdquo;.
          </li>
        </ul>
        <p>In your email, include:</p>
        <ul>
          <li>the email address your account uses, and send from that address if you still can;</li>
          <li>your name as it appears on the account;</li>
          <li>
            if you can&apos;t send from that address, anything that helps us confirm the account is
            yours, such as the date you signed up or the date and reference of a payment.
          </li>
        </ul>
        <p>
          A person reads every message. We aim to reply within one business day, and we&apos;ll email
          you once the account is deleted. We only delete an account once we&apos;re satisfied the
          request comes from its owner, so that nobody can erase someone else&apos;s account. You
          don&apos;t need to pay anything or give a reason.
        </p>
        {BUSINESS.deletionRequestDays ? (
          <p id="request-deadline">
            We complete an emailed deletion request within {BUSINESS.deletionRequestDays} days of
            confirming that it comes from the account&apos;s owner.
          </p>
        ) : null}
        {BUSINESS.informationOfficer ? (
          <p id="information-officer">
            Our Information Officer, {BUSINESS.informationOfficer}, is responsible for deletion
            requests under POPIA.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="paid-plans">
        <h2 id="paid-plans">If you have a paid plan</h2>
        <ul>
          <li>
            Deleting your account <strong>cancels every subscription you pay for</strong> first,
            so your card is never charged again. If we can&apos;t reach our payment processor at that
            moment, we keep your account and ask you to try again rather than delete it with billing
            still running.
          </li>
          <li>
            If you delete within <strong>{MONEY_BACK_DAYS} days</strong> of your most recent plan
            payment, and haven&apos;t used the money-back guarantee on that subscription before, that
            payment is <strong>refunded in full automatically</strong> to the card you paid with.
            If our payment processor can&apos;t pay it straight away, your account is still deleted
            and the refund stays owed: we keep retrying it, and email you a receipt once it&apos;s
            paid.
          </li>
          <li>
            Outside that window, deleting doesn&apos;t refund the rest of the period you&apos;ve paid
            for, and unused AI tutor credits are lost. If you&apos;d rather use the time you&apos;ve
            paid for, cancel first in <strong>Account → Billing</strong>; you keep access until the
            end of the period, and you can delete your account after that.
          </li>
        </ul>
        <p>
          The full rules are in our <Link href="/refunds">refund &amp; cancellation policy</Link>.
        </p>
      </section>

      <section aria-labelledby="school-owners">
        <h2 id="school-owners">If you own a driving school on K53 Mentor for Schools</h2>
        <p>
          A school can&apos;t be left without an owner, so we can&apos;t delete the owner&apos;s
          account while the school is active. First open the school&apos;s{" "}
          <strong>Settings</strong> and either make someone else the owner or close the school. Then
          delete your account as above. Instructors and office staff can delete their accounts at
          any time; the school keeps its own records of the lessons they taught.
        </p>
      </section>

      <section aria-labelledby="no-account">
        <h2 id="no-account">If you used K53 Mentor without an account</h2>
        <p>
          Without an account, your progress is stored only on your device, not on our servers. To
          erase it, clear the app&apos;s storage (on Android: <strong>Settings → Apps → K53 Mentor →
          Storage → Clear storage</strong>) or uninstall the app. In a browser, clear the site data
          for k53mentorai.co.za. If you asked us to email you your study plan, use the unsubscribe
          link in that email, or email us, and we&apos;ll delete the address.
        </p>
      </section>

      <section aria-labelledby="what-is-deleted">
        <h2 id="what-is-deleted">What is deleted</h2>
        <p>When your account is deleted, the following is erased at once:</p>
        <RetentionList items={DELETED_ON_DELETION} />
      </section>

      <section aria-labelledby="what-is-kept">
        <h2 id="what-is-kept">What is kept, and why</h2>
        <p>
          A few records outlive the account, either because they belong to someone else or because
          we need them to handle payments correctly:
        </p>
        <RetentionList items={KEPT_AFTER_DELETION} />
        <p>
          You can ask us what we still hold about you, or ask us to delete it, at any time. See the{" "}
          <Link href="/privacy">privacy policy</Link> and <Link href="/contact">contact page</Link>.
        </p>
      </section>
    </LegalPage>
  );
}

function RetentionList({ items }: { items: { data: string; outcome: string }[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.data}>
          <strong className="text-foreground">{item.data}.</strong> {item.outcome}
        </li>
      ))}
    </ul>
  );
}
