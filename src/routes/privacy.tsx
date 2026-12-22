import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: 24, color: "white", fontFamily: "Arial, sans-serif", lineHeight: 1.7 }}>
      <Link to="/">← Back to Game Hub</Link>
      <h1>Privacy Policy</h1>
      <p>Last updated: December 22, 2026</p>

      <h2>1. Information stored on your device</h2>
      <p>Game Hub uses your browser's local storage to save game progress and preferences. This may include your player name, scores, coins, achievements, selected language and game settings.</p>

      <h2>2. How local storage is used</h2>
      <p>This information helps the games remember your progress and settings when you return. You can clear your browser's site data to remove locally stored information. Clearing it may reset your game progress.</p>

      <h2>3. Authentication and services</h2>
      <p>The website includes authentication-related software. Whether sign-in or other connected services are active may depend on the website's deployment configuration. If enabled, those services may process information needed to provide the feature.</p>

      <h2>4. Cookies and third parties</h2>
      <p>Hosting, authentication, fonts or other website services may use technical requests or cookies where required for their operation. Their own privacy policies may also apply.</p>

      <h2>5. Children's privacy</h2>
      <p>Game Hub is intended as a general-audience entertainment website. We do not intentionally ask visitors to provide personal information through the games.</p>

      <h2>6. Policy updates</h2>
      <p>This policy may be updated when the website or its services change. Updates will be published on this page.</p>

      <h2>7. Contact</h2>
      <p>For privacy questions, contact us at <a style={{ color: "#9b8cff" }} href="mailto:ajankumar105@gmail.com">ajankumar105@gmail.com</a>.</p>
    </main>
  );
}
