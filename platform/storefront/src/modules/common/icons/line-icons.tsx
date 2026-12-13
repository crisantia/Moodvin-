import type { SVGProps } from "react"

/**
 * Icone a tratto sottile (1.5px, 24×24) per header e menu, stile minimale.
 * Decorative: il nome accessibile sta sul pulsante/link che le contiene.
 */
type Props = SVGProps<SVGSVGElement> & { size?: number }

const Line = ({ size = 20, children, strokeWidth = 1.5, ...props }: Props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...props}
  >
    {children}
  </svg>
)

export const MenuIcon = (props: Props) => (
  <Line size={22} {...props}>
    <path d="M3 7h18M3 12h18M3 17h18" />
  </Line>
)

export const CloseIcon = (props: Props) => (
  <Line size={22} {...props}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Line>
)

export const SearchIcon = (props: Props) => (
  <Line {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Line>
)

export const UserIcon = (props: Props) => (
  <Line {...props}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </Line>
)

export const BagIcon = (props: Props) => (
  <Line {...props}>
    <path d="M5 8h14l-1 13H6L5 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </Line>
)

export const QuoteIcon = (props: Props) => (
  <Line {...props}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Line>
)

export const ChevronRightIcon = (props: Props) => (
  <Line size={16} {...props}>
    <path d="m9 6 6 6-6 6" />
  </Line>
)

export const ChevronLeftIcon = (props: Props) => (
  <Line size={16} {...props}>
    <path d="m15 6-6 6 6 6" />
  </Line>
)

export const ChevronDownIcon = (props: Props) => (
  <Line size={12} strokeWidth={2} {...props}>
    <path d="m6 9 6 6 6-6" />
  </Line>
)
