import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  component: AboutPage,
});

function AboutPage() {
  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: 24, color: "white", fontFamily: "Arial, sans-serif" }}>
      <Link to="/">← Back to Game Hub</Link>
      <h1>About Game Hub</h1>
      <p>Welcome to Game Hub, a place to enjoy simple and fun browser games.</p>
      <p>Our hub brings together Fruit Match, Space Runner, Block Blast and Double Tiles in one convenient place.</p>
      <p>We aim to provide an enjoyable gaming experience with accessible controls and language options.</p>
      <p>Game Hub is designed for entertainment. Thank you for visiting!</p>
    </main>
  );
}
