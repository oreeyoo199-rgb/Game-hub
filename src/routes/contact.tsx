import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
});

function ContactPage() {
  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: 24, color: "white", fontFamily: "Arial, sans-serif" }}>
      <Link to="/">← Back to Game Hub</Link>
      <h1>Contact Us</h1>
      <p>Have a question, suggestion or feedback about Game Hub? We would like to hear from you.</p>
      <p>Email: <a style={{ color: "#9b8cff" }} href="mailto:ajankumar105@gmail.com">ajankumar105@gmail.com</a></p>
    </main>
  );
}
