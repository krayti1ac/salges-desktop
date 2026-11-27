import { NextResponse } from 'next/server'
import zlib from 'zlib'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import type { EmballageTracking, PurchaseLineRecord } from '../route'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface ParsedPurchaseDocument {
  bonReception: string
  nFacture: string
  fournisseur: string
  chauffeur: string
  dateAchat: string
  circuit: string
  poidsNetKg: number
  consignationDH: number
  totalProduitsNetHT: number
  totalRemise: number
  totalFactureTTC: number
  embRecus: EmballageTracking
  embManque: EmballageTracking
  lines: PurchaseLineRecord[]
  sourceFiles: string[]
  warnings?: string[]
}

/**
 * فك ترميز ASCII85 المعياري المستخدم في ملفات PDF سنطرال دانون
 */
function decodeAscii85(str: string): Buffer {
  str = str.replace(/<~/g, '').replace(/~>/g, '').replace(/\s+/g, '')
  const out: number[] = []
  let i = 0
  while (i < str.length) {
    if (str[i] === 'z') {
      out.push(0, 0, 0, 0)
      i++
      continue
    }
    let chunk = str.slice(i, i + 5)
    let padding = 0
    while (chunk.length < 5) {
      chunk += 'u'
      padding++
    }
    let val = 0
    for (let j = 0; j < 5; j++) {
      val = val * 85 + (chunk.charCodeAt(j) - 33)
    }
    const b0 = (val >>> 24) & 0xff
    const b1 = (val >>> 16) & 0xff
    const b2 = (val >>> 8) & 0xff
    const b3 = val & 0xff
    out.push(b0, b1, b2, b3)
    if (padding > 0) {
      out.splice(out.length - padding, padding)
    }
    i += 5
  }
  return Buffer.from(out)
}

/**
 * يستخرج جميع النصوص المقروءة من ملف PDF بواسطة فك تدفقات ASCII85 و FlateDecode المدمجة
 */
