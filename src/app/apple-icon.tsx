import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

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
          background: "#141619",
          borderRadius: 40,
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="22" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="5.2" />
          <path
            d="M32 10 A22 22 0 1 1 12.72 42.6"
            stroke="#ff6252"
            strokeWidth="6.4"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="6.4" fill="#fbfaf7" />
        </svg>
      </div>
    ),
    {
      ...size,
    },
  );
}
