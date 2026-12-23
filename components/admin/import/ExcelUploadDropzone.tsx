'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Upload, FileSpreadsheet, Loader2 } from 'lucide-react'
import {
  validateExcelFile,
  parseExcelBuffer,
  buildImportPreview,
  fileToBase64,
} from '@/lib/import/excel-upload-utils'

interface ExcelUploadDropzoneProps {
  type: 'products' | 'clients'
  onImport: (base64Data: string) => Promise<{ success: boolean; count?: number; error?: string }>
  title: string
  description: string
}

export default function ExcelUploadDropzone({ type, onImport, title, description }: ExcelUploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ rowCount: number; columns: string[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ success: boolean; count?: number; error?: string } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = async (f: File) => {
    const validation = validateExcelFile(f)
    if (!validation.valid) {
      toast.error(validation.error || 'Fichier invalide')
      return
    }
    setFile(f)
    setResult(null)
    try {
      const buffer = await f.arrayBuffer()
      const parsed = parseExcelBuffer(buffer)
      const importPreview = buildImportPreview(parsed.rows, parsed.columns, type)
      setPreview({ rowCount: importPreview.rowCount, columns: importPreview.columns })
    } catch {
      toast.error('Erreur lors de la lecture du fichier')
      setFile(null)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) handleFile(dropped)
  }

  const handleImport = async () => {
    if (!file) return
    setLoading(true)
    setResult(null)
    try {
      const base64 = await fileToBase64(file)
      const res = await onImport(base64)
      setResult(res)
      if (res.success) {
        toast.success(`${res.count} éléments importés avec succès`)
      } else {
        toast.error(res.error || "Erreur lors de l'importation")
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
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Source</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              dragOver ? 'border-primary bg-primary/5' : 'border-border bg-muted/50'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
              }}
            />
            <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm font-medium">Glissez-déposez un fichier Excel ici</p>
            <p className="text-xs text-muted-foreground mt-1">ou</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => inputRef.current?.click()}
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Choisir un fichier
            </Button>
            {file && (
              <p className="text-sm text-muted-foreground mt-3 font-mono">{file.name}</p>
            )}
          </div>

          {preview && (
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <p className="text-sm font-medium">Aperçu</p>
              <p className="text-xs text-muted-foreground mt-1">
                {preview.rowCount} lignes détectées — {preview.columns.length} colonnes
              </p>
              <p className="text-xs text-muted-foreground mt-1 font-mono">
                {preview.columns.join(', ')}
              </p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button onClick={handleImport} disabled={loading || !file}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Importation en cours...
                </>
              ) : (
                'Importer'
              )}
            </Button>
            {result && (
              <span className={`text-sm ${result.success ? 'text-green-600' : 'text-red-600'}`}>
                {result.success
                  ? `${result.count} éléments importés`
                  : `Erreur: ${result.error}`}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
