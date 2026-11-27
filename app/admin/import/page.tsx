'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ImportProductsExcel } from '@/lib/actions/import-products'

export default function ImportProductsPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ success: boolean; count?: number; error?: string } | null>(null)

  const handleImport = async () => {
    setLoading(true)
    setResult(null)
    try {
      const res = await ImportProductsExcel()
      setResult(res)
      if (res.success) {
        toast.success(`${res.count} produits importés avec succès`)
      } else {
        toast.error(res.error || 'Erreur lors de l\'importation')
      }
    } catch {
      setResult({ success: false, error: 'Erreur inattendue' })
      toast.error('Erreur inattendue')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Importation des Produits</h1>
        <p className="text-muted-foreground">
          Importer les produits depuis le fichier Excel articles.xlsx
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Source</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/50 p-4">
            <p className="text-sm font-medium">Fichier source:</p>
            <p className="text-sm text-muted-foreground font-mono">E:\SALGES\articles.xlsx</p>
            <p className="text-xs text-muted-foreground mt-1">
              Ce fichier contient la liste des produits SALGES avec codes, désignations, prix et catégories.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={handleImport} disabled={loading}>
              {loading ? 'Importation en cours...' : 'Importer les produits'}
            </Button>
            {result && (
              <span className={`text-sm ${result.success ? 'text-green-600' : 'text-red-600'}`}>
                {result.success
                  ? `${result.count} produits importés`
                  : `Erreur: ${result.error}`}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
