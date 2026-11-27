'use client'

import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Database, Check, ArrowRight, Save, RotateCcw, HelpCircle } from 'lucide-react'
import { toast } from 'sonner'
import { ARTICLE_ALIASES, normalizeColumnKey } from '@/lib/msAccessMapper'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'

export interface ColumnMappingItem {
  accessHeader: string
  sampleValue: string
  salgesField: string
}

const SALGES_AVAILABLE_FIELDS = [
  { key: 'ref', labelFr: 'Réf / Code Article', labelAr: 'المرجع / كود المادة (Ref / Code Article)' },
  { key: 'nom', labelFr: 'Nom / Désignation', labelAr: 'اسم المادة / التعيين (Nom / Désignation)' },
  { key: 'num', labelFr: 'N° Ordre / Tri', labelAr: 'رقم الترتيب (N° Ordre / Tri)' },
  { key: 'prixVente', labelFr: 'Prix de Vente 1 (Détail)', labelAr: 'سعر البيع 1 (Prix Vente Détail)' },
  { key: 'prixVente2', labelFr: 'Prix de Vente 2 (Gros)', labelAr: 'سعر البيع 2 - جملة (Prix Vente Gros)' },
  { key: 'prixVente3', labelFr: 'Prix de Vente 3 (Demi-Gros)', labelAr: 'سعر البيع 3 - نصف جملة (Prix Vente Demi-Gros)' },
  { key: 'pMin', labelFr: 'Prix Minimum (P.Min)', labelAr: 'السعر الأدنى المحمي (Prix Minimum P.Min)' },
  { key: 'pa', labelFr: 'Prix Achat / PMP', labelAr: 'سعر الشراء (Prix Achat / PMP)' },
  { key: 'stock', labelFr: 'Stock Disponible', labelAr: 'الكمية في المخزن (Stock Disponible)' },
  { key: 'stockMin', labelFr: 'Stock Min Alerte', labelAr: 'الحد الأدنى للتنبيه (Stock Min Alerte)' },
  { key: 'colisage', labelFr: 'Colisage / Pack', labelAr: 'التعبئة / الكرتون (Colisage / Pack)' },
  { key: 'sousColisage', labelFr: 'Sous-Colisage', labelAr: 'التعبئة الفرعية (Sous-Colisage)' },
  { key: 'codeBarre', labelFr: 'Code à Barre / EAN', labelAr: 'رمز الباركود (Code à Barre / EAN)' },
  { key: 'famille', labelFr: 'Famille / Catégorie', labelAr: 'العائلة / الصنف (Famille / Catégorie)' },
  { key: 'marque', labelFr: 'Marque / Fournisseur', labelAr: 'العلامة التجارية (Marque / Fournisseur)' },
  { key: 'tva', labelFr: 'Taux TVA (%)', labelAr: 'نسبة الضريبة (Taux TVA %)' },
  { key: 'posName', labelFr: 'Nom POS / Arabe (POS Name)', labelAr: 'اسم البيع السريع / عربي (POS Name)' },
  { key: 'ignorer', labelFr: '❌ Ignorer cette colonne', labelAr: '❌ تجاهل هذا العمود (Ignorer cette colonne)' },
]

interface MsAccessColumnMapperModalProps {
  isOpen: boolean
  onClose: () => void
  detectedHeaders: string[]
  sampleData: Record<string, any>[]
  onConfirmMapping: (customMapping: Record<string, string>) => void
}

