import SalgesDesktopShell from '@/components/admin/SalgesDesktopShell'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SalgesDesktopShell>
      {children}
    </SalgesDesktopShell>
  )
}
