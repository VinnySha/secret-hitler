import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <section className="panel stack center">
        <h1 className="title-small">Nothing at this address</h1>
        <p className="muted">
          A room link looks like /g/ABCDE. Check the link, or start again and enter the room code.
        </p>
        <Link className="btn" href="/">
          Back to the start
        </Link>
      </section>
    </main>
  );
}
