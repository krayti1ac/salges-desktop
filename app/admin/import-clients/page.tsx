'use client'

import { ImportClientsExcel } from '@/lib/actions/import-clients'
import ExcelUploadDropzone from '@/components/admin/import/ExcelUploadDropzone'

export default function ImportClientsPage() {
  return (
    <ExcelUploadDropzone
      type="clients"
      title="Importation des Clients"
      description="Importer les clients depuis un fichier Excel"
      onImport={async (base64Data) => ImportClientsExcel(base64Data)}
    />
  )
}
