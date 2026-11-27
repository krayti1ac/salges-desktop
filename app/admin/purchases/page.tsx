import { redirect } from 'next/navigation'

export default async function PurchasesRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const params = new URLSearchParams()
  if (sp) {
    Object.entries(sp).forEach(([k, v]) => {
      if (typeof v === 'string') params.set(k, v)
      else if (Array.isArray(v)) v.forEach((val) => params.append(k, val))
    })
  }
  const query = params.toString() ? `?${params.toString()}` : ''
  redirect(`/admin/achats${query}`)
}
