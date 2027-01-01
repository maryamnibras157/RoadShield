export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 3L27 7.5V15.5C27 22.1 22.3 27.6 16 29.5C9.7 27.6 5 22.1 5 15.5V7.5L16 3Z"
        fill="#0F1F33"
      />
      <path
        d="M12.5 23L15.2 9H16.8L19.5 23H12.5Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <path
        d="M16 11V13.5M16 16V18.5M16 20.5V22"
        stroke="#1D4E89"
        strokeWidth="1.4"
        strokeLinecap="square"
      />
      <circle cx="22.5" cy="9.5" r="2.2" fill="#C25E00" />
    </svg>
  );
}