export default function MsAccessColumnMapperModal({
  isOpen,
  onClose,
  detectedHeaders,
  sampleData,
  onConfirmMapping,
}: MsAccessColumnMapperModalProps) {
  const { isAr } = useLanguage()
  // Guess best match for a header using normalized aliases
  const guessField = (header: string): string => {
    const norm = normalizeColumnKey(header)
    for (const [salgesKey, aliases] of Object.entries(ARTICLE_ALIASES)) {
      for (const alias of aliases) {
        if (norm === normalizeColumnKey(alias) || norm.includes(normalizeColumnKey(alias))) {
          return salgesKey
        }
      }
    }
    return 'ignorer'
  }

  const [mapping, setMapping] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const h of detectedHeaders) {
      initial[h] = guessField(h)
    }
    return initial
  })

  const [profileName, setProfileName] = useState(
    isAr ? 'قالب الاستيراد القياسي للشركة' : 'Profil standard SALGES'
  )

  const handleFieldChange = (accessHeader: string, newSalgesKey: string) => {
    setMapping((prev) => ({
      ...prev,
      [accessHeader]: newSalgesKey,
    }))
  }

  const handleSaveProfile = () => {
    try {
      safeLocalStorageSetItem('salges_access_mapping_profile', JSON.stringify(mapping))
      toast.success(
        isAr
          ? `تم حفظ نموذج المطابقة "${profileName}" بنجاح!`
          : `Modèle de correspondance "${profileName}" enregistré avec succès !`
      )
    } catch {
      toast.error(isAr ? 'تعذر حفظ النموذج' : "Impossible d'enregistrer le modèle")
    }
  }

  const handleApply = () => {
    onConfirmMapping(mapping)
    toast.success(
      isAr
        ? 'تم تطبيق مطابقة الأعمدة واستيراد البيانات بنجاح!'
        : 'Correspondance des colonnes appliquée et données importées avec succès !'
    )
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-white text-slate-800 shadow-2xl rounded-sm border border-slate-300">
        <DialogHeader className="bg-[#7ba2c7] px-4 py-2 flex flex-row items-center justify-between text-white border-b border-[#638ba8]">
          <DialogTitle className="text-sm font-semibold flex items-center gap-2">
            <Database className="w-4 h-4" />
            <span>
              {isAr
                ? "مطابقة أعمدة البيانات | Assistant de Correspondance d'Importation"
                : "Assistant de Correspondance d'Importation"}
            </span>
          </DialogTitle>
          <span className="text-xs text-white/90">
            {isAr
              ? 'تم التعرف تلقائياً على الأعمدة بواسطة المحرك الذكي'
              : 'Colonnes détectées automatiquement par le moteur intelligent'}
          </span>
        </DialogHeader>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* Information banner */}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900 flex items-start gap-2">
            <HelpCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {isAr
                  ? 'لا داعي لتعديل أسماء الأعمدة يدوياً داخل ملف Excel أو ملف البيانات!'
                  : 'Inutile de renommer manuellement les colonnes dans votre fichier Excel ou Access !'}
              </p>
              <p className="text-[11px] text-amber-800">
                {isAr ? (
                  <>
                    يقوم النظام بالتعرف التلقائي على المرادفات (مثل <code>Code_Article</code>, <code>Designation</code>, <code>PU_Vente</code>, <code>Qte_Stock</code>). يمكنك هنا مراجعة التوافق أو تعديله وحفظه ليعمل بشكل دائم.
                  </>
                ) : (
                  <>
                    Le système reconnaît automatiquement les alias courants (ex: <code>Code_Article</code>, <code>Designation</code>, <code>PU_Vente</code>, <code>Qte_Stock</code>). Vous pouvez vérifier ou ajuster la correspondance et l&apos;enregistrer.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Profile Name & Actions */}
          <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-700">
                {isAr ? 'اسم نموذج الربط:' : 'Nom du modèle :'}
              </span>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="border border-slate-300 bg-white px-2 py-1 rounded text-xs w-60"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-300 rounded text-slate-700 font-medium flex items-center gap-1.5 shadow-xs"
            >
              <Save className="w-3.5 h-3.5 text-blue-600" />
              {isAr ? 'حفظ هذا النموذج للمرات القادمة' : 'Enregistrer ce modèle pour la suite'}
            </button>
          </div>

          {/* Columns Table */}
          <div className="border border-slate-300 rounded overflow-hidden">
            <table className={`w-full border-collapse ${isAr ? 'text-right' : 'text-left'}`}>
              <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-semibold text-[11px]">
                <tr>
                  <th className="p-2 border-l border-slate-300 w-1/4">
                    {isAr ? 'عمود الملف المستورد' : 'Colonne du fichier importé'}
                  </th>
                  <th className="p-2 border-l border-slate-300 w-1/4">
                    {isAr ? 'عينة من القيمة (Exemple)' : 'Exemple de valeur'}
                  </th>
                  <th className="p-2 border-l border-slate-300 w-10 text-center">➡️</th>
                  <th className="p-2 w-1/2">
                    {isAr ? 'الحقل المقابل في SALGES' : 'Champ correspondant dans SALGES'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {detectedHeaders.map((header, idx) => {
                  const sampleVal = sampleData[0] ? String(sampleData[0][header] ?? '') : ''
                  const currentTarget = mapping[header] || 'ignorer'
                  const isIgnored = currentTarget === 'ignorer'

                  return (
                    <tr key={idx} className={isIgnored ? 'bg-slate-50/60 text-slate-400' : 'hover:bg-blue-50/40'}>
                      <td className="p-2 border-l border-slate-200 font-mono font-medium text-slate-800 text-[11px]">
                        {header}
                      </td>
                      <td className="p-2 border-l border-slate-200 text-slate-600 truncate max-w-[150px]">
                        {sampleVal || <span className="text-slate-400 italic">{isAr ? 'فارغ' : 'Vide'}</span>}
                      </td>
                      <td className="p-2 border-l border-slate-200 text-center text-slate-400">
                        <ArrowRight className="w-3 h-3 mx-auto" />
                      </td>
                      <td className="p-1.5">
                        <select
                          value={currentTarget}
                          onChange={(e) => handleFieldChange(header, e.target.value)}
                          className={`w-full border px-2 py-1 rounded text-xs ${
                            isIgnored
                              ? 'border-slate-300 bg-slate-100 text-slate-500'
                              : 'border-blue-400 bg-white font-medium text-blue-900'
                          }`}
                        >
                          {SALGES_AVAILABLE_FIELDS.map((f) => (
                            <option key={f.key} value={f.key}>
                              {isAr ? f.labelAr : f.labelFr}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between border-t border-slate-300">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded text-xs font-medium"
          >
            {isAr ? 'إلغاء (Annuler)' : 'Annuler'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4" />
              {isAr ? 'تطبيق الاستيراد ومطابقة البيانات' : 'Appliquer la correspondance et importer'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

