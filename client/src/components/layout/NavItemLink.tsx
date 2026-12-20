import { Link, NavLink } from 'react-router'
import type { NavItem } from '@/config/site'

interface NavItemLinkProps {
  item: NavItem
  className: string
  activeClassName?: string
}

/**
 * Hash links (e.g. "/#discover") point into the landing page, so they never show
 * an active state. Route links use NavLink and expose aria-current.
 */
export function NavItemLink({ item, className, activeClassName = '' }: NavItemLinkProps) {
  if (item.to.includes('#')) {
    return (
      <Link to={item.to} className={className}>
        {item.label}
      </Link>
    )
  }

  return (
    <NavLink to={item.to} className={({ isActive }) => `${className} ${isActive ? activeClassName : ''}`}>
      {item.label}
    </NavLink>
  )
}
