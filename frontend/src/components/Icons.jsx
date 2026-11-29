const P = ({ children, size = 24, ...r }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...r}>{children}</svg>
)
export const Sun = (p) => <P {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></P>
export const Noon = (p) => <P {...p}><path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 4v4M5.6 8.6l2.2 2.2M18.4 8.6l-2.2 2.2" /></P>
export const Moon = (p) => <P {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></P>
export const Mic = (p) => <P {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></P>
export const Camera = (p) => <P {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></P>
export const Check = (p) => <P {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></P>
export const Alert = (p) => <P {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18.2v.1" /></P>
export const Speaker = (p) => <P {...p}><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></P>
export const Pill = (p) => <P {...p}><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M9.5 8.2l5 7" /></P>
export const SLOT_ICONS = [Sun, Noon, Moon]
