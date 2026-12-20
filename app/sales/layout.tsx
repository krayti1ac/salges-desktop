import SalgesDesktopShell from '@/components/admin/SalgesDesktopShell'

export default function SalesPosDesktopLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <SalgesDesktopShell>{children}</SalgesDesktopShell>
}
