/** Thin line icons drawn for this project. */
const S = ({ children, size = 22 }: { children: React.ReactNode; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;
export const LanternIcon = ({ size }: { size?: number }) => <S size={size}><path d="M12 2v3M9 5h6M9 19h6M12 19v3" /><path d="M9 5C4.500 8.500 4.500 15.500 9 19M15 5c4.500 3.500 4.500 10.500 0 14" /><path d="M6.300 9.500h11.400M6.300 14.500h11.400" /></S>;
export const SoundIcon = ({ on }: { on: boolean }) => <S><path d="M4 10v4h3l5 4V6L7 10z" />{on ? <path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /> : <path d="M16 9.500l5 5M21 9.500l-5 5" />}</S>;
export const RoamIcon = () => <S><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" /></S>;
export const PathIcon = () => <S><path d="M5 20c0-6 14-5 14-10 0-4-7-4-9-6" /><circle cx="5" cy="20" r="1" /></S>;
export const ClockIcon = () => <S><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></S>;
export const SearchIcon = () => <S><circle cx="10.500" cy="10.500" r="6" /><path d="M15 15l5.500 5.500" /></S>;
export const MenuIcon = () => <S><path d="M4 8h16M4 16h11" /></S>;
export const CloseIcon = () => <S><path d="M5 5l14 14M19 5L5 19" /></S>;
export const Arrow = ({ back = false }: { back?: boolean }) => <S size={18}><path d={back ? "M20 12H4M10 6l-6 6 6 6" : "M4 12h16M14 6l6 6-6 6"} /></S>;
