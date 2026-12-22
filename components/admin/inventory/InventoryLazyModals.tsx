'use client'

import dynamic from 'next/dynamic'

export const InventoryFrigoModal = dynamic(
  () => import('@/components/achats/H15FrigoModal'),
  { ssr: false }
)

export const InventorySituationMatiereModal = dynamic(
  () => import('@/components/achats/F45SituationMatiereModal'),
  { ssr: false }
)

export const InventoryRedressementModal = dynamic(
  () => import('@/components/achats/F47RedressementModal'),
  { ssr: false }
)

export const InventoryAbimesModal = dynamic(
  () => import('@/components/achats/F46AbimesModal'),
  { ssr: false }
)

export const InventoryComparisonView = dynamic(
  () => import('./InventoryComparisonView').then((mod) => mod.InventoryComparisonView),
  { ssr: false }
)

export const InventoryRecalculeWindow = dynamic(
  () => import('./InventoryRecalculeWindow').then((mod) => mod.InventoryRecalculeWindow),
  { ssr: false }
)

export const InventoryModificationsWindow = dynamic(
  () => import('./InventoryModificationsWindow').then((mod) => mod.InventoryModificationsWindow),
  { ssr: false }
)