import { Suspense } from "react";
import { Room } from "@/components/Room";

interface Props {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ devToken?: string }>;
}

async function RoomLoader({ params, searchParams }: Props) {
  const { code } = await params;
  const { devToken } = await searchParams;
  // devToken is honored by the server only outside production (see the dev seats page).
  return <Room code={code.toUpperCase()} devToken={devToken} />;
}

export default function RoomPage(props: Props) {
  return (
    <Suspense fallback={<main className="page" />}>
      <RoomLoader {...props} />
    </Suspense>
  );
}
