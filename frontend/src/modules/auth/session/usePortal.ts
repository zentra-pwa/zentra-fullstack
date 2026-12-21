import { useLocation } from 'react-router'
import { portalOf } from './access'
import type { Portal } from './session'

export const usePortal = (): Portal => portalOf(useLocation().pathname)