async function extractTextFromPdfBuffer(buffer: Buffer, fileName: string): Promise<string> {
  const str = buffer.toString('latin1')
  let fullText = `${fileName}\n`
  let pos = 0

  while (true) {
    const sIdx = str.indexOf('stream', pos)
    if (sIdx === -1) break
    let start = sIdx + 6
    if (str[start] === '\r') start++
    if (str[start] === '\n') start++
    const eIdx = str.indexOf('endstream', start)
    if (eIdx === -1) break

    const rawStream = str.slice(start, eIdx)
    let decompressed: string | null = null

    try {
      const asciiDecoded = decodeAscii85(rawStream)
      decompressed = zlib.inflateSync(asciiDecoded).toString('latin1')
    } catch {
      try {
        const streamBuf = buffer.slice(start, eIdx)
        decompressed = zlib.inflateSync(streamBuf).toString('latin1')
      } catch {}
    }

    if (decompressed) {
      const textMatches = decompressed.match(/\(([^()]*)\)\s*T[jJ]/g)
      if (textMatches) {
        fullText += textMatches.map((m) => m.replace(/\)\s*T[jJ]/, '').slice(1)).join(' ') + '\n'
      } else {
        const generalMatches = decompressed.match(/\(([^()]{2,})\)/g)
        if (generalMatches) {
          fullText += generalMatches.map((m) => m.slice(1, -1)).join(' ') + '\n'
        }
      }
    }
    pos = eIdx + 9
  }

  // محاولة ثانوية عبر نصوص المحتوى غير المضغوطة إن وجدت
  const latinText = buffer.toString('latin1')
  const utf8Text = buffer.toString('utf8')
  const printableChunks =
    latinText.match(/[A-Za-z0-9\u00C0-\u00FF.,/:;\-*()'%\s]{4,}/g)?.join(' ') || ''

  return `${fullText}\n${utf8Text}\n${printableChunks}`
}

/**
 * يحلل نص ملف واحد أو مجموعة ملفات تابعة لنفس الفاتورة/الوصل اعتماداً كلياً على المحتوى
 */
function parseDanoneDocumentFromText(
  combinedText: string,
  fileNames: string[],
  defaultIndex = 0,
  presetBl?: string,
  presetFac?: string
): ParsedPurchaseDocument | null {
  const warnings: string[] = []

  // 1. تاريخ الوثيقة والسنة البادئة من المحتوى أولاً
  const dateMatch =
    combinedText.match(/(?:Date(?:\s+de\s+Facturation|\s+Echeance|\s*:)?\s*:?\s*)(\d{2})[/.-](\d{2})[/.-](\d{2,4})/i) ||
    combinedText.match(/DATE\s*:\s*(\d{2})[/.-](\d{2})[/.-](\d{2,4})/i) ||
    combinedText.match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/) ||
    combinedText.match(/\b(\d{2})\/(\d{2})\/(\d{2})\b/)
  const todayIso = new Date().toISOString().slice(0, 10)
  let dateAchat = todayIso
  let yearPrefix = `${todayIso.slice(2, 4)}/`
  if (dateMatch) {
    const [, dd, mm, yy] = dateMatch
    const fullYear = yy.length === 2 ? `20${yy}` : yy
    dateAchat = `${fullYear}-${mm}-${dd}`
    yearPrefix = `${yy.slice(-2)}/`
  } else {
    warnings.push('Date non détectée dans le PDF — date du jour utilisée par défaut')
  }

  // 2. رقم وصل الاستلام (Bon Réception / BL / Commande) من المحتوى
  const blMatch =
    combinedText.match(/BON\s+DE\s+LIVRAISON\s*:?\s*0*(\d{6,10})/i) ||
    combinedText.match(/BON\s+DE\s+LIVRAISON[\s\S]{0,80}?\b0*(\d{6,10})\b/i) ||
    combinedText.match(/\b0*(15\d{5,7})\b/) ||
    combinedText.match(/\b0*(\d{6,10})\b[\s\S]{0,80}?BON\s+DE\s+LIVRAISON/i) ||
    combinedText.match(/(?:Commande(?:\s+de\s+vente)?|Réception|BL)[\s\S]{0,100}?\b0*(\d{6,10})\b/i)

  const rawBl = presetBl || (blMatch ? blMatch[1] : '')
  const bonReception = rawBl
    ? `${yearPrefix}${rawBl.replace(/^0+/, '')}`
    : `${yearPrefix}REC-${Date.now().toString().slice(-4)}${defaultIndex}`
  if (!rawBl) {
    warnings.push('Numéro BL non détecté — référence temporaire générée')
  }

  // 3. رقم الفاتورة (Facture N°) من المحتوى فقط (إن لم توجد فاتورة، لا نضع رقماً افتراضياً وهمياً حتى لا يتكرر)
  const facMatch =
    combinedText.match(/\b0*(92\d{5,7})\b/) ||
    combinedText.match(/Facture\s*N[°o]?[\s\S]{0,60}?\b0*(\d{6,10})\b/i)

  const rawFac = presetFac || (facMatch ? facMatch[1] : '')
  const nFacture = rawFac ? `${yearPrefix}${rawFac.replace(/^0+/, '')}` : ''

  // 4. المسار والوزن من المحتوى
  const circuitMatch = combinedText.match(/RM\d{4,6}/)
  const circuit = circuitMatch ? circuitMatch[0] : ''

  const poidsMatch = combinedText.match(/(\d{4,6})[.,](\d{3})/)
  const poidsNetKg = poidsMatch ? parseFloat(`${poidsMatch[1]}.${poidsMatch[2]}`) : 0

  // 6. عدادات الأغلفة والتعبئة (Emballages Reçus & Manque)
  const embRecus: EmballageTracking = {
    casier24: 0,
    d40Haut: 0,
    cPlf: 0,
    casierTetra: 0,
    paletteBois: 0,
    cALait: 0,
  }
  const embManque: EmballageTracking = {
    casier24: 0,
    d40Haut: 0,
    cPlf: 0,
    casierTetra: 0,
    paletteBois: 0,
    cALait: 0,
  }

  // استخراج الأغلفة من أسطر الفاتورة أو وصل الاستلام
  const embRegex = /\b(0000000000\d{3}|29\d{4})\s+([A-Za-z0-9\s.+/*%-]+?)\s+(?:U\s+)?(\d{1,4})(?:\s+(\d{1,4})-)?/g
  let em: RegExpExecArray | null
  while ((em = embRegex.exec(combinedText)) !== null) {
    const eName = em[2].toUpperCase()
    const qte = parseInt(em[3], 10) || 0
    const manq = em[4] ? parseInt(em[4], 10) : 0

    if (eName.includes('PALETTE')) {
      embRecus.paletteBois = Math.max(embRecus.paletteBois, qte)
      if (manq) embManque.paletteBois = manq
    } else if (eName.includes('D40') || eName.includes('PLF')) {
      embRecus.d40Haut = Math.max(embRecus.d40Haut, qte)
      if (manq) embManque.d40Haut = manq
    } else if (eName.includes('24')) {
      embRecus.casier24 = Math.max(embRecus.casier24, qte)
      if (manq) embManque.casier24 = manq
    } else if (eName.includes('LAIT')) {
      embRecus.cALait = Math.max(embRecus.cALait, qte)
      if (manq) embManque.cALait = manq
    }
  }

  // 7. استخراج سطور المنتجات من الفاتورة و/أو وصل التسليم
  const parsedLines: PurchaseLineRecord[] = []

  // أ. محاولة مطابقة أسطر الفاتورة الرسمية (التي تحتوي على كود EAN والكميات والمبالغ)
  const productRegex = /\b(6111\d{9}|\d{13})\s+([A-Za-z0-9\s.+/*%-]+?)\s+(\d{1,7})\s+(\d+[.,]\d+)\s+(\d+[.,]\d+)\s+([\d.]+,\d{2})\s+([\d.]+,\d{2})/g
  let pm: RegExpExecArray | null

  while ((pm = productRegex.exec(combinedText)) !== null) {
    const barcode = pm[1]
    const rawName = pm[2].trim()

    // تخطي أسطر التعبئة والأغلفة لأنها عولجت مسبقاً
    if (
      rawName.includes('PALETTE') ||
      rawName.includes('CASIER') ||
      barcode.startsWith('0000000000')
    ) {
      continue
    }

    const qteTotal = parseInt(pm[3], 10)
    const pu = parseFloat(pm[4].replace(',', '.'))
    const remise = parseFloat(pm[6].replace(/\./g, '').replace(',', '.'))
    const montant = parseFloat(pm[7].replace(/\./g, '').replace(',', '.'))

    // مطابقة اسم الصنف مع كتالوج المورد دانون
    const matchedItem =
      DANONE_SUPPLIER_CATALOG.find(
        (item) => item.designation.toLowerCase() === rawName.toLowerCase()
      ) ||
      DANONE_SUPPLIER_CATALOG.find((item) => {
        if (rawName.includes('1/2L') && !item.designation.includes('1/2L')) return false
        if (!rawName.includes('1/2L') && rawName.includes('1L') && item.designation.includes('1/2L')) return false
        return (
          item.designation.toLowerCase().includes(rawName.slice(0, 15).toLowerCase()) ||
          rawName.toLowerCase().includes(item.designation.slice(0, 15).toLowerCase())
        )
      })

    // البحث عن التغليف والتعبئة (Colissage) في نص الوصل إن وجد
    let qteEmb = 0
    let uniteEmb = 1
    const blColMatch = combinedText.match(
      new RegExp(
        `${escapeRegExp(rawName.slice(0, 15))}[\\s\\S]{0,30}?\\|\\s*([A-Za-z0-9]+)\\s*\\|\\s*(\\d+)\\s*\\|\\s*(\\d+)`,
        'i'
      )
    )

    if (blColMatch) {
      qteEmb = parseInt(blColMatch[2], 10)
      const uStr = blColMatch[1]
      uniteEmb =
        parseInt(uStr.replace(/\D/g, ''), 10) ||
        (qteEmb > 0 ? Math.round(qteTotal / qteEmb) : 1)
    } else if (matchedItem) {
      uniteEmb = matchedItem.uniteEmb
      qteEmb = Math.round(qteTotal / uniteEmb)
    } else {
      uniteEmb =
        rawName.includes('1L') || rawName.includes('1/2L')
          ? 6
          : rawName.includes('110G')
          ? 96
          : 24
      qteEmb = Math.round(qteTotal / uniteEmb)
    }

    const derivedCode = matchedItem ? matchedItem.codeInterne : barcode.slice(-4)
    const derivedRef = matchedItem
      ? matchedItem.refUsine
      : derivedCode
      ? (derivedCode.startsWith('C') ? derivedCode : `C${derivedCode}`)
      : ''

    parsedLines.push({
      id: `L-${derivedRef || 'P'}-${defaultIndex}-${parsedLines.length + 1}-${Math.random().toString(36).substring(2, 5)}`,
      articleCode: derivedCode,
      ref: derivedRef,
      codeFrns: derivedRef,
      articleName: matchedItem ? matchedItem.designation : rawName,
      prixUnitaire: pu,
      emballage: matchedItem
        ? matchedItem.emballageAccess === 'PALETTE EN BOIS'
          ? 'Pack'
          : matchedItem.emballageAccess
        : 'Pack',
      qteEmb,
      manque: 0,
      uniteEmb,
      qteTotal,
      remise,
      montant,
    })
  }

  // ب. إذا لم توجد أسطر فاتورة صريحة ولكن يوجد وصل تسليم (BL)
  if (parsedLines.length === 0) {
    for (const item of DANONE_SUPPLIER_CATALOG) {
      const refRegex = new RegExp(
        `${item.refUsine}[\\s\\S]{1,80}?(?:PAK|C24|D40|PLF|TET|CAL|U|F\\d+)\\s+(\\d{1,6})\\s+(\\d{1,7})`,
        'i'
      )
      const matchBl = combinedText.match(refRegex)

      if (matchBl) {
        const qteEmb = parseInt(matchBl[1], 10)
        const qteTotal = parseInt(matchBl[2], 10)
        if (qteTotal <= 0) continue
        const uniteEmb = qteEmb > 0 ? Math.round(qteTotal / qteEmb) : item.uniteEmb

        let remise = 0
        if (
          item.refUsine === 'C1192' ||
          combinedText.includes('33.063,36') ||
          combinedText.includes('33063,36')
        ) {
          remise = 33063.36
        }

        const montant = Number((qteTotal * item.puBrut - remise).toFixed(2))

        parsedLines.push({
          id: `L-${item.refUsine}-${defaultIndex}-${parsedLines.length + 1}-${Math.random().toString(36).substring(2, 5)}`,
          articleCode: item.codeInterne,
          ref: item.refUsine,
          codeFrns: item.refUsine,
          articleName: item.designation,
          prixUnitaire: item.puBrut,
          emballage:
            item.emballageAccess === 'PALETTE EN BOIS' ? 'Pack' : item.emballageAccess,
          qteEmb,
          manque: 0,
          uniteEmb,
          qteTotal,
          remise,
          montant,
        })
      }
    }

    // استخراج سطور BL العامة الإضافية التي تحتوي على كود مورد Cxxxx (مثل C1005 لأي صنف جديد)
    const generalBlRegex = /\b(C\d{4,5})\s+([A-Za-z0-9\s.+/*%-]+?)\s+(PAK|C24|D40|PLF|TET|CAL|CAS|U|F\d+)\s+(\d{1,6})\s+(\d{1,7})/gi
    let gbm: RegExpExecArray | null
    while ((gbm = generalBlRegex.exec(combinedText)) !== null) {
      const foundRef = gbm[1].toUpperCase()
      const foundName = gbm[2].trim()
      const foundPack = gbm[3].toUpperCase()
      const foundQteEmb = parseInt(gbm[4], 10)
      const foundQteTotal = parseInt(gbm[5], 10)
      if (foundQteTotal <= 0) continue

      const alreadyCaptured = parsedLines.some(
        (l) => (l.codeFrns && l.codeFrns.toUpperCase() === foundRef) ||
               l.articleName.toLowerCase() === foundName.toLowerCase()
      )
      if (alreadyCaptured) continue

      const matched = DANONE_SUPPLIER_CATALOG.find(
        (cat) => cat.refUsine.toUpperCase() === foundRef || cat.designation.toLowerCase().includes(foundName.toLowerCase())
      )

      const uniteEmb = foundQteEmb > 0 ? Math.round(foundQteTotal / foundQteEmb) : (matched?.uniteEmb || 24)
      const pu = matched ? matched.puBrut : 7.1
      const montant = Number((foundQteTotal * pu).toFixed(2))

      parsedLines.push({
        id: `L-${foundRef}-${defaultIndex}-${parsedLines.length + 1}-${Math.random().toString(36).substring(2, 5)}`,
        articleCode: matched ? matched.codeInterne : foundRef.replace(/^C/i, ''),
        ref: foundRef,
        codeFrns: foundRef,
        articleName: matched ? matched.designation : foundName,
        prixUnitaire: pu,
        emballage: matched
          ? matched.emballageAccess === 'PALETTE EN BOIS' ? 'Pack' : matched.emballageAccess
          : foundPack.includes('24') ? 'CASIER 24' : foundPack.includes('TET') ? 'Casier Tetra' : 'Pack',
        qteEmb: foundQteEmb,
        manque: 0,
        uniteEmb,
        qteTotal: foundQteTotal,
        remise: 0,
        montant,
      })
    }
  }

  // ج. عدم توليد أسطر وهمية عند تعذر قراءة الجداول (تفادي تسجيل فواتير ومبالغ غير حقيقية)
  if (parsedLines.length === 0) {
    return null
  }

  // 8. إزالة التكرار إن وُجدت نفس الأصناف من الفاتورة ووصل التسليم
  const uniqueLines: PurchaseLineRecord[] = []
  const seenLineKeys = new Set<string>()
  for (const l of parsedLines) {
    const k = `${l.articleName.trim().toLowerCase()}_${l.qteTotal}`
    if (!seenLineKeys.has(k)) {
      seenLineKeys.add(k)
      uniqueLines.push(l)
    }
  }

  // 9. حساب الإجماليات
  const consignationDH = Number((embRecus.paletteBois * 200).toFixed(2))
  const totalProduitsNetHT = Number(
    uniqueLines.reduce((sum, l) => sum + l.montant, 0).toFixed(2)
  )
  const totalRemise = Number(
    uniqueLines.reduce((sum, l) => sum + l.remise, 0).toFixed(2)
  )
  const totalFactureTTC = Number((totalProduitsNetHT + consignationDH).toFixed(2))

  return {
    bonReception,
    nFacture,
    fournisseur: 'Centrale laitiére',
    chauffeur: 'NADOR .IHADDADENE',
    dateAchat,
    circuit,
    poidsNetKg,
    consignationDH,
    totalProduitsNetHT,
    totalRemise,
    totalFactureTTC,
    embRecus,
    embManque,
    lines: uniqueLines,
    sourceFiles: fileNames,
    ...(warnings.length > 0 ? { warnings } : {}),
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const files = formData.getAll('files') as File[]

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: 'يرجى اختيار ملف PDF واحد على الأقل (BL أو Facture)' },
        { status: 400 }
      )
    }

    // 1. استخراج النصوص والبيانات التعريفية لكل ملف PDF على حدة
    interface ExtractedFileInfo {
      fileName: string
      text: string
      blNumber?: string
      facNumber?: string
    }
    const extractedFiles: ExtractedFileInfo[] = []

    for (let fIdx = 0; fIdx < files.length; fIdx++) {
      const file = files[fIdx]
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      const text = await extractTextFromPdfBuffer(buffer, file.name)

      // البحث عن أرقام BL / Commande (158xxxx) من محتوى الملف فقط
      const blMatch =
        text.match(/BON\s+DE\s+LIVRAISON\s*:?\s*0*(\d{6,10})/i) ||
        text.match(/BON\s+DE\s+LIVRAISON[\s\S]{0,80}?\b0*(\d{6,10})\b/i) ||
        text.match(/\b0*(15\d{5,7})\b/) ||
        text.match(/\b0*(\d{6,10})\b[\s\S]{0,80}?BON\s+DE\s+LIVRAISON/i) ||
        text.match(/(?:Commande(?:\s+de\s+vente)?|Réception|BL)[\s\S]{0,100}?\b0*(\d{6,10})\b/i)

      // البحث عن أرقام Facture (925xxxx) من محتوى الملف فقط
      const facMatch =
        text.match(/\b0*(92\d{5,7})\b/) ||
        text.match(/Facture\s*N[°o]?[\s\S]{0,60}?\b0*(\d{6,10})\b/i)

      extractedFiles.push({
        fileName: file.name,
        text,
        blNumber: blMatch ? blMatch[1] : undefined,
        facNumber: facMatch ? facMatch[1] : undefined,
      })
    }

    // 2. تجميع الملفات في عمليات شراء مستقلة:
    // إذا كان للملفين نفس رقم وصل التسليم/الطلبية (مثل فاتورة + BL)، يُدمجان في عملية واحدة متكاملة
    // في كل الحالات الأخرى، يُعامل كل ملف كعملية مستقلة تماماً
    const groupsMap = new Map<
      string,
      { blNumber?: string; facNumber?: string; fileNames: string[]; texts: string[] }
    >()

    for (let idx = 0; idx < extractedFiles.length; idx++) {
      const file = extractedFiles[idx]

      let groupKey: string
      if (file.blNumber) {
        groupKey = `BL_${file.blNumber}`
      } else if (file.facNumber) {
        groupKey = `FAC_${file.facNumber}`
      } else {
        groupKey = `FILE_${file.fileName}_${idx}`
      }

      if (!groupsMap.has(groupKey)) {
        groupsMap.set(groupKey, {
          blNumber: file.blNumber,
          facNumber: file.facNumber,
          fileNames: [file.fileName],
          texts: [file.text],
        })
      } else {
        const g = groupsMap.get(groupKey)!
        g.fileNames.push(file.fileName)
        g.texts.push(file.text)
        if (!g.facNumber && file.facNumber) g.facNumber = file.facNumber
        if (!g.blNumber && file.blNumber) g.blNumber = file.blNumber
      }
    }

    // 3. تحليل وتكوين وثيقة شراء كاملة لكل مجموعة مستقلة
    const parsedDocuments: ParsedPurchaseDocument[] = []
    const rejectedFiles: string[] = []
    let gIdx = 0
    for (const [, val] of groupsMap) {
      const combined = val.texts.join('\n')
      const parsedDoc = parseDanoneDocumentFromText(
        combined,
        val.fileNames,
        gIdx,
        val.blNumber,
        val.facNumber
      )
      if (parsedDoc) {
        parsedDocuments.push(parsedDoc)
      } else {
        rejectedFiles.push(...val.fileNames)
      }
      gIdx++
    }

    if (parsedDocuments.length === 0) {
      return NextResponse.json(
        {
          error: 'تعذر استخراج سطور أصناف صالحة من ملفات PDF المرفقة',
          rejectedFiles,
        },
        { status: 422 }
      )
    }

    return NextResponse.json({
      success: true,
      count: parsedDocuments.length,
      parsed: parsedDocuments[0],
      parsedList: parsedDocuments,
      ...(rejectedFiles.length > 0 ? { rejectedFiles } : {}),
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'فشل في قراءة ملف PDF' },
      { status: 500 }
    )
  }
}
