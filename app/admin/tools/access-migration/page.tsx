import { redirect } from 'next/navigation'

export default function LegacyDataImportRedirectPage() {
  redirect('/admin/tools/data-import')
}
