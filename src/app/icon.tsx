import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #2dd4bf 0%, #10b981 100%)",
          borderRadius: 8,
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2C8 6 4 8 4 13c0 4 3.5 7 8 7s8-3 8-7c0-5-4-7-8-11z"
            fill="white"
          />
        </svg>
      </div>
    ),
    { ...size },
  );
}
