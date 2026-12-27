import { ImageResponse } from "next/og";

// Home-screen icon for phones: the same two gold Cs as icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#11131b",
        }}
      >
        <svg width="180" height="180" viewBox="0 0 64 64">
          <g fill="none" stroke="#d8b25c" strokeWidth="5" strokeLinecap="round">
            <path d="M29.36 25.64 A9 9 0 1 0 29.36 38.36" />
            <path d="M50.36 25.64 A9 9 0 1 0 50.36 38.36" />
          </g>
        </svg>
      </div>
    ),
    size,
  );
}
