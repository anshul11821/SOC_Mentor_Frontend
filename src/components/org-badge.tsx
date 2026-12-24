import { orgColour, orgInitials } from "@/lib/desk-look";

/**
 * A client organisation's round badge: its initials on its own colour (lib/desk-look.ts). The same organisation
 * wears the same badge in the top bar, the week tabs, the rail, the week's page and the dock. A task worked across
 * both clients is named "X and Y" (backend orgs.shown_as) and wears both badges.
 */
export function OrgBadge({ name, size = 18, ring }: { name: string; size?: number; /** The ground it sits on, when it needs an edge (the dock). */ ring?: string }) {
  const both = name.split(" and ");
  if (both.length > 1) return <span className="inline-flex shrink-0 gap-0.5">{both.map((n) => <OrgBadge key={n} name={n} size={size} ring={ring} />)}</span>;
  return (
    <span data-org={name} title={name} aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-full font-sans font-semibold leading-none tracking-normal text-white"
      style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.44)), background: orgColour(name), boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}>
      {orgInitials(name)}
    </span>
  );
}

/** The badge with the organisation's name beside it: a chip on a light ground. */
export function OrgChip({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-md border border-[var(--frame-hair)] bg-white py-1 pl-1 pr-2 text-[12px] font-medium leading-none text-[var(--frame-ink)] ${className}`}>
      <OrgBadge name={name} size={18} /><span className="truncate">{name}</span>
    </span>
  );
}
