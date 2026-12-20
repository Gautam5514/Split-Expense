"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Bell, Check, ChevronDown, CloudUpload, Paperclip, ReceiptText, Split, Utensils, WifiOff } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Footer from "@/components/Footer";
import { GooglePlayIcon, PLAY_STORE_URL } from "@/components/PlayStoreLink";
import { GroupPhone, HomePhone } from "@/components/download/AppPhones";
import useLandingLight from "@/lib/useLandingLight";
import s from "@/components/download/DownloadApp.module.css";

/* /downloadapp: the page people land on to install the app. Shown to visitors
   (white + indigo look) and to signed-in users in their light or dark theme.
   The wrapper is .landing-keep-dark, so every colour in the module is the real
   on-screen colour and the page-level invert does not touch it. */

// Play Console groups installs by utm_source, so the button, the QR code and
// the phone install bar each carry their own.
const playLink = (source) =>
  `${PLAY_STORE_URL}&referrer=${encodeURIComponent(`utm_source=${source}&utm_medium=web&utm_campaign=downloadapp`)}`;

const FAQS = [
  { q: "Is SplitEase free?", a: "Yes. Adding bills, splitting them and settling up are free on Android and on the web. You don't need a card to sign up." },
  { q: "Do my friends need the app too?", a: "No. They can open your invite link and join the group in their browser. Everyone sees the same balances." },
  { q: "I already use SplitEase on the web. Will my groups be there?", a: "Yes. Sign in with the same account and your groups, bills and balances are there." },
  { q: "Does it work without internet?", a: "You can add expenses offline. They are saved on your phone and sent to the group when you open the app with a connection." },
  { q: "Is there an iPhone app?", a: "Not yet. It is on the way. Until then, SplitEase works in Safari or Chrome on your iPhone." },
];

const noSubscribe = () => () => {};
const useIsIos = () =>
  useSyncExternalStore(noSubscribe, () => /iPhone|iPad|iPod/.test(navigator.userAgent), () => false);

function PlayButton({ source = "website_button", className = "" }) {
  return (
    <a href={playLink(source)} target="_blank" rel="noopener noreferrer" className={`${s.play} ${className}`}>
      <GooglePlayIcon className={s.playIcon} />
      <span><small>Get it on</small>Google Play</span>
    </a>
  );
}

function Qr({ size }) {
  return (
    <div className={s.qr}>
      <QRCodeSVG value={playLink("website_qr")} size={size} bgColor="#ffffff" fgColor="#1e1b4b" level="L" title="QR code for SplitEase on Google Play" />
    </div>
  );
}

// Phones only: a small install bar while neither big Google Play button is on
// screen. It sits outside the page wrapper, whose filter would unfix it.
function InstallBar({ targets }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const seen = new Map();
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting));
      setOn(![...seen.values()].some(Boolean));
    });
    targets.forEach((t) => t.current && watcher.observe(t.current));
    return () => watcher.disconnect();
  }, [targets]);

  return (
    <div className={`landing-keep-dark ${s.bar} ${on ? s.barOn : ""}`} inert={!on}>
      <p><strong>SplitEase</strong><small>Free on Android</small></p>
      <a href={playLink("website_bar")} target="_blank" rel="noopener noreferrer"><GooglePlayIcon className={s.barIcon} /> Install</a>
    </div>
  );
}

