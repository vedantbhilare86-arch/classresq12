export function BrandMark({
  inverted = false,
  size = 32,
}: {
  inverted?: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="32"
        height="32"
        rx="8"
        fill={inverted ? '#1F563F' : '#176B45'}
      />
      <rect
        x="7"
        y="8"
        width="18"
        height="16"
        rx="2.5"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <path
        d="M7 13H25"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <path
        d="M13 13V24"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />
      <path
        d="M16.5 18.75L18.5 20.75L22.25 16.5"
        stroke="#DCEFE3"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
