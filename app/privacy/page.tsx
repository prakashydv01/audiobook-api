import styles from "../legal.module.css";

export const metadata = { title: "Privacy Policy – Vozra Audio Books" };

const contact = process.env.CONTACT_EMAIL ?? "[add your contact email]";

export default function Privacy() {
  return (
    <main className={styles.page}>
      <div>
        <h1>Privacy Policy</h1>
        <p className={styles.muted}>Vozra – Audio Books · Last updated: December 17, 2026</p>

        <p>
          This policy explains what information the Vozra app (&ldquo;the app&rdquo;) collects, why, and how you can
          delete it. We keep it short and we collect only what the app needs to work.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li><b>Account details:</b> your name, your email address and your password. The password is stored only as a one-way hash, so nobody can read it.</li>
          <li><b>Your listening activity:</b> which books you play, your position in each chapter, your favorites, your bookmarks and your listening history.</li>
          <li><b>Notification token:</b> if you allow notifications, a token that identifies your phone so we can tell you about new audiobooks and chapters.</li>
          <li><b>Basic technical data:</b> your network address and the time of requests, which our hosting provider logs for security and to prevent abuse (for example repeated login attempts).</li>
        </ul>
        <p>We do not collect your location, contacts, photos or microphone. The app has no advertising and no analytics trackers.</p>

        <h2>Why we use it</h2>
        <ul>
          <li>To create your account, check that the email address is yours with a one-time code, and keep you logged in.</li>
          <li>To remember where you stopped, and to show your favorites, bookmarks and history on every phone you log in on.</li>
          <li>To send notifications about new releases, only if you allow them. You can turn them off in the app (Profile) or in your phone settings.</li>
          <li>To protect the service from abuse.</li>
        </ul>
        <p>We do not sell your information and we do not share it for advertising.</p>

        <h2>Who stores it</h2>
        <p>We use these services to run the app. They process data on our behalf:</p>
        <ul>
          <li>MongoDB Atlas, which stores account and listening data.</li>
          <li>Tigris, which stores the audio files and covers. It does not receive your personal data.</li>
          <li>Vercel, which hosts our servers.</li>
          <li>Expo and Google (Firebase Cloud Messaging), which deliver notifications to your phone.</li>
          <li>Resend, which sends the emails with your sign-up verification code and, if you use that feature, your password reset code.</li>
        </ul>

        <h2>How long we keep it</h2>
        <p>We keep your information until you delete your account. After you delete it, your account, listening history, bookmarks, favorites and notification token are removed from our database. Routine server logs are kept for a short period and then removed.</p>

        <h2>Deleting your account and data</h2>
        <ul>
          <li>In the app: Profile, then Delete account.</li>
          <li>On the web, without the app: <a href="/delete-account">open the delete account page</a>.</li>
        </ul>

        <h2>Security</h2>
        <p>Connections to our servers are encrypted (HTTPS). Passwords are hashed. Audio files are private and are only reachable through links that expire after a short time. No system is perfectly secure, but we work to protect your information.</p>

        <h2>Children</h2>
        <p>The app is not meant for children under 13, and we do not knowingly collect their information. If you believe a child has created an account, contact us and we will delete it.</p>

        <h2>Changes</h2>
        <p>If we change this policy we will update the date above, and for important changes we will tell you in the app.</p>

        <h2>Contact</h2>
        <p>Questions or requests about your data: <a href={`mailto:${contact}`}>{contact}</a></p>
      </div>
    </main>
  );
}