export default function DownloadAppPage() {
  const landingLight = useLandingLight();
  const isIos = useIsIos();
  const browserHref = landingLight ? "/register" : "/users";
  const heroButton = useRef(null);
  const lastButton = useRef(null);
  const [targets] = useState(() => [heroButton, lastButton]);

  return (
    <>
      <div className={`landing-keep-dark ${s.page} ${landingLight ? s.visitor : ""}`}>
        <header className={s.hero}>
          <div className={s.copy}>
            <h1 className="font-serif-premium">Split the bill before you leave <em>the table</em></h1>
            <p className={s.lead}>
              SplitEase keeps every shared bill, balance and payment in your pocket, and tells everyone what they owe.
            </p>
            <div className={s.get} ref={heroButton}>
              {isIos ? (
                <div>
                  <Link href={browserHref} className={s.play}>Use it in your browser <ArrowRight /></Link>
                  <p className={s.note}>The iPhone app is coming soon. The web app is free and works now.</p>
                </div>
              ) : (
                <>
                  <Qr size={124} />
                  <div>
                    <PlayButton />
                    <p className={s.scan}>Or scan with your Android phone</p>
                    <p className={s.note}>Free to use. No card needed.</p>
                  </div>
                </>
              )}
            </div>
            {!isIos && (
              <p className={s.iphone}>
                On an iPhone? The app is coming soon. Until then,{" "}
                <Link href={browserHref} className="tap-area">use SplitEase in your browser</Link>.
              </p>
            )}
          </div>
          <div className={s.stage} aria-hidden="true">
            <GroupPhone className={s.behind} />
            <HomePhone className={s.front} />
          </div>
        </header>

        <section className={s.section} aria-labelledby="why-app">
          <h2 id="why-app" className="font-serif-premium">Made for the moment you pay</h2>
          <div className={s.cards}>
            <article className={`${s.card} ${s.wide}`}>
              <div className={s.art} aria-hidden="true">
                <div className={s.offline}><WifiOff /> You&apos;re offline</div>
                <div className={s.bill}>
                  <span><Utensils /></span>
                  <p><strong>Beach shack lunch</strong><small>Goa Trip · split 4 ways</small></p>
                  <b>₹1,840</b>
                </div>
                <div className={s.sync}><CloudUpload /> Saved. Will sync when you&apos;re back online</div>
              </div>
              <h3>Add bills with no signal</h3>
              <p>On a flight, a hike or a patchy train. The expense is saved on your phone and sent to the group later.</p>
            </article>

            <article className={s.card}>
              <div className={`${s.art} ${s.deep}`} aria-hidden="true">
                <div className={`${s.push} ${s.faint}`}><Bell /><p><strong>Settled up</strong><small>Meera paid you ₹750</small></p></div>
                <div className={s.push}><Bell /><p><strong>Goa Trip</strong><small>Rahul added Scooter rental, ₹1,200</small></p></div>
              </div>
              <h3>Know when money moves</h3>
              <p>Get an alert when someone adds a bill, invites you or pays you back.</p>
            </article>

            <article className={s.card}>
              <div className={s.art} aria-hidden="true">
                <div className={s.receipt}>
                  <ReceiptText />
                  {[["Thali x 2", "480"], ["Lime soda x 3", "210"], ["Fish fry", "390"]].map(([a, b]) => (
                    <p key={a}><span>{a}</span><span>{b}</span></p>
                  ))}
                  <p><strong>Total</strong><strong>₹1,080</strong></p>
                </div>
                <span className={s.clip}><Paperclip /> Added to lunch</span>
              </div>
              <h3>Keep the receipt with the bill</h3>
              <p>Attach a photo of the receipt to the expense, so nobody has to ask what it was for.</p>
            </article>

            <article className={`${s.card} ${s.wide}`}>
              <div className={`${s.art} ${s.wall}`} aria-hidden="true">
                <div className={s.widget}>
                  <small>You&apos;re owed</small>
                  <strong>₹5,250</strong>
                  <p><span>You owe ₹640</span><b><Split /></b></p>
                </div>
                <div className={s.clock}><strong>9:41</strong><span>Friday, 12 March</span></div>
              </div>
              <h3>Your balance on the home screen</h3>
              <p>Add the SplitEase widget and see what you owe, and what you&apos;re owed, without opening the app.</p>
            </article>
          </div>
        </section>

        <section className={s.section} aria-labelledby="how">
          <h2 id="how" className="font-serif-premium">One dinner, start to finish</h2>
          <ol className={s.steps}>
            <li>
              <div className={s.step} aria-hidden="true">
                <span className={s.amount}><small>Dinner in Goa</small><strong>₹2,400</strong></span>
                <span className={s.tag}>Paid by you</span>
              </div>
              <h3>1. Add the bill</h3>
              <p>Type the amount and what it was for.</p>
            </li>
            <li>
              <div className={s.step} aria-hidden="true">
                {[["You", "#f2b8a0"], ["Rahul", "#a0c4f2"], ["Meera", "#b9a0f2"], ["Kabir", "#a0f2cf"]].map(([name, c]) => (
                  <span key={name} className={s.share}><i style={{ background: c }}>{name[0]}</i><b>₹600</b></span>
                ))}
              </div>
              <h3>2. Choose who shares it</h3>
              <p>Split it equally, by exact amounts, by percentage or by shares.</p>
            </li>
            <li>
              <div className={s.step} aria-hidden="true">
                <span className={s.amount}><small>You get back</small><strong className={s.good}>₹1,800</strong></span>
                <span className={`${s.tag} ${s.paid}`}><Check /> Rahul paid ₹600</span>
              </div>
              <h3>3. Get paid back</h3>
              <p>Everyone sees what they owe. Balances update as people pay.</p>
            </li>
          </ol>
        </section>

        <section className={`${s.section} ${s.faq}`} aria-labelledby="faq">
          <h2 id="faq" className="font-serif-premium">Before you install</h2>
          <div>
            {FAQS.map(({ q, a }) => (
              <details key={q} name="download-faq"><summary>{q}<ChevronDown /></summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className={s.last}>
          <div ref={lastButton}>
            <h2 className="font-serif-premium">The next bill is on its way. Be ready for it.</h2>
            {isIos
              ? <Link href={browserHref} className={`${s.play} ${s.playLight}`}>Use it in your browser <ArrowRight /></Link>
              : <PlayButton className={s.playLight} />}
            <Link href="/how-it-works" className={`tap-area ${s.more}`}>See how SplitEase works <ArrowRight /></Link>
          </div>
          {!isIos && <Qr size={156} />}
        </section>
      </div>
      {!isIos && <InstallBar targets={targets} />}
      {landingLight && <Footer />}
    </>
  );
}
