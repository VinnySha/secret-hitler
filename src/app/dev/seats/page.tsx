import { notFound } from "next/navigation";
import { DevSeats } from "@/components/DevSeats";

/** Development only: every seat side by side, so one person can play a whole game. */
export default function DevSeatsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevSeats />;
}
