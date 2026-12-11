/** Outline icons, drawn on a 24px grid with one stroke weight. Filled when active. */
const PATHS: Record<string, string> = {
  Home: "M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z",
  Explore: "m20 20-4.6-4.6M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z",
  Alerts: "M18 15.5V11a6 6 0 0 0-12 0v4.5L4.5 18h15zM10 20.5h4",
  Wallet: "M4 7.5h15a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3.5M16 14h.01",
  Profile: "M19 20a7 7 0 0 0-14 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  Create: "M12 5v14M5 12h14",
  Share: "M12 15V4m-4.5 4L12 3.5 16.5 8M5 12.5V20h14v-7.5",
  Comment: "M20 11.5c0 4.1-3.6 7.5-8 7.5-1.2 0-2.3-.2-3.3-.6L4 20l1.2-3.7A7.1 7.1 0 0 1 4 11.5C4 7.4 7.6 4 12 4s8 3.4 8 7.5Z",
  Vouch: "M15 20a6 6 0 0 0-12 0M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM15.5 11.5l2 2 4-4.5",
  Back: "M19 12H5m6-6-6 6 6 6",
  Close: "M6 6l12 12M18 6 6 18",
  Check: "m5 12.5 4.5 4.5L19 7.5",
  Document: "M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20zM14 3.5V8h4M9.5 12.5h5M9.5 16h5",
  Lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13z",
  Send: "M4 12 20 4l-4 16-4.5-6.5zM11.5 13.5 20 4",
  Flag: "M5 21V4.5M5 5h11l-2 4 2 4H5",
  Shield: "M12 3.5 19 6v5.5c0 4.3-2.9 7.9-7 9-4.1-1.1-7-4.7-7-9V6zM9 12l2.2 2.2L15.5 10",
};

export default function NavIcon({
  name,
  active = false,
  className = "h-[24px] w-[24px]",
}: {
  name: string;
  active?: boolean;
  className?: string;
}) {
  const key = name === "Notifications" ? "Alerts" : name;
  const fillable = ["Home", "Alerts", "Profile"].includes(key);
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={active && fillable ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={active ? 2.1 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[key] ?? PATHS.Home} />
    </svg>
  );
}
