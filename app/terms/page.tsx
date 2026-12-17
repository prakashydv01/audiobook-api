import styles from "../legal.module.css";

export const metadata = { title: "Terms of Use – Vozra Audio Books" };

const contact = process.env.CONTACT_EMAIL ?? "[add your contact email]";

export default function Terms() {
  return (
    <main className={styles.page}>
      <div>
        <h1>Terms of Use</h1>
        <p className={styles.muted}>Vozra – Audio Books · Last updated: December 17, 2026</p>

        <p>By creating an account or using the Vozra app, you agree to these terms. If you do not agree, please do not use the app.</p>

        <h2>Your account</h2>
        <p>You must give correct information and keep your password private. You are responsible for what happens under your account. Tell us if you think someone else is using it.</p>

        <h2>Using the audiobooks</h2>
        <p>The audiobooks, covers and other content in the app belong to Vozra or its licensors and are protected by copyright. You may listen for your own personal, non-commercial use. You may not copy, record, download outside the app&rsquo;s offline feature, share, resell or publish the content, or try to get around the app&rsquo;s protections.</p>

        <h2>Acceptable use</h2>
        <ul>
          <li>Do not attack, overload or try to break into the service or other accounts.</li>
          <li>Do not create accounts by automated means.</li>
          <li>Do not use the app for anything unlawful.</li>
        </ul>

        <h2>Copyright complaints</h2>
        <p>If you believe content in the app infringes your rights, write to <a href={`mailto:${contact}`}>{contact}</a> with the name of the work, where it appears in the app, and proof that you are the rights holder. We will review it and remove content when appropriate.</p>

        <h2>Availability</h2>
        <p>We try to keep the app running but cannot promise it will always be available or error-free. We may add, change or remove books and features at any time.</p>

        <h2>Ending your use</h2>
        <p>You can delete your account at any time (see the <a href="/privacy">Privacy Policy</a>). We may suspend or close accounts that break these terms.</p>

        <h2>Limits of responsibility</h2>
        <p>The app is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not responsible for indirect losses arising from your use of the app.</p>

        <h2>Changes and contact</h2>
        <p>We may update these terms and will change the date above when we do. Continuing to use the app means you accept the new terms. Questions: <a href={`mailto:${contact}`}>{contact}</a></p>
      </div>
    </main>
  );
}