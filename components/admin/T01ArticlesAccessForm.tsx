'use client';

import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { salgesConfirm, salgesPrompt } from '@/lib/ui-dialogs';
import {
  T01ArticleRecord,
  SEED_T01_ARTICLES,
  T01_CATEGORIES_OPTIONS,
  T01_PROMO_ACHAT_PRESETS,
  calculateT01ArticleMetrics,
  loadT01ArticlesFromStorage,
  saveT01ArticlesToStorage,
  formatDH4,
  formatNum4,
  formatPct2,
} from '@/lib/msAccessT01ArticlesEngine';
import {
  T00_EMBALLAGE_OPTIONS,
  loadT00FamillesFromStorage,
  T00FamilleRecord,
} from '@/lib/msAccessFamillesEngine';
import {
  useLiveArticles,
  useLiveSuppliers,
  useLiveEmballages,
  mergeStringOptions,
} from '@/lib/use-live-master-data';
import { resolveEmballageDisplayAbbreviation } from '@/lib/user-emballages';
import type { ArticleDomainMode } from '@/lib/articles-catalog-data';

interface T01ArticlesAccessFormProps {
  domainMode?: ArticleDomainMode;
  onSwitchDomainScreen?: () => void;
  totalCatalogCount?: number;
  selectedCodeArticle?: string;
  onOpenFamillesModal?: () => void;
  onOpenMarquesModal?: () => void;
  onOpenTarifsModal?: () => void;
  onOpenBarcodeModal?: () => void;
  onOpenArabicModal?: () => void;
  onOpenFicheStock?: () => void;
  onTriggerImageUpload?: () => void;
  externalImageUrl?: string;
  externalPosName?: string;
  externalMarque?: string;
  externalStock?: string | number;
  externalStockMin?: string | number;
  externalPMP?: string | number;
  externalPrixPOS?: string | number;
  externalGererStock?: boolean;
  externalDisponibleMobile?: boolean;
  externalArticleFallback?: {
    code: string;
    nom: string;
    famille: string;
    fournisseur?: string;
    prixVente: number;
    prixAchat: number;
    tva: number;
    colisage: number;
    codeBarre?: string;
    ord?: number;
  };
  onChangeExtraFields?: (patch: {
    posName?: string;
    marque?: string;
    stock?: string | number;
    stockMin?: string | number;
    pmp?: string | number;
    prixPOS?: string | number;
    gererStock?: boolean;
    disponibleMobile?: boolean;
  }) => void;
  onSyncWithParentArticle?: (rec: T01ArticleRecord) => void;
}

const sunkenInputStyle: React.CSSProperties = {
  borderTop: '2px solid #404040',
  borderLeft: '2px solid #404040',
  borderRight: '1px solid #ffffff',
  borderBottom: '1px solid #ffffff',
  boxShadow: 'inset 1px 1px 0px #808080',
};

const raisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.1)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
};

const etchedFrameStyle: React.CSSProperties = {
  borderTop: '1px solid #808080',
  borderLeft: '1px solid #808080',
  borderRight: '1px solid #ffffff',
  borderBottom: '1px solid #ffffff',
  boxShadow: 'inset 1px 1px 0px #ffffff, 1px 1px 0px #808080',
};

