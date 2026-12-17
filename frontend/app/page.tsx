"use client";

import Link from "next/link";
import { LanguageProvider, LanguageSwitch, useLanguage } from "./language";
import Wheat from "./wheat";
import styles from "./landing.module.css";

export default function Home() {
  return (
    <LanguageProvider role="farmer">
      <Landing />
    </LanguageProvider>
  );
}

function Landing() {
  const { hi, tr } = useLanguage();
  const how = hi ? "कैसे काम करता है" : "How it works";
  const centres = hi ? "खरीद केंद्रों के लिए" : "For centres";
  const faq = hi ? "सवाल-जवाब" : "FAQs";
  const steps = hi
    ? [
        [
          "मंडी और फसलें चुनें",
          "अपनी मंडी चुनें और बेचने वाली सभी फसलों के नाम दर्ज करें।",
        ],
        [
          "समय चुनें",
          "खाली स्लॉट देखें। तारीख और समय की पुष्टि करते ही आपको टोकन मिलेगा।",
        ],
        [
          "अपनी बारी देखें",
          "मेरे टोकन में कतार में अपना स्थान देखें। बुलावा आने पर काउंटर पर जाएँ।",
        ],
        [
          "भुगतान जाँचें",
          "बिक्री के हिसाब में मंडी, फसल और भुगतान की स्थिति देखें।",
        ],
      ]
    : [
        [
          "Pick a market and your crops",
          "Choose a procurement centre and list every crop you’re bringing.",
        ],
        [
          "Reserve a time",
          "See how many places are left in each slot. Confirm a date and time to get your digital token.",
        ],
        [
          "Follow the queue",
          "Open My Tokens to see your position and the last token called. Head to the counter when it’s your turn.",
        ],
        [
          "Check your payment",
          "Find accepted sales by market and crop in Selling History, along with each payment’s status.",
        ],
      ];
  const questions = hi
    ? [
        [
          "क्या मैं एक से ज़्यादा फसलें ला सकता हूँ?",
          "हाँ। बुकिंग करते समय फसलों के नाम के बीच कॉमा लगाएँ, जैसे गेहूँ, चना।",
        ],
        [
          "समय पर नहीं पहुँच पाऊँ तो क्या करूँ?",
          "बुलावा आने से पहले मेरे टोकन से बुकिंग रद्द करें। फिर कोई दूसरा खाली स्लॉट चुनें।",
        ],
        [
          "मुझे कैसे पता चलेगा कि मेरी बारी है?",
          "मेरे टोकन खुला रखें। कतार हर 5 सेकंड में अपडेट होती है। बुलावा आने पर ऐप में सूचना भी मिलेगी।",
        ],
        [
          "भुगतान की स्थिति कौन बदलता है?",
          "खरीद केंद्र का प्रशासक भुगतान की स्थिति दर्ज करता है। बदलाव की सूचना ऐप में मिलेगी।",
        ],
      ]
    : [
        [
          "Can I bring more than one crop?",
          "Yes. Separate crop names with commas when you book, for example, wheat, mustard, gram.",
        ],
        [
          "What if I can’t make my slot?",
          "Cancel your waiting token in My Tokens before you’re called. You can then book another available slot.",
        ],
        [
          "How will I know it’s my turn?",
          "Keep My Tokens open. Your queue position updates every five seconds, and you’ll get an in-app notification when you’re called.",
        ],
        [
          "Who updates my payment status?",
          "The centre administrator records payment after accepting your crops. You’ll get an in-app notification when the status changes.",
        ],
      ];
  return (
    <main className={styles.page} id="top">
      <nav className={styles.nav}>
        <a href="#top" className="brand">
          <span aria-hidden />
          AgriQueue
        </a>
        <div>
          <a href="#how">{how}</a>
          <a href="#centres">{centres}</a>
          <a href="#faq">{faq}</a>
        </div>
        <LanguageSwitch />
        <Link className={styles.admin} href="/admin">
          {tr("Admin sign in")} <span aria-hidden>↗</span>
        </Link>
      </nav>
      <div className={styles.story}>
        <Wheat />
        <div className={styles.copy}>
          <section>
            <div className={styles.kicker}>
              {hi ? "कृषि उपज की खरीद" : "Agricultural procurement"}
            </div>
            <h1>
              {tr("Plan your visit.")}
              <br />
              <em>{tr("Skip the wait.")}</em>
            </h1>
            <p>
              {hi
                ? "मंडी में समय बुक करें, कतार में अपनी बारी देखें और फसल के भुगतान की जानकारी पाएँ।"
                : "Book a slot at your mandi, track your turn in the queue and check your payment status."}
            </p>
            <div className={styles.actions}>
              <Link href="/farmer">
                {tr("Farmer sign in")} <span>→</span>
              </Link>
              <a href="#how">
                {how} <span>↓</span>
              </a>
            </div>
            <a href="#how" className={styles.scroll}>
              <span>↓</span>
              {hi ? "आगे देखें" : "Scroll to explore"}
            </a>
          </section>
          <section id="how">
            <div className={styles.kicker}>{how}</div>
            <h2>
              {hi ? "बुकिंग से" : "From booking"}
              <br />
              <em>{hi ? "भुगतान तक।" : "to payment."}</em>
            </h2>
            {steps.map(([title, body], i) => (
              <details key={i} name="steps" open={i === 0}>
                <summary>
                  <span>0{i + 1}</span>
                  {title}
                </summary>
                <p>{body}</p>
              </details>
            ))}
          </section>
          <section id="centres">
            <div className={styles.kicker}>{centres}</div>
            <h2>
              {hi ? "हर मंडी की" : "Every market,"}
              <br />
              <em>{hi ? "अपनी कतार।" : "its own queue."}</em>
            </h2>
            <p>
              {hi
                ? "स्लॉट की क्षमता तय करें, किसानों को टोकन के क्रम में बुलाएँ और हर खरीद और भुगतान का हिसाब रखें।"
                : "Set slot capacity, call farmers in token order and record procurement and payment decisions for each visit."}
            </p>
            <div className={styles.actions}>
              <Link href="/admin">
                {tr("Admin sign in")} <span>→</span>
              </Link>
            </div>
          </section>
          <section id="faq">
            <div className={styles.kicker}>{faq}</div>
            <h2>
              {hi ? "मंडी जाने से" : "Before you"}{" "}
              <em>{hi ? "पहले।" : "go."}</em>
            </h2>
            {questions.map(([title, body], i) => (
              <details key={i} name="questions">
                <summary>{title}</summary>
                <p>{body}</p>
              </details>
            ))}
            <div className={styles.actions}>
              <Link href="/farmer">
                {tr("Farmer sign in")} <span>→</span>
              </Link>
              <a href="#top">
                {hi ? "ऊपर जाएँ" : "Back to top"} <span>↑</span>
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
