'use client'

import { ImportProductsExcel } from '@/lib/actions/import-products'
import ExcelUploadDropzone from '@/components/admin/import/ExcelUploadDropzone'

export default function ImportProductsPage() {
  return (
    <ExcelUploadDropzone
      type="products"
      title="Importation des Produits"
      description="Importer les produits depuis un fichier Excel"
      onImport={async (base64Data) => ImportProductsExcel(base64Data)}
    />
  )
}
