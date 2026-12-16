/** Network marks, drawn in `currentColor`. Both belong to their owners. */
type MarkProps = { size?: number; className?: string };

/** The X from the XRP Ledger logotype on xrpl.org. */
export function XrplMark({ size = 24, className = "" }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 -2.500 37 37" fill="currentColor" className={className} aria-hidden="true">
      <path fillRule="evenodd" clipRule="evenodd" d="M36.8546 0H31.5424L23.1459 8.30632C20.6111 10.8179 16.4998 10.8179 13.965 8.30632L5.56855 0H0.256348L11.3061 10.9305C15.307 14.8949 21.8039 14.8949 25.8048 10.9305L36.8546 0ZM0.188965 31.4653H5.50115L13.965 23.0645C16.4998 20.5529 20.6111 20.5529 23.1459 23.0645L31.6098 31.4653H36.922L25.8048 20.4403C21.8039 16.4759 15.307 16.4759 11.3061 20.4403L0.188965 31.4653Z" />
    </svg>
  );
}

/** The clock mark from Midnight's logo, traced from the midnightntwrk/passport repository. */
export function MidnightMark({ size = 24, className = "" }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 344 344" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="172" cy="172" r="156" fill="none" stroke="currentColor" strokeWidth="32" />
      <path d="M155.500 54h33v33h-33zM155.500 105h33v33h-33zM155.500 156h33v33h-33z" />
    </svg>
  );
}