export default function T01ArticlesAccessForm({
  domainMode = 'commerce',
  onSwitchDomainScreen,
  totalCatalogCount = 464,
  selectedCodeArticle = 'C1601',
  onOpenFamillesModal,
  onOpenMarquesModal,
  onOpenTarifsModal,
  onOpenBarcodeModal,
  onOpenArabicModal,
  onOpenFicheStock,
  onTriggerImageUpload,
  externalImageUrl,
  externalPosName,
  externalMarque,
  externalStock,
  externalStockMin,
  externalPMP,
  externalPrixPOS,
  externalGererStock = true,
  externalDisponibleMobile = true,
  externalArticleFallback,
  onChangeExtraFields,
  onSyncWithParentArticle,
}: T01ArticlesAccessFormProps) {
  const isCommerceMode = domainMode === 'commerce';
  const isAchatsStockMode = domainMode === 'achats_stock';
  const [records, setRecords] = useState<T01ArticleRecord[]>(SEED_T01_ARTICLES);
  const [famillesT00, setFamillesT00] = useState<T00FamilleRecord[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(SEED_T01_ARTICLES.length - 1); // Par défaut C1601 (capture MS Access)
  const [viewMode, setViewMode] = useState<'form' | 'grid' | 'sql'>('form');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePriceEdit, setActivePriceEdit] = useState<string | null>(null);
  const [editingPriceField, setEditingPriceField] = useState<string | null>(null);
  const [editingPriceBuffer, setEditingPriceBuffer] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const isSelfSavingRef = React.useRef(false);

  const { families: liveFamilies } = useLiveArticles();
  const liveSuppliers = useLiveSuppliers(true);
  const liveEmballages = useLiveEmballages();

  const categoriesOptions = useMemo(
    () =>
      mergeStringOptions(
        [...famillesT00.map((f) => f.Famille || f.CodeFamille), ...liveFamilies],
        T01_CATEGORIES_OPTIONS
      ),
    [famillesT00, liveFamilies]
  );

  const fournisseursOptions = useMemo(
    () =>
      mergeStringOptions(
        liveSuppliers.map((s) => {
          const label = s.nom || s.name
          return s.code ? `${s.code}: ${label}` : label
        })
      ),
    [liveSuppliers]
  );

  const emballagesOptions = useMemo(
    () =>
      mergeStringOptions(
        T00_EMBALLAGE_OPTIONS.map((e) => e.code),
        liveEmballages.map((e) => e.code || e.nom)
      ),
    [liveEmballages]
  );

  useEffect(() => {
    const loaded = loadT01ArticlesFromStorage();
    setFamillesT00(loadT00FamillesFromStorage());
    const idx = loaded.findIndex((r) => r.CodeArticle === selectedCodeArticle);
    if (idx >= 0) {
      setRecords(loaded);
      setCurrentIndex(idx);
    } else if (externalArticleFallback && externalArticleFallback.code) {
      // Si l'utilisateur clique sur un article du répertoire qui n'est pas encore dans T01, on le synchronise automatiquement
      const pv = Number(externalArticleFallback.prixVente) || 3.7;
      const pa = Number(externalArticleFallback.prixAchat) || Number((pv * 0.85).toFixed(4));
      const tvaDec = (Number(externalArticleFallback.tva) || 0) / 100;
      const paHT = tvaDec > 0 ? Number((pa / (1 + tvaDec)).toFixed(4)) : pa;
      const synthesized: T01ArticleRecord = {
        CodeArticle: externalArticleFallback.code,
        Article: externalArticleFallback.nom,
        CodeFamille: externalArticleFallback.famille || 'LAIT',
        CodeEmballage: 'CASIER 24',
        UniteEmballage: Number(externalArticleFallback.colisage) || 24,
        UniteVente: 1,
        PrixUnitaire: pv,
        PrixUnitaireRendus: pv,
        PrixUnitaireG: Number((pv * 0.955).toFixed(4)),
        PrixUnitaireRendusG: Number((pv * 0.955).toFixed(4)),
        PrixUnitaireSpecial: pv,
        PrixUnitaireRendusSpecial: pv,
        TauxTVA: tvaDec,
        CodeSusp: false,
        PrixAchat: pa,
        PrixAchatHT: paHT,
        Codefournisseur: externalArticleFallback.fournisseur || 'Centrale laitiére',
        CodeCategorie: externalArticleFallback.famille || 'Produits Laitiers',
        ord: Number(externalArticleFallback.ord) || loaded.length + 1,
        Promo: false,
        Unitepack: 1,
        codebare: externalArticleFallback.codeBarre || '6111000001',
        affichcmd: true,
        PRest1: 0.095,
        PRest2: 0.0,
        TauxResT: Number((paHT * 0.095).toFixed(4)),
        Naffichcmd: false,
        NbCaissePallette: 60,
      };
      const nextList = [...loaded, synthesized];
      setRecords(nextList);
      setCurrentIndex(nextList.length - 1);
    } else {
      setRecords(loaded);
      const c1601Idx = loaded.findIndex((r) => r.CodeArticle === 'C1601');
      if (c1601Idx >= 0) setCurrentIndex(c1601Idx);
    }
  }, [selectedCodeArticle, externalArticleFallback?.code]);

  const sortedByOrd = useMemo(() => {
    return [...records].sort((a, b) => (Number(a.ord) || 0) - (Number(b.ord) || 0));
  }, [records]);

  const currentRecord: T01ArticleRecord = useMemo(() => {
    return records[currentIndex] || records[records.length - 1] || SEED_T01_ARTICLES[SEED_T01_ARTICLES.length - 1];
  }, [records, currentIndex]);

  const metrics = useMemo(() => calculateT01ArticleMetrics(currentRecord), [currentRecord]);

  const persistRecords = (next: T01ArticleRecord[], notifyIndex?: number) => {
    setRecords(next);
    const targetRec = next[notifyIndex !== undefined ? notifyIndex : currentIndex];
    isSelfSavingRef.current = true;
    saveT01ArticlesToStorage(next, targetRec);
    setTimeout(() => {
      isSelfSavingRef.current = false;
    }, 50);
    if (targetRec && onSyncWithParentArticle) {
      onSyncWithParentArticle(targetRec);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    fetch('/api/sync-articles', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        const serverItems: any[] = Array.isArray(data.allArticlesIncludingSuspended)
          ? data.allArticlesIncludingSuspended
          : Array.isArray(data.articles)
            ? data.articles
            : [];
        if (Array.isArray(data.famillesT00) && data.famillesT00.length > 0) {
          setFamillesT00(data.famillesT00);
        }
        if (serverItems.length === 0) return;
        setRecords((prev) => {
          const map = new Map<string, T01ArticleRecord>();
          for (const r of prev) map.set(r.CodeArticle, r);
          for (const srv of serverItems) {
            const code = String(srv.ref || srv.code || '').trim();
            if (!code) continue;
            const ex = map.get(code);
            const pv = Number(srv.pu ?? ex?.PrixUnitaire ?? 0);
            const pa = Number(srv.prixAchat ?? ex?.PrixAchat ?? pv);
            const tva = Number(srv.tauxTVA ?? ex?.TauxTVA ?? 0);
            const paHT = Number(srv.prixAchatHT ?? ex?.PrixAchatHT ?? (tva > 0 ? Number((pa / (1 + tva)).toFixed(4)) : pa));
            map.set(code, {
              CodeArticle: code,
              Article: String(srv.designation || ex?.Article || code),
              CodeFamille: String(srv.category || ex?.CodeFamille || 'LAIT'),
              CodeEmballage: ex?.CodeEmballage || 'CASIER 24',
              UniteEmballage: Number(srv.packaging_qty || ex?.UniteEmballage || 1),
              UniteVente: ex?.UniteVente ?? 1,
              PrixUnitaire: pv,
              PrixUnitaireRendus: ex?.PrixUnitaireRendus ?? pv,
              PrixUnitaireG: Number(srv.prixGrossiste ?? ex?.PrixUnitaireG ?? Number((pv * 0.955).toFixed(4))),
              PrixUnitaireRendusG: ex?.PrixUnitaireRendusG ?? Number((pv * 0.955).toFixed(4)),
              PrixUnitaireSpecial: ex?.PrixUnitaireSpecial ?? pv,
              PrixUnitaireRendusSpecial: ex?.PrixUnitaireRendusSpecial ?? pv,
              TauxTVA: tva,
              CodeSusp: srv.suspendu !== undefined ? Boolean(srv.suspendu) : Boolean(ex?.CodeSusp),
              PrixAchat: pa,
              PrixAchatHT: paHT,
              Codefournisseur: String(srv.supplierName || ex?.Codefournisseur || 'Centrale laitiére'),
              CodeCategorie: String(srv.category || ex?.CodeCategorie || 'LAIT'),
              ord: Number(srv.ordre ?? ex?.ord ?? map.size + 1),
              Promo: ex?.Promo ?? false,
              Unitepack: ex?.Unitepack ?? 1,
              codebare: String(srv.codeBare || ex?.codebare || `6111${code}`),
              affichcmd: ex?.affichcmd ?? true,
              PRest1: ex?.PRest1 ?? 0.095,
              PRest2: ex?.PRest2 ?? 0.0,
              TauxResT: ex?.TauxResT ?? Number((paHT * 0.095).toFixed(4)),
              Naffichcmd: ex?.Naffichcmd ?? false,
              NbCaissePallette: ex?.NbCaissePallette ?? 60,
            });
          }
          return Array.from(map.values());
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLiveSync = () => {
      if (isSelfSavingRef.current) return;
      const latest = loadT01ArticlesFromStorage();
      setRecords((prev) => {
        const curCode = prev[currentIndex]?.CodeArticle || selectedCodeArticle;
        const idx = latest.findIndex((r) => r.CodeArticle === curCode);
        if (idx >= 0) setCurrentIndex(idx);
        return latest;
      });
    };
    window.addEventListener('salges_articles_updated', handleLiveSync);
    window.addEventListener('storage', handleLiveSync);
    return () => {
      window.removeEventListener('salges_articles_updated', handleLiveSync);
      window.removeEventListener('storage', handleLiveSync);
    };
  }, [currentIndex, selectedCodeArticle]);

  const updateField = <K extends keyof T01ArticleRecord>(field: K, value: T01ArticleRecord[K]) => {
    const next = [...records];
    if (!next[currentIndex]) return;
    const item = { ...next[currentIndex], [field]: value };

    // Synchronisation automatique HT <-> TTC et Rist TTC (TauxResT)
    if (field === 'PrixAchatHT' || field === 'TauxTVA') {
      const ht = Number(field === 'PrixAchatHT' ? value : item.PrixAchatHT) || 0;
      const tva = Number(field === 'TauxTVA' ? value : item.TauxTVA) || 0;
      item.PrixAchat = Number((ht * (1 + tva)).toFixed(4));
    } else if (field === 'PrixAchat') {
      const ttc = Number(value) || 0;
      const tva = Number(item.TauxTVA) || 0;
      item.PrixAchatHT = tva > 0 ? Number((ttc / (1 + tva)).toFixed(4)) : ttc;
    }

    // Recalcul automatique de TauxResT (Rist TTC.) quand PRest1, PRest2, PrixAchatHT ou TauxTVA changent
    if (
      field === 'PRest1' ||
      field === 'PRest2' ||
      field === 'PrixAchatHT' ||
      field === 'PrixAchat' ||
      field === 'TauxTVA'
    ) {
      const calc = calculateT01ArticleMetrics(item);
      item.TauxResT = calc.ristTTC;
    }

    // Héritage d'emballage depuis [T00 Familles] réservé à l'écran Achats & Stock
    if (field === 'CodeFamille' && isAchatsStockMode) {
      const famMatch = famillesT00.find(
        (f) => f.Famille === value || f.CodeFamille === value
      );
      if (famMatch) {
        item.CodeEmballage = famMatch.CodeEmballage || item.CodeEmballage;
        item.UniteEmballage = famMatch.UNITé_embalaga || item.UniteEmballage;
      }
    }

    next[currentIndex] = item;
    persistRecords(next, currentIndex);
  };

  // Bouton MS Access [Rendus:] : copie les tarifs Commande vers les tarifs Rendus
  const handleCopyCommandeToRendus = () => {
    const next = [...records];
    if (!next[currentIndex]) return;
    next[currentIndex] = {
      ...next[currentIndex],
      PrixUnitaireRendus: next[currentIndex].PrixUnitaire,
      PrixUnitaireRendusG: next[currentIndex].PrixUnitaireG,
      PrixUnitaireRendusSpecial: next[currentIndex].PrixUnitaireSpecial,
    };
    persistRecords(next, currentIndex);
    setStatusBanner('Tarifs Commande copiés vers Rendus (Secteur, Grossiste, Normal).');
  };

  // Appliquer un taux d'écart Grossiste (ex: 4,50%) sur Tarif normal -> Tarif Grossiste
  const handleApplyGrossisteRate = (pct: number) => {
    const next = [...records];
    if (!next[currentIndex]) return;
    const base = Number(next[currentIndex].PrixUnitaireSpecial) || Number(next[currentIndex].PrixUnitaire) || 0;
    const grossiste = Number((base * (1 - pct / 100)).toFixed(4));
    next[currentIndex] = {
      ...next[currentIndex],
      PrixUnitaireG: grossiste,
      PrixUnitaireRendusG: grossiste,
    };
    persistRecords(next, currentIndex);
  };

  const handleAddNew = () => {
    if (!isAchatsStockMode) return;
    const maxOrd = records.reduce((m, r) => Math.max(m, Number(r.ord) || 0), 0);
    const nextOrd = maxOrd + 1;
    const newRec: T01ArticleRecord = {
      CodeArticle: `C${1600 + nextOrd}`,
      Article: 'NOUVEL ARTICLE DANONE',
      CodeFamille: 'DANONE MAX  440G',
      CodeEmballage: 'CASIER 24',
      UniteEmballage: 24,
      UniteVente: 1,
      PrixUnitaire: 5.2,
      PrixUnitaireRendus: 5.2,
      PrixUnitaireG: 4.966,
      PrixUnitaireRendusG: 4.966,
      PrixUnitaireSpecial: 5.2,
      PrixUnitaireRendusSpecial: 5.2,
      TauxTVA: 0.2,
      CodeSusp: false,
      PrixAchat: 5.2,
      PrixAchatHT: 4.3333,
      Codefournisseur: 'Centrale laitiére',
      CodeCategorie: 'Yaourt Frais',
      ord: nextOrd,
      Promo: false,
      Unitepack: 1,
      codebare: `6111999990${nextOrd}`,
      affichcmd: true,
      PRest1: 0.095,
      PRest2: 0.0,
      TauxResT: 0.494,
      Naffichcmd: false,
      NbCaissePallette: 60,
    };
    const next = [...records, newRec];
    persistRecords(next, next.length - 1);
    setCurrentIndex(next.length - 1);
    setViewMode('form');
    setStatusBanner(`Nouvel article [${newRec.CodeArticle}] créé (ord: ${newRec.ord}).`);
  };

  const handleDeleteCurrent = async () => {
    if (!isAchatsStockMode || records.length <= 1) return;
    const rec = records[currentIndex];
    if (!(await salgesConfirm(`Supprimer l'article [${rec.CodeArticle}] ${rec.Article} ?`, { variant: 'danger' }))) return;
    const next = records.filter((_, i) => i !== currentIndex);
    const newIdx = Math.max(0, currentIndex - 1);
    persistRecords(next, newIdx);
    setCurrentIndex(newIdx);
    setStatusBanner(`Article [${rec.CodeArticle}] supprimé.`);
  };

  const handleExportExcel = () => {
    const rows = sortedByOrd.map((r) => {
      if (isCommerceMode) {
        return {
          ord: r.ord,
          CodeArticle: r.CodeArticle,
          Article: r.Article,
          CodeFamille: r.CodeFamille,
          CodeCategorie: r.CodeCategorie,
          UniteEmballage_Ref: r.UniteEmballage,
          Unitepack: r.Unitepack,
          PrixUnitaire: r.PrixUnitaire,
          PrixUnitaireRendus: r.PrixUnitaireRendus,
          PrixUnitaireG: r.PrixUnitaireG,
          PrixUnitaireRendusG: r.PrixUnitaireRendusG,
          PrixUnitaireSpecial: r.PrixUnitaireSpecial,
          PrixUnitaireRendusSpecial: r.PrixUnitaireRendusSpecial,
          codebare: r.codebare,
          affichcmd: r.affichcmd ? -1 : 0,
          Promo: r.Promo ? -1 : 0,
          Naffichcmd: r.Naffichcmd ? -1 : 0,
          CodeSusp: r.CodeSusp ? -1 : 0,
        };
      }
      const m = calculateT01ArticleMetrics(r);
      return {
        ord: r.ord,
        CodeArticle: r.CodeArticle,
        Article: r.Article,
        CodeFamille: r.CodeFamille,
        CodeCategorie: r.CodeCategorie,
        Codefournisseur: r.Codefournisseur,
        CodeEmballage: r.CodeEmballage,
        UniteEmballage: r.UniteEmballage,
        UniteVente: r.UniteVente,
        NbCaissePallette: r.NbCaissePallette,
        PrixAchatHT: r.PrixAchatHT,
        TauxTVA: r.TauxTVA,
        PrixAchat: r.PrixAchat,
        PRest1: r.PRest1,
        MontantRemise1: m.montantRemise1,
        PRest2: r.PRest2,
        MontantPromoAchat2: m.montantPromoAchat2,
        RistHT: m.ristHT,
        TauxResT: r.TauxResT,
        PAchatNetHT: m.pAchatNetHT,
        PAchatNetTTC: m.pAchatNetTTC,
        MargeSecteurPct: m.margeSecteurPct,
        MargeGrossistePct: m.margeGrossistePct,
        CodeSusp: r.CodeSusp ? -1 : 0,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isCommerceMode ? 'Commerce_Tarifs' : 'Achats_Stock');
    XLSX.writeFile(
      wb,
      isCommerceMode ? 'Articles_Commerce_Tarifs_SALGES.xlsx' : 'Articles_Achats_Stock_SALGES.xlsx'
    );
  };

  const filteredGrid = sortedByOrd.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.CodeArticle.toLowerCase().includes(q) ||
      r.Article.toLowerCase().includes(q) ||
      r.CodeFamille.toLowerCase().includes(q) ||
      r.CodeCategorie.toLowerCase().includes(q) ||
      r.codebare.toLowerCase().includes(q)
    );
  });

  // Helper pour champ numérique formaté (ex: 11,7000 DH) éditable au clic
  const renderPriceBox = (
    fieldKey: keyof T01ArticleRecord,
    textColorClass: string = 'text-black',
    widthClass: string = 'w-[125px]'
  ) => {
    const isEditing = activePriceEdit === String(fieldKey);
    const numVal = Number(currentRecord[fieldKey]) || 0;
    if (isEditing) {
      return (
        <input
          type="number"
          step="0.0001"
          autoFocus
          value={numVal}
          onBlur={() => setActivePriceEdit(null)}
          onChange={(e) => updateField(fieldKey, (parseFloat(e.target.value) || 0) as never)}
          className={`${widthClass} h-[24px] px-1.5 bg-white font-bold text-[12px] text-right outline-none ${textColorClass}`}
          style={sunkenInputStyle}
        />
      );
    }
    return (
      <input
        type="text"
        readOnly
        onClick={() => setActivePriceEdit(String(fieldKey))}
        onFocus={() => setActivePriceEdit(String(fieldKey))}
        value={formatDH4(numVal)}
        className={`${widthClass} h-[24px] px-1.5 bg-white font-bold text-[12px] text-right outline-none cursor-text ${textColorClass}`}
        style={sunkenInputStyle}
      />
    );
  };

  return (
    <div
      className="w-full flex flex-col select-none shadow-md"
      style={{
        backgroundColor: '#c0c0c0',
        borderTop: '2px solid #ffffff',
        borderLeft: '2px solid #ffffff',
        borderRight: '2px solid #404040',
        borderBottom: '2px solid #404040',
        fontFamily: 'Tahoma, "MS Sans Serif", sans-serif',
      }}
    >
      {/* =================================================================== */}
      {/* EN-TÊTE BLEU ROI MS ACCESS (#0000FF) - IDENTIQUE À LA CAPTURE       */}
      {/* =================================================================== */}
      <div
        className="w-full px-4 py-1.5 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: '#0000ff',
          borderBottom: '2px solid #808080',
        }}
      >
        <div className="flex items-center gap-4">
          <span className="text-white font-bold text-[14px] tracking-wide">
            {isCommerceMode
              ? 'Articles — Commerce & Tarifs Vente'
              : 'Articles — Achats, Coûts & Stock'}
          </span>
          <span className="text-white text-[13px] font-normal">
            Nombre d&apos;articles :{Math.max(totalCatalogCount, records.length)}
          </span>
        </div>

        {/* Zone Recherche MS Access */}
        <div className="flex items-center gap-2">
          <span className="text-white font-bold text-[12px]">Recherche :</span>
          <select
            value={currentRecord.CodeArticle}
            onChange={(e) => {
              const idx = records.findIndex((r) => r.CodeArticle === e.target.value);
              if (idx >= 0) {
                setCurrentIndex(idx);
                setViewMode('form');
                if (onSyncWithParentArticle) onSyncWithParentArticle(records[idx]);
              }
            }}
            className="w-[330px] h-[23px] bg-white text-black text-[12px] font-bold px-1 outline-none"
            style={sunkenInputStyle}
          >
            {sortedByOrd.map((r) => (
              <option key={r.CodeArticle} value={r.CodeArticle}>
                {isCommerceMode
                  ? `${r.CodeArticle} — ${r.Article} (ord: ${r.ord}) [${formatDH4(r.PrixUnitaire)}]`
                  : `${r.CodeArticle} — ${r.Article} (ord: ${r.ord}) [PA: ${formatDH4(r.PrixAchat)}]`}
              </option>
            ))}
          </select>
        </div>

        {/* Boutons de bascule Mode Formulaire / Grille / Export / Écran complémentaire */}
        <div className="flex items-center gap-1 text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('form')}
            className={`px-2 py-0.5 font-bold ${
              viewMode === 'form' ? 'bg-[#ffff99] text-black' : 'text-black'
            }`}
            style={raisedBtnStyle}
          >
            {isCommerceMode ? '🪟 Fiche Commerce' : '📦 Fiche Achats/Stock'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-2 py-0.5 font-bold ${
              viewMode === 'grid' ? 'bg-[#ffff99] text-black' : 'text-black'
            }`}
            style={raisedBtnStyle}
          >
            📋 {isCommerceMode ? 'Grille Tarifs' : 'Grille Achats/Stock'} ({records.length})
          </button>
          {isAchatsStockMode && (
            <button
              type="button"
              onClick={() => setViewMode('sql')}
              className={`px-2 py-0.5 font-bold ${
                viewMode === 'sql' ? 'bg-[#ffff99] text-black' : 'text-black'
              }`}
              style={raisedBtnStyle}
            >
              📜 Structure (28 Col.)
            </button>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2 py-0.5 font-bold text-[#006400]"
            style={raisedBtnStyle}
          >
            📥 {isCommerceMode ? 'Excel Commerce' : 'Excel Achats/Stock'}
          </button>
          {onSwitchDomainScreen && (
            <button
              type="button"
              onClick={onSwitchDomainScreen}
              className="px-2 py-0.5 font-bold text-[#000080]"
              style={raisedBtnStyle}
              title={
                isCommerceMode
                  ? 'Basculer vers la gestion des Achats, Coûts & Stock'
                  : 'Basculer vers la gestion Commerce & Tarifs Vente'
              }
            >
              {isCommerceMode ? '📦 Achats & Stock ↗' : '🏷️ Commerce & Tarifs ↗'}
            </button>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODE 1 : FORMULAIRE UNIFIÉ MS ACCESS [T01 Articles]                 */}
      {/* =================================================================== */}
      {viewMode === 'form' && (
        <div className="px-5 py-3 space-y-2.5" style={{ backgroundColor: '#c0c0c0' }}>
          {/* BLOC SUPÉRIEUR : IDENTIFICATION À GAUCHE + PHOTO & STOCK/PMP À DROITE */}
          <div className="flex flex-wrap xl:flex-nowrap items-start justify-between gap-4">
            {/* COLONNE GAUCHE : CHAMPS D'IDENTIFICATION MS ACCESS [T01 Articles] */}
            <div className="space-y-2 flex-1 min-w-0 lg:min-w-[680px]">
              {/* LIGNE 1 : Code Article (fond cyan #00ffff) | ord (fond jaune #ffff99) | codebare (Commerce uniquement) */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                    Code Article:
                  </label>
                  <input
                    type="text"
                    readOnly={isCommerceMode}
                    value={currentRecord.CodeArticle}
                    onChange={(e) => {
                      if (isAchatsStockMode) updateField('CodeArticle', e.target.value.toUpperCase());
                    }}
                    title={
                      isCommerceMode
                        ? "Code Article en lecture seule (la création/modification du code se fait dans Achats & Stock)"
                        : 'CodeArticle MS Access'
                    }
                    className={`w-[140px] h-[24px] px-1.5 font-bold text-[13px] text-black outline-none ${
                      isCommerceMode ? 'cursor-default' : ''
                    }`}
                    style={{
                      ...sunkenInputStyle,
                      backgroundColor: '#00ffff', // Cyan MS Access
                    }}
                  />
                </div>

                <div className="flex items-center">
                  <label className="pr-1.5 font-bold text-[12px] text-black">ord:</label>
                  <input
                    type="number"
                    value={currentRecord.ord}
                    onChange={(e) => updateField('ord', parseInt(e.target.value, 10) || 0)}
                    className="w-[90px] h-[24px] px-1.5 font-normal text-[13px] text-black text-right outline-none"
                    style={{
                      ...sunkenInputStyle,
                      backgroundColor: '#ffff99', // Jaune pâle MS Access
                    }}
                  />
                </div>

                {isCommerceMode && (
                  <div className="flex items-center gap-1">
                    <label className="pr-1 font-bold text-[12px] text-black">codebare:</label>
                    <input
                      type="text"
                      value={currentRecord.codebare}
                      onChange={(e) => updateField('codebare', e.target.value)}
                      className="w-[150px] h-[24px] px-1.5 bg-white font-normal text-[12px] text-[#d9531e] outline-none"
                      style={sunkenInputStyle}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const numCode = currentRecord.CodeArticle.replace(/\D/g, '').padStart(5, '0');
                        const generated = `61119999${numCode.slice(0, 5)}`;
                        updateField('codebare', generated);
                      }}
                      className="px-1.5 h-[24px] text-[10px] font-bold text-black"
                      style={raisedBtnStyle}
                      title="Générer un code-barres EAN13 automatiquement"
                    >
                      Générer
                    </button>
                    {onOpenBarcodeModal && (
                      <button
                        type="button"
                        onClick={onOpenBarcodeModal}
                        className="px-1.5 h-[24px] text-[10px] font-bold text-[#000080]"
                        style={raisedBtnStyle}
                        title="Imprimer l'étiquette Code-Barres"
                      >
                        🖨️ Étiquette
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* LIGNE 2 : Article + Désignation POS / Arabe (Commerce uniquement) */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                    Article:
                  </label>
                  <input
                    type="text"
                    value={currentRecord.Article}
                    onChange={(e) => updateField('Article', e.target.value)}
                    className="w-[330px] h-[24px] px-1.5 bg-white font-bold text-[13px] text-black outline-none"
                    style={sunkenInputStyle}
                  />
                </div>

                {isCommerceMode && (
                  <div className="flex items-center gap-1">
                    <label className="pr-1 font-bold text-[11px] text-[#000080]">Nom POS / عربي:</label>
                    <input
                      type="text"
                      value={externalPosName || ''}
                      onChange={(e) => onChangeExtraFields?.({ posName: e.target.value })}
                      placeholder={currentRecord.Article}
                      className="w-[165px] h-[24px] px-1.5 bg-white font-bold text-[12px] text-black outline-none"
                      style={sunkenInputStyle}
                    />
                    {onOpenArabicModal && (
                      <button
                        type="button"
                        onClick={onOpenArabicModal}
                        className="px-1.5 h-[24px] text-[10px] font-bold text-[#000080]"
                        style={raisedBtnStyle}
                        title="Gérer les désignations en Arabe / POS"
                      >
                        🔤 Arabe
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* LIGNE 3 : Famille (CodeFamille lié à [T00 Familles]) + Marque (Commerce) */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                    Famille
                  </label>
                  <select
                    value={currentRecord.CodeFamille}
                    onChange={(e) => updateField('CodeFamille', e.target.value)}
                    className="w-[290px] h-[24px] px-1 bg-white font-bold text-[12px] text-black outline-none"
                    style={sunkenInputStyle}
                  >
                    <option value={currentRecord.CodeFamille}>{currentRecord.CodeFamille}</option>
                    {famillesT00.map((f) => (
                      <option key={f.CodeFamille} value={f.Famille}>
                        {f.Famille} ({f.CodeFamille})
                      </option>
                    ))}
                  </select>
                </div>
                {onOpenFamillesModal && (
                  <button
                    type="button"
                    onClick={onOpenFamillesModal}
                    className="px-2 h-[24px] text-[11px] font-bold text-[#000080]"
                    style={raisedBtnStyle}
                    title="Ouvrir la gestion des Familles d'Articles"
                  >
                    📜 Familles
                  </button>
                )}

                {isCommerceMode && (
                  <div className="flex items-center gap-1 ml-1">
                    <label className="pr-1 font-bold text-[12px] text-black">Marque:</label>
                    <input
                      type="text"
                      value={externalMarque || 'DANONE'}
                      onChange={(e) => onChangeExtraFields?.({ marque: e.target.value })}
                      className="w-[125px] h-[24px] px-1.5 bg-white font-bold text-[11px] text-black outline-none"
                      style={sunkenInputStyle}
                    />
                    {onOpenMarquesModal && (
                      <button
                        type="button"
                        onClick={onOpenMarquesModal}
                        className="px-1.5 h-[24px] text-[10px] font-bold text-black"
                        style={raisedBtnStyle}
                        title="Gérer les Marques"
                      >
                        🏷️
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* LIGNE 4 : Categorie + Réf. Unité Emballage (Commerce) OU Fournisseur (Achats/Stock) */}
              <div className="flex flex-wrap items-center justify-between max-w-[760px] gap-4">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                    Categorie:
                  </label>
                  <select
                    value={currentRecord.CodeCategorie}
                    onChange={(e) => updateField('CodeCategorie', e.target.value)}
                    className="w-[185px] h-[24px] px-1 bg-white font-bold text-[12px] text-black outline-none"
                    style={sunkenInputStyle}
                  >
                    {categoriesOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    {!categoriesOptions.includes(currentRecord.CodeCategorie) && currentRecord.CodeCategorie && (
                      <option value={currentRecord.CodeCategorie}>{currentRecord.CodeCategorie}</option>
                    )}
                  </select>
                </div>

                {isCommerceMode && (
                  <div
                    className="flex items-center gap-2 px-2 h-[24px] bg-[#e8e8e8] text-[11px] font-bold text-[#333333]"
                    style={sunkenInputStyle}
                    title="Unité Emballage configurée dans Achats & Stock (utilisée pour le calcul du Tarif Caisse)"
                  >
                    <span>Unite Emballage (Réf.):</span>
                    <span className="text-[#000080]">
                      {currentRecord.UniteEmballage} ({resolveEmballageDisplayAbbreviation(currentRecord.CodeEmballage, liveEmballages)})
                    </span>
                  </div>
                )}

                {isAchatsStockMode && (
                  <div className="flex items-center">
                    <label className="pr-2 font-bold text-[12px] text-black">Fournisseur:</label>
                    <select
                      value={currentRecord.Codefournisseur}
                      onChange={(e) => updateField('Codefournisseur', e.target.value)}
                      className="w-[220px] h-[24px] px-1 bg-white font-bold text-[12px] text-black outline-none"
                      style={sunkenInputStyle}
                    >
                      {fournisseursOptions.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                      {!fournisseursOptions.includes(currentRecord.Codefournisseur) && currentRecord.Codefournisseur && (
                        <option value={currentRecord.Codefournisseur}>
                          {currentRecord.Codefournisseur}
                        </option>
                      )}
                    </select>
                  </div>
                )}
              </div>

              {/* LIGNES 5 & 6 : Conditionnement / Emballage / Logistique (Achats & Stock uniquement) */}
              {isAchatsStockMode && (
                <>
                  <div className="flex flex-wrap items-center justify-between max-w-[700px] gap-4">
                    <div className="flex items-center">
                      <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                        CodeEmballage
                      </label>
                      <select
                        value={currentRecord.CodeEmballage}
                        onChange={(e) => updateField('CodeEmballage', e.target.value)}
                        className="w-[185px] h-[24px] px-1 bg-white font-bold text-[12px] text-black outline-none"
                        style={sunkenInputStyle}
                      >
                        {emballagesOptions.map((e) => {
                          const abbr = resolveEmballageDisplayAbbreviation(e, liveEmballages);
                          return (
                            <option key={e} value={e}>
                              {abbr && abbr.toUpperCase() !== e.toUpperCase() ? `${abbr} (${e})` : abbr}
                            </option>
                          );
                        })}
                        {!emballagesOptions.includes(currentRecord.CodeEmballage) && currentRecord.CodeEmballage && (
                          <option value={currentRecord.CodeEmballage}>
                            {resolveEmballageDisplayAbbreviation(currentRecord.CodeEmballage, liveEmballages)} ({currentRecord.CodeEmballage})
                          </option>
                        )}
                      </select>
                    </div>

                    <div className="flex items-center">
                      <label className="pr-3 font-bold text-[12px] text-black">Unite Statistique:</label>
                      <input
                        type="number"
                        value={currentRecord.UniteVente}
                        onChange={(e) => updateField('UniteVente', parseFloat(e.target.value) || 1)}
                        className="w-[100px] h-[24px] px-1.5 bg-white font-bold text-[13px] text-[#ff0000] text-right outline-none"
                        style={sunkenInputStyle}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between max-w-[700px] gap-4">
                    <div className="flex items-center">
                      <label className="w-[125px] text-right pr-2 font-bold text-[12px] text-black">
                        Unite Emballage:
                      </label>
                      <input
                        type="number"
                        value={currentRecord.UniteEmballage}
                        onChange={(e) => updateField('UniteEmballage', parseInt(e.target.value, 10) || 1)}
                        className="w-[155px] h-[24px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none"
                        style={sunkenInputStyle}
                      />
                    </div>

                    <div className="flex items-center" title="Nombre de caisses par palette">
                      <label className="pr-3 font-bold text-[11px] text-[#333333]">
                        NbCaissePallette:
                      </label>
                      <input
                        type="number"
                        value={currentRecord.NbCaissePallette}
                        onChange={(e) =>
                          updateField('NbCaissePallette', parseInt(e.target.value, 10) || 0)
                        }
                        className="w-[100px] h-[24px] px-1.5 bg-white font-bold text-[12px] text-black text-right outline-none"
                        style={sunkenInputStyle}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* COLONNE DROITE : POS/PHOTO (COMMERCE) OU STOCK/PMP (ACHATS & STOCK) */}
            <div className="flex items-start gap-2.5 p-2.5" style={etchedFrameStyle}>
              {isAchatsStockMode && (
                <div className="space-y-1.5 min-w-[230px]">
                  <div className="flex items-center justify-between border-b border-[#808080] pb-1 mb-1">
                    <span className="font-bold text-[11px] text-[#000080]">📦 Stock &amp; Coût PMP</span>
                    {onOpenFicheStock && (
                      <button
                        type="button"
                        onClick={onOpenFicheStock}
                        className="px-1.5 py-0.5 text-[10px] font-bold text-[#000080]"
                        style={raisedBtnStyle}
                        title="Ouvrir la Fiche de Stock détaillée de cet article"
                      >
                        📊 Fiche Stock
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-[11px] text-black">Stock Actuel (Un.):</label>
                    <input
                      type="number"
                      value={externalStock ?? 0}
                      onChange={(e) =>
                        onChangeExtraFields?.({ stock: parseFloat(e.target.value) || 0 })
                      }
                      className="w-[85px] h-[22px] px-1.5 bg-[#ffffcc] font-bold text-[12px] text-[#000080] text-right outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#333333] px-0.5">
                    <span>Équiv. Colisage :</span>
                    <span className="font-bold text-[#000080]">
                      {Math.floor((Number(externalStock) || 0) / Math.max(1, currentRecord.UniteEmballage))} C ·{' '}
                      {(Number(externalStock) || 0) % Math.max(1, currentRecord.UniteEmballage)} U
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-[11px] text-black">Stock Min Alerte:</label>
                    <input
                      type="number"
                      value={externalStockMin ?? 20}
                      onChange={(e) =>
                        onChangeExtraFields?.({ stockMin: parseFloat(e.target.value) || 0 })
                      }
                      className="w-[85px] h-[22px] px-1.5 bg-white font-bold text-[11px] text-black text-right outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-[11px] text-black">Coût PMP (DH):</label>
                    <input
                      type="number"
                      step="0.01"
                      value={externalPMP ?? Number(metrics.pAchatNetTTC.toFixed(4))}
                      onChange={(e) =>
                        onChangeExtraFields?.({ pmp: parseFloat(e.target.value) || 0 })
                      }
                      className="w-[85px] h-[22px] px-1.5 bg-white font-bold text-[11px] text-[#006400] text-right outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[#808080] text-[11px]">
                    <label className="flex items-center gap-1 cursor-pointer font-bold text-black">
                      <input
                        type="checkbox"
                        checked={externalGererStock ?? true}
                        onChange={(e) => onChangeExtraFields?.({ gererStock: e.target.checked })}
                        className="w-3.5 h-3.5 accent-black"
                      />
                      Gérer Stock
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer font-bold text-[#800000]">
                      <input
                        type="checkbox"
                        checked={Boolean(currentRecord.CodeSusp)}
                        onChange={(e) => updateField('CodeSusp', e.target.checked)}
                        className="w-3.5 h-3.5 accent-black"
                      />
                      Suspendu
                    </label>
                  </div>
                </div>
              )}

              {isCommerceMode && (
                <div className="flex flex-col items-center gap-1.5 min-w-[140px]">
                  <span className="font-bold text-[11px] text-[#000080] border-b border-[#808080] w-full text-center pb-0.5">
                    📱 POS, Mobile &amp; Photo
                  </span>
                  <div
                    onClick={onTriggerImageUpload}
                    className="w-[92px] h-[92px] bg-white flex flex-col items-center justify-center overflow-hidden cursor-pointer relative group"
                    style={sunkenInputStyle}
                    title="Cliquer pour charger ou modifier la photo de l'article"
                  >
                    {externalImageUrl ? (
                      <img
                        src={externalImageUrl}
                        alt={currentRecord.Article}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-[#808080] font-bold text-center px-1">
                        📷 Photo
                        <br />
                        (1:1)
                      </span>
                    )}
                  </div>
                  {onTriggerImageUpload && (
                    <button
                      type="button"
                      onClick={onTriggerImageUpload}
                      className="w-[92px] py-0.5 text-[10px] font-bold text-black"
                      style={raisedBtnStyle}
                    >
                      📂 Image...
                    </button>
                  )}
                  <label className="flex items-center gap-1 cursor-pointer font-bold text-[11px] text-[#006400] pt-0.5">
                    <input
                      type="checkbox"
                      checked={externalDisponibleMobile ?? true}
                      onChange={(e) =>
                        onChangeExtraFields?.({ disponibleMobile: e.target.checked })
                      }
                      className="w-3.5 h-3.5 accent-black"
                    />
                    POS / Mobile
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* ================================================================= */}
          {/* CADRE 1 : PRIX DE VENTE UNIFIÉ (COMMERCE UNIQUEMENT, SANS MARGES) */}
          {/* ================================================================= */}
          {isCommerceMode && (
            <>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="p-2.5 sm:p-3 w-full max-w-[830px]" style={etchedFrameStyle}>
                  {/* En-têtes des 4 tarifs */}
                  <div className="grid grid-cols-12 items-center mb-1.5">
                    <div className="col-span-3 font-bold text-[12px] text-black pl-2 flex items-center gap-2">
                      <span>Prix de vent :</span>
                      {onOpenTarifsModal && (
                        <button
                          type="button"
                          onClick={onOpenTarifsModal}
                          className="px-1.5 py-0.5 text-[10px] font-bold text-[#000080]"
                          style={raisedBtnStyle}
                          title="Ouvrir la grille F.Tarifs par catégorie client"
                        >
                          📋 F.Tarifs
                        </button>
                      )}
                    </div>
                    <div className="col-span-1" />
                    <div className="col-span-8 grid grid-cols-4 text-center font-bold text-[12px]">
                      <span style={{ color: '#0000ff' }}>Tarif secteur</span>
                      <span style={{ color: '#ff00ff' }}>Tarif Grossiste</span>
                      <span style={{ color: '#ff6600' }}>Tarif normal</span>
                      <span style={{ color: '#006400' }}>Tarif POS / Détail ⭐</span>
                    </div>
                  </div>

                  {/* Ligne 1 : vendu par unité + Commande: [PrixUnitaire] [PrixUnitaireG] [PrixUnitaireSpecial] [PrixPOS] */}
                  <div className="grid grid-cols-12 items-center mb-1.5">
                    <div className="col-span-2 pl-2 font-bold text-[12px] text-black">
                      vendu par unité:
                    </div>
                    <div className="col-span-2 text-right pr-2 font-bold text-[12px] text-black">
                      Commande:
                    </div>
                    <div className="col-span-8 grid grid-cols-4 gap-1.5">
                      {renderPriceBox('PrixUnitaire', 'text-black', 'w-full')}
                      {renderPriceBox('PrixUnitaireG', 'text-black', 'w-full')}
                      {renderPriceBox('PrixUnitaireSpecial', 'text-black', 'w-full')}
                      <input
                        type="text"
                        value={
                          editingPriceField === 'PrixPOS'
                            ? editingPriceBuffer
                            : formatDH4(Number(externalPrixPOS ?? currentRecord.PrixUnitaireSpecial) || 0)
                        }
                        onFocus={() => {
                          setEditingPriceField('PrixPOS');
                          setEditingPriceBuffer(
                            String(externalPrixPOS ?? currentRecord.PrixUnitaireSpecial)
                          );
                        }}
                        onChange={(e) => setEditingPriceBuffer(e.target.value)}
                        onBlur={() => {
                          const clean = parseFloat(
                            editingPriceBuffer.replace(/\s/g, '').replace('DH', '').replace(',', '.')
                          );
                          if (!isNaN(clean)) {
                            onChangeExtraFields?.({ prixPOS: clean });
                          }
                          setEditingPriceField(null);
                        }}
                        className="w-full h-[24px] px-1.5 bg-[#f0fff0] font-bold text-[12px] text-[#006400] text-right outline-none"
                        style={sunkenInputStyle}
                        title="Tarif Caisse POS / Détail"
                      />
                    </div>
                  </div>

                  {/* Ligne 2 : [Unitepack] + Bouton [Rendus:] + [PrixUnitaireRendus] [PrixUnitaireRendusG] [PrixUnitaireRendusSpecial] [Caisse] */}
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-2 pl-2 flex items-center gap-1">
                      <input
                        type="number"
                        value={currentRecord.Unitepack}
                        onChange={(e) => updateField('Unitepack', parseInt(e.target.value, 10) || 1)}
                        className="w-[95px] h-[24px] px-1.5 bg-white font-bold text-[12px] text-black text-right outline-none"
                        style={sunkenInputStyle}
                        title="Unité de vente / Pack"
                      />
                    </div>
                    <div className="col-span-2 pr-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleCopyCommandeToRendus}
                        className="w-[96px] h-[25px] font-bold text-[13px] text-black"
                        style={raisedBtnStyle}
                        title="Copier les prix Commande vers Rendus"
                      >
                        Rendus:
                      </button>
                    </div>
                    <div className="col-span-8 grid grid-cols-4 gap-1.5">
                      {renderPriceBox('PrixUnitaireRendus', 'text-black', 'w-full')}
                      {renderPriceBox('PrixUnitaireRendusG', 'text-black', 'w-full')}
                      {renderPriceBox('PrixUnitaireRendusSpecial', 'text-black', 'w-full')}
                      <div
                        className="w-full h-[24px] px-1.5 bg-[#e8e8e8] flex items-center justify-end font-bold text-[11px] text-[#333333]"
                        style={sunkenInputStyle}
                        title={`Prix Caisse = PrixUnitaire × UniteEmballage (${Math.max(1, currentRecord.UniteEmballage)} un.)`}
                      >
                        Caisse:{' '}
                        {formatDH4(
                          currentRecord.PrixUnitaire * Math.max(1, currentRecord.UniteEmballage)
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Indicateur commercial pur : % Écart Grossiste (sans coût ni marge d'achat) */}
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-[#333333]">Écart Grossiste</span>
                  <span
                    onClick={async () => {
                      const input = await salgesPrompt(
                        'Taux de remise Grossiste (%) par rapport au Tarif normal :',
                        String(metrics.ecartGrossistePct || 4.5)
                      );
                      if (input !== null) {
                        const pct = parseFloat(input.replace(',', '.'));
                        if (!isNaN(pct)) handleApplyGrossisteRate(pct);
                      }
                    }}
                    className="text-[18px] font-normal text-black cursor-pointer hover:underline"
                    title="Écart % entre Tarif normal et Tarif Grossiste (Cliquez pour ajuster)"
                  >
                    {formatPct2(metrics.ecartGrossistePct)}
                  </span>
                </div>
              </div>

              {/* LIGNE INFÉRIEURE COMMERCE : CASES À COCHER commande / change / Suspendu */}
              <div className="pt-2 pb-1 px-2 sm:px-12 flex flex-wrap items-center justify-between gap-2 max-w-[830px]">
                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="font-bold text-[12px] text-black">commande:</span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentRecord.affichcmd)}
                    onChange={(e) => updateField('affichcmd', e.target.checked)}
                    className="w-[16px] h-[16px] accent-black cursor-pointer"
                    style={sunkenInputStyle}
                  />
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="font-bold text-[12px] text-black">change:</span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentRecord.Promo)}
                    onChange={(e) => updateField('Promo', e.target.checked)}
                    className="w-[16px] h-[16px] accent-black cursor-pointer"
                    style={sunkenInputStyle}
                  />
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="font-bold text-[12px] text-black">Suspendu:</span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentRecord.CodeSusp)}
                    onChange={(e) => updateField('CodeSusp', e.target.checked)}
                    className="w-[16px] h-[16px] accent-black cursor-pointer"
                    style={sunkenInputStyle}
                  />
                </label>
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* CADRE 2 & 3 : PRIX D'ACHAT, TVA, REMISES, RISTOURNES & MARGES     */}
          {/* ================================================================= */}
          {isAchatsStockMode && (
            <>
              <div
                className="p-2.5 w-full max-w-[830px] flex flex-wrap items-center justify-between gap-2"
                style={etchedFrameStyle}
              >
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[12px] text-black pl-1">Prix d&apos;achat :</span>
                  <label className="font-bold text-[12px] text-black">HT:</label>
                  {renderPriceBox('PrixAchatHT', 'text-black', 'w-[125px]')}
                </div>

                {/* TauxTVA (fond jaune/noir) */}
                <div className="flex items-center gap-1.5">
                  <label className="font-bold text-[12px] text-black">TauxTVA</label>
                  <div
                    className="flex items-center h-[24px] px-1"
                    style={{
                      ...sunkenInputStyle,
                      backgroundColor: '#ffff99',
                    }}
                  >
                    <select
                      value={Number(currentRecord.TauxTVA).toFixed(2)}
                      onChange={(e) => updateField('TauxTVA', parseFloat(e.target.value) || 0)}
                      className="bg-black text-[#ffff99] font-bold text-[12px] px-1 h-[18px] outline-none cursor-pointer"
                    >
                      <option value="0.00">0,00%</option>
                      <option value="0.07">7,00%</option>
                      <option value="0.10">10,00%</option>
                      <option value="0.14">14,00%</option>
                      <option value="0.20">20,00%</option>
                    </select>
                  </div>
                </div>

                {/* TTC en rouge gras */}
                <div className="flex items-center gap-2 pr-2">
                  <label className="font-bold text-[12px] text-[#ff0000]">TTC:</label>
                  {renderPriceBox('PrixAchat', 'text-[#ff0000]', 'w-[135px]')}
                </div>

                {/* Prix Achat Caisse TTC indicatif */}
                <div className="flex items-center gap-1.5 pr-2 text-[11px] font-bold text-[#333333]">
                  <span>Achat Caisse:</span>
                  <span className="px-1.5 py-0.5 bg-[#e8e8e8]" style={sunkenInputStyle}>
                    {formatDH4(currentRecord.PrixAchat * Math.max(1, currentRecord.UniteEmballage))}
                  </span>
                </div>
              </div>

              <div className="p-2.5 sm:p-3 w-full max-w-[830px]" style={etchedFrameStyle}>
                <div className="grid grid-cols-12 gap-y-2 items-center">
                  {/* Ligne 1 : %remise (PRest1) -> montantRemise1 */}
                  <div className="col-span-2 text-right pr-3 font-bold text-[12px] text-black">
                    %remise:
                  </div>
                  <div className="col-span-3">
                    <input
                      type="text"
                      value={formatPct2(currentRecord.PRest1)}
                      onChange={(e) => {
                        const clean = parseFloat(e.target.value.replace('%', '').replace(',', '.'));
                        if (!isNaN(clean)) {
                          updateField('PRest1', clean > 1 ? clean / 100 : clean);
                        }
                      }}
                      className="w-[155px] h-[24px] px-1.5 bg-white font-normal text-[12px] text-black text-right outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>
                  <div className="col-span-2 text-right pr-4 font-normal text-[12px] text-black">
                    {formatNum4(metrics.montantRemise1)}
                  </div>
                  <div className="col-span-5 flex items-center justify-end gap-2 pr-4 text-[11px]">
                    <span className="font-bold text-[#0000ff]">Marge Secteur:</span>
                    <span className="font-bold text-black">
                      {formatPct2(metrics.margeSecteurPct)} ({formatNum4(currentRecord.PrixUnitaire - metrics.pAchatNetTTC)} DH)
                    </span>
                  </div>

                  {/* Ligne 2 : %promo s achat (PRest2 sur fond pêche #ffcc99) -> montantPromoAchat2 */}
                  <div className="col-span-2 text-right pr-3 font-bold text-[12px] text-black leading-tight">
                    %promo
                    <br />s achat:
                  </div>
                  <div className="col-span-3">
                    <select
                      value={Number(currentRecord.PRest2).toFixed(3)}
                      onChange={(e) => updateField('PRest2', parseFloat(e.target.value) || 0)}
                      className="w-[155px] h-[24px] px-1 font-bold text-[12px] text-[#0000ff] text-right outline-none"
                      style={{
                        ...sunkenInputStyle,
                        backgroundColor: '#ffcc99',
                      }}
                    >
                      {T01_PROMO_ACHAT_PRESETS.map((p) => (
                        <option key={p} value={p.toFixed(3)}>
                          {formatPct2(p)}
                        </option>
                      ))}
                      {!T01_PROMO_ACHAT_PRESETS.some(
                        (p) => p.toFixed(3) === Number(currentRecord.PRest2).toFixed(3)
                      ) && (
                        <option value={Number(currentRecord.PRest2).toFixed(3)}>
                          {formatPct2(currentRecord.PRest2)}
                        </option>
                      )}
                    </select>
                  </div>
                  <div className="col-span-2 text-right pr-4 font-normal text-[12px] text-black">
                    {formatNum4(metrics.montantPromoAchat2)}
                  </div>
                  <div className="col-span-5 flex items-center justify-end gap-2 pr-4 text-[11px]">
                    <span className="font-bold text-[#ff00ff]">Marge Grossiste:</span>
                    <span className="font-bold text-black">{formatPct2(metrics.margeGrossistePct)}</span>
                  </div>

                  {/* Ligne 3 : Rist HT | Rist TTC. */}
                  <div className="col-span-2" />
                  <div className="col-span-3 text-right pr-2 font-bold text-[12px] text-black">
                    Rist HT:
                  </div>
                  <div className="col-span-2 text-right pr-4 font-normal text-[12px] text-black">
                    {formatNum4(metrics.ristHT)}
                  </div>
                  <div className="col-span-5 flex items-center justify-end gap-2 pr-4">
                    <span className="font-bold text-[12px] text-black">Rist TTC.:</span>
                    <input
                      type="text"
                      readOnly
                      value={formatDH4(metrics.ristTTC)}
                      className="w-[155px] h-[24px] px-1.5 bg-white font-bold text-[12px] text-black text-center outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>

                  {/* Ligne 4 : PAchat Net HT | PAchat Net */}
                  <div className="col-span-2" />
                  <div className="col-span-3 text-right pr-2 font-bold text-[12px] text-black">
                    PAchat Net HT:
                  </div>
                  <div className="col-span-2 text-right pr-4 font-bold text-[12px] text-black">
                    {formatNum4(metrics.pAchatNetHT)}
                  </div>
                  <div className="col-span-5 flex items-center justify-end gap-6 pr-16">
                    <span className="font-bold text-[12px] text-black">PAchat Net:</span>
                    <span className="font-normal text-[12px] text-black">
                      {formatNum4(metrics.pAchatNetTTC)}
                    </span>
                  </div>
                </div>

                {/* Rappel non modifiable des tarifs de vente pour lecture des marges */}
                <div className="mt-2 pt-1.5 border-t border-[#808080] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#333333]">
                  <span>
                    <strong className="text-[#000080]">Réf. Tarifs Vente (gérés dans Commerce) :</strong>{' '}
                    Secteur {formatDH4(currentRecord.PrixUnitaire)} · Grossiste{' '}
                    {formatDH4(currentRecord.PrixUnitaireG)} · Normal{' '}
                    {formatDH4(currentRecord.PrixUnitaireSpecial)}
                  </span>
                  {onSwitchDomainScreen && (
                    <button
                      type="button"
                      onClick={onSwitchDomainScreen}
                      className="px-2 py-0.5 text-[10px] font-bold text-[#000080]"
                      style={raisedBtnStyle}
                    >
                      Modifier Tarifs Commerce ↗
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {statusBanner && (
            <div className="px-3 py-1 bg-[#ffffcc] border border-[#808080] text-[11px] font-bold text-[#000080]">
              ℹ️ {statusBanner}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 2 : GRILLE FEUILLE DE DONNÉES [T01 Articles] (28 COLONNES)     */}
      {/* =================================================================== */}
      {viewMode === 'grid' && (
        <div className="p-3 bg-[#c0c0c0] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[12px] text-black">Filtrer les Articles :</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="CodeArticle, Article, Famille, Catégorie, Code-barres..."
                className="w-[300px] h-[24px] px-2 bg-white text-[12px] text-black outline-none"
                style={sunkenInputStyle}
              />
            </div>
            <span className="text-[11px] font-bold text-[#000080]">
              Double-cliquez sur une ligne pour l&apos;ouvrir dans la fiche article
            </span>
          </div>

          <div className="max-h-[410px] overflow-auto bg-white" style={sunkenInputStyle}>
            <table className="w-full border-collapse text-[11px] whitespace-nowrap">
              <thead className="sticky top-0 bg-[#d4d0c8] text-black font-bold border-b border-[#808080]">
                <tr>
                  <th className="border border-[#808080] px-1.5 py-1 text-right">ord</th>
                  <th className="border border-[#808080] px-1.5 py-1 text-left">CodeArticle</th>
                  <th className="border border-[#808080] px-1.5 py-1 text-left">Article</th>
                  <th className="border border-[#808080] px-1.5 py-1 text-left">CodeFamille</th>
                  <th className="border border-[#808080] px-1.5 py-1 text-left">CodeCategorie</th>
                  {isCommerceMode && (
                    <>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">UniteEmb (Réf.)</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right text-[#0000ff]">
                        PrixUnitaire (Sect.)
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right text-[#ff00ff]">
                        PrixUnitaireG (Gros.)
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right text-[#ff6600]">
                        PrixUnitaireSpecial
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-left">codebare</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-center">cmd</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-center">Promo</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-center">Susp</th>
                    </>
                  )}
                  {isAchatsStockMode && (
                    <>
                      <th className="border border-[#808080] px-1.5 py-1 text-left">Fournisseur</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-left">CodeEmballage</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">UniteEmb</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">UniteVente</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">NbPal</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">PrixAchatHT</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">TauxTVA</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right text-[#ff0000]">
                        PrixAchat TTC
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">%remise</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">%promo</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right">Rist TTC</th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right font-bold">
                        PAchat Net HT
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-right text-[#0000ff]">
                        Marge Sect.
                      </th>
                      <th className="border border-[#808080] px-1.5 py-1 text-center">Susp</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredGrid.map((r) => {
                  const m = calculateT01ArticleMetrics(r);
                  const isSel = r.CodeArticle === currentRecord.CodeArticle;
                  return (
                    <tr
                      key={r.CodeArticle}
                      onClick={() => {
                        const idx = records.findIndex((x) => x.CodeArticle === r.CodeArticle);
                        if (idx >= 0) setCurrentIndex(idx);
                      }}
                      onDoubleClick={() => {
                        const idx = records.findIndex((x) => x.CodeArticle === r.CodeArticle);
                        if (idx >= 0) {
                          setCurrentIndex(idx);
                          setViewMode('form');
                        }
                      }}
                      className={`cursor-pointer ${
                        isSel
                          ? 'bg-[#000080] text-white font-bold'
                          : 'hover:bg-[#e6f2ff] text-black'
                      }`}
                    >
                      <td
                        className={`border border-[#d0d0d0] px-1.5 py-0.5 text-right ${
                          isSel ? '' : 'bg-[#ffffcc]'
                        }`}
                      >
                        {r.ord}
                      </td>
                      <td
                        className={`border border-[#d0d0d0] px-1.5 py-0.5 font-bold ${
                          isSel ? 'text-[#00ffff]' : 'bg-[#e0ffff] text-black'
                        }`}
                      >
                        {r.CodeArticle}
                      </td>
                      <td className="border border-[#d0d0d0] px-1.5 py-0.5">{r.Article}</td>
                      <td className="border border-[#d0d0d0] px-1.5 py-0.5">{r.CodeFamille}</td>
                      <td className="border border-[#d0d0d0] px-1.5 py-0.5">{r.CodeCategorie}</td>
                      {isCommerceMode && (
                        <>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {r.UniteEmballage}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatDH4(r.PrixUnitaire)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatDH4(r.PrixUnitaireG)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatDH4(r.PrixUnitaireSpecial)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 font-mono">
                            {r.codebare}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-center">
                            <input type="checkbox" readOnly checked={r.affichcmd} />
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-center">
                            <input type="checkbox" readOnly checked={r.Promo} />
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-center">
                            <input type="checkbox" readOnly checked={r.CodeSusp} />
                          </td>
                        </>
                      )}
                      {isAchatsStockMode && (
                        <>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5">{r.Codefournisseur}</td>
                          <td title={r.CodeEmballage} className="border border-[#d0d0d0] px-1.5 py-0.5 font-mono font-semibold">
                            {resolveEmballageDisplayAbbreviation(r.CodeEmballage, liveEmballages)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {r.UniteEmballage}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {r.UniteVente}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {r.NbCaissePallette}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatDH4(r.PrixAchatHT)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatPct2(r.TauxTVA)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right font-bold">
                            {formatDH4(r.PrixAchat)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatPct2(r.PRest1)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatPct2(r.PRest2)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatDH4(m.ristTTC)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right font-bold">
                            {formatNum4(m.pAchatNetHT)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-right">
                            {formatPct2(m.margeSecteurPct)}
                          </td>
                          <td className="border border-[#d0d0d0] px-1.5 py-0.5 text-center">
                            <input type="checkbox" readOnly checked={r.CodeSusp} />
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 3 : REQUÊTE SQL EXACTE MS ACCESS [T01 Articles]                */}
      {/* =================================================================== */}
      {viewMode === 'sql' && isAchatsStockMode && (
        <div className="p-4 bg-[#c0c0c0]">
          <h3 className="font-bold text-[12px] text-[#000080] mb-2">
            Structure officielle des champs — Référentiel Articles (28 colonnes) :
          </h3>
          <pre
            className="p-3 bg-white text-black font-mono text-[11px] overflow-x-auto whitespace-pre-wrap"
            style={sunkenInputStyle}
          >
{`SELECT CodeArticle, Article, CodeFamille, CodeEmballage, UniteEmballage, UniteVente, PrixUnitaireG, PrixUnitaire, PrixUnitaireRendus, PrixUnitaireRendusG, TauxTVA, CodeSusp, PrixAchat, Codefournisseur, CodeCategorie, PrixUnitaireSpecial, PrixUnitaireRendusSpecial, ord, PrixAchatHT, Promo, Unitepack, codebare, affichcmd, PRest1, PRest2, TauxResT, Naffichcmd, NbCaissePallette
FROM Articles;`}
          </pre>
        </div>
      )}

      {/* =================================================================== */}
      {/* BARRE DE NAVIGATION D'ENREGISTREMENTS MS ACCESS + ACTIONS           */}
      {/* =================================================================== */}
      <div
        className="px-4 py-1.5 flex flex-wrap items-center justify-between gap-2"
        style={{
          backgroundColor: '#c0c0c0',
          borderTop: '2px solid #808080',
        }}
      >
        <div className="flex items-center gap-1 text-[11px] text-black">
          <span className="font-bold mr-1">Enregistrement:</span>
          <button
            type="button"
            onClick={() => setCurrentIndex(0)}
            disabled={currentIndex <= 0}
            className="px-1.5 py-0.5 font-bold disabled:opacity-40"
            style={raisedBtnStyle}
          >
            |&lt;
          </button>
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex <= 0}
            className="px-1.5 py-0.5 font-bold disabled:opacity-40"
            style={raisedBtnStyle}
          >
            &lt;
          </button>
          <input
            type="number"
            min={1}
            max={records.length}
            value={currentIndex + 1}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v) && v >= 1 && v <= records.length) setCurrentIndex(v - 1);
            }}
            className="w-[46px] h-[20px] bg-white text-center font-bold text-[11px] outline-none"
            style={sunkenInputStyle}
          />
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(records.length - 1, i + 1))}
            disabled={currentIndex >= records.length - 1}
            className="px-1.5 py-0.5 font-bold disabled:opacity-40"
            style={raisedBtnStyle}
          >
            &gt;
          </button>
          <button
            type="button"
            onClick={() => setCurrentIndex(records.length - 1)}
            disabled={currentIndex >= records.length - 1}
            className="px-1.5 py-0.5 font-bold disabled:opacity-40"
            style={raisedBtnStyle}
          >
            &gt;|
          </button>
          {isAchatsStockMode && (
            <button
              type="button"
              onClick={handleAddNew}
              className="px-1.5 py-0.5 font-bold text-[#000080]"
              style={raisedBtnStyle}
              title="Nouvel article (>*)"
            >
              &gt;*
            </button>
          )}
          <span className="ml-1 font-bold">sur {records.length}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {isAchatsStockMode && (
            <>
              <button
                type="button"
                onClick={handleAddNew}
                className="px-3 py-0.5 text-[11px] font-bold text-black"
                style={raisedBtnStyle}
              >
                Ajouter Article
              </button>
              <button
                type="button"
                onClick={handleDeleteCurrent}
                className="px-3 py-0.5 text-[11px] font-bold text-[#800000]"
                style={raisedBtnStyle}
              >
                Supprimer
              </button>
            </>
          )}
          {isCommerceMode && onSwitchDomainScreen && (
            <button
              type="button"
              onClick={onSwitchDomainScreen}
              className="px-2.5 py-0.5 text-[11px] font-bold text-[#000080]"
              style={raisedBtnStyle}
              title="L'ajout et la suppression des articles sont gérés dans Achats & Stock"
            >
              📦 Créer / Supprimer dans Achats &amp; Stock ↗
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const idx = records.findIndex((r) => r.CodeArticle === 'C1601');
              if (idx >= 0) setCurrentIndex(idx);
            }}
            className="px-2.5 py-0.5 text-[11px] font-bold text-[#000080]"
            style={raisedBtnStyle}
            title="Afficher la fiche C1601 CREME FRAICHE CL 200G"
          >
            🎯 Fiche C1601 (Crème Fraîche)
          </button>
        </div>
      </div>
    </div>
  );
}

