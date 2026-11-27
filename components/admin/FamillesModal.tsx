'use client';

import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { salgesConfirm } from '@/lib/ui-dialogs';
import {
  T00FamilleRecord,
  SEED_T00_FAMILLES,
  T00_EMBALLAGE_OPTIONS,
  loadT00FamillesFromStorage,
  saveT00FamillesToStorage,
  formatPrixUnitaireAccess,
  formatTauxComisAccess,
  formatTauxTVAAccess,
} from '@/lib/msAccessFamillesEngine';
import { useLiveEmballages, mergeStringOptions } from '@/lib/use-live-master-data';
import { resolveEmballageDisplayAbbreviation } from '@/lib/user-emballages';

export interface FamilleItem {
  id: string;
  nom: string;
  image?: string;
  codeFamille?: string;
  codeEmballage?: string;
  prixUnitaire?: number;
  uniteEmballage?: number;
  tauxTVA?: number;
  tauxComis?: number;
  htttc?: 'TTC' | 'HT';
  ordF?: number;
  codeSusp?: boolean;
}

export const DEFAULT_FAMILLES: FamilleItem[] = SEED_T00_FAMILLES.map((f) => ({
  id: f.CodeFamille,
  nom: f.Famille,
  codeFamille: f.CodeFamille,
  codeEmballage: f.CodeEmballage,
  prixUnitaire: f.PrixUnitaire,
  uniteEmballage: f.UNITé_embalaga,
  tauxTVA: f.TauxTVA,
  tauxComis: f.TauxComis,
  htttc: f.HTTTC,
  ordF: f.ordF,
  codeSusp: f.CodeSusp,
}));

interface FamillesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFamille?: (familleNom: string, record?: T00FamilleRecord) => void;
  onFamillesUpdated?: (familles: FamilleItem[]) => void;
  initialCodeFamille?: string;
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

export default function FamillesModal({
  isOpen,
  onClose,
  onSelectFamille,
  onFamillesUpdated,
  initialCodeFamille = 'C1286',
}: FamillesModalProps) {
  const [records, setRecords] = useState<T00FamilleRecord[]>(SEED_T00_FAMILLES);
  const [currentIndex, setCurrentIndex] = useState<number>(SEED_T00_FAMILLES.length - 1); // Par défaut sur C1286 (ordF = 48)
  const [rechercheValue, setRechercheValue] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [viewMode, setViewMode] = useState<'form' | 'grid' | 'previsions' | 'sql'>('form');
  const [isEditingPrix, setIsEditingPrix] = useState(false);
  const [isEditingComis, setIsEditingComis] = useState(false);
  const [isEditingTVA, setIsEditingTVA] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const liveEmballages = useLiveEmballages(false);
  const emballageCodeOptions = useMemo(
    () =>
      mergeStringOptions(
        T00_EMBALLAGE_OPTIONS.map((e) => e.code),
        liveEmballages.filter((e) => e.active !== false).map((e) => e.nom || e.code)
      ),
    [liveEmballages]
  );

  useEffect(() => {
    const loaded = loadT00FamillesFromStorage();
    setRecords(loaded);
    const targetIdx = loaded.findIndex((r) => r.CodeFamille === initialCodeFamille);
    if (targetIdx >= 0) {
      setCurrentIndex(targetIdx);
    } else if (loaded.length > 0) {
      setCurrentIndex(loaded.length - 1);
    }
  }, [initialCodeFamille, isOpen]);

  const sortedByOrdF = useMemo(() => {
    return [...records].sort((a, b) => (a.ordF || 0) - (b.ordF || 0));
  }, [records]);

  const currentRecord: T00FamilleRecord = useMemo(() => {
    return (
      records[currentIndex] ||
      records[records.length - 1] || {
        CodeFamille: 'C1286',
        Famille: 'DANONE MAX  440G',
        CodeEmballage: 'Casier Tetra',
        PrixUnitaire: 5.2,
        HTTTC: 'TTC',
        TauxTVA: 0.2,
        TauxComis: 0.017,
        Prevision01: 0,
        Prevision02: 0,
        Prevision03: 0,
        Prevision04: 0,
        Prevision05: 0,
        Prevision06: 0,
        Prevision07: 0,
        Prevision08: 0,
        Prevision09: 0,
        Prevision10: 0,
        Prevision11: 0,
        Prevision12: 0,
        UNITé_embalaga: 24,
        ordF: 48,
        CodeSusp: false,
      }
    );
  }, [records, currentIndex]);

  if (!isOpen) return null;

  const syncRecords = (updated: T00FamilleRecord[]) => {
    setRecords(updated);
    saveT00FamillesToStorage(updated);
    if (onFamillesUpdated) {
      onFamillesUpdated(
        updated.map((f) => ({
          id: f.CodeFamille,
          nom: f.Famille,
          codeFamille: f.CodeFamille,
          codeEmballage: f.CodeEmballage,
          prixUnitaire: f.PrixUnitaire,
          uniteEmballage: f.UNITé_embalaga,
          tauxTVA: f.TauxTVA,
          tauxComis: f.TauxComis,
          htttc: f.HTTTC,
          ordF: f.ordF,
          codeSusp: f.CodeSusp,
        }))
      );
    }
  };

  const updateCurrentField = <K extends keyof T00FamilleRecord>(field: K, value: T00FamilleRecord[K]) => {
    const next = [...records];
    if (!next[currentIndex]) return;
    const updatedItem = { ...next[currentIndex], [field]: value };

    // Si on change l'emballage, proposer automatiquement UNITé_embalaga correspondant si non défini
    if (field === 'CodeEmballage') {
      const matchEmb = T00_EMBALLAGE_OPTIONS.find((e) => e.code === value);
      if (matchEmb && (!updatedItem.UNITé_embalaga || updatedItem.UNITé_embalaga <= 1)) {
        updatedItem.UNITé_embalaga = matchEmb.uniteDefault;
      }
    }

    next[currentIndex] = updatedItem;
    syncRecords(next);
  };

  const handleAddNew = () => {
    const maxOrd = records.reduce((max, r) => Math.max(max, Number(r.ordF) || 0), 0);
    const nextOrd = maxOrd + 1;
    const newRec: T00FamilleRecord = {
      CodeFamille: `C${1300 + nextOrd}`,
      Famille: 'NOUVELLE FAMILLE DANONE',
      CodeEmballage: 'Casier Tetra',
      PrixUnitaire: 5.2,
      HTTTC: 'TTC',
      TauxTVA: 0.2,
      TauxComis: 0.017,
      Prevision01: 0,
      Prevision02: 0,
      Prevision03: 0,
      Prevision04: 0,
      Prevision05: 0,
      Prevision06: 0,
      Prevision07: 0,
      Prevision08: 0,
      Prevision09: 0,
      Prevision10: 0,
      Prevision11: 0,
      Prevision12: 0,
      UNITé_embalaga: 24,
      ordF: nextOrd,
      CodeSusp: false,
    };
    const next = [...records, newRec];
    syncRecords(next);
    setCurrentIndex(next.length - 1);
    setViewMode('form');
    setStatusMsg(`Nouvelle fiche créée (CodeFamille: ${newRec.CodeFamille}, ordF: ${newRec.ordF})`);
  };

  const handleDeleteCurrent = async () => {
    if (records.length <= 1) return;
    const target = records[currentIndex];
    if (!(await salgesConfirm(`Supprimer la famille [${target.CodeFamille}] ${target.Famille} ?`, { variant: 'danger' }))) return;
    const next = records.filter((_, idx) => idx !== currentIndex);
    syncRecords(next);
    setCurrentIndex(Math.max(0, currentIndex - 1));
    setStatusMsg(`Famille ${target.CodeFamille} supprimée.`);
  };

  const handleResetDefault = () => {
    syncRecords(SEED_T00_FAMILLES);
    setCurrentIndex(SEED_T00_FAMILLES.length - 1);
    setStatusMsg('Référentiel Familles réinitialisé avec les 48 familles officielles Danone Nador.');
  };

  const handleExportExcel = () => {
    const rows = sortedByOrdF.map((r) => ({
      ordF: r.ordF,
      CodeFamille: r.CodeFamille,
      Famille: r.Famille,
      CodeEmballage: r.CodeEmballage,
      UNITé_embalaga: r.UNITé_embalaga,
      PrixUnitaire: r.PrixUnitaire,
      HTTTC: r.HTTTC,
      TauxTVA: r.TauxTVA,
      TauxComis: r.TauxComis,
      CodeSusp: r.CodeSusp ? -1 : 0,
      Prevision01: r.Prevision01,
      Prevision02: r.Prevision02,
      Prevision03: r.Prevision03,
      Prevision04: r.Prevision04,
      Prevision05: r.Prevision05,
      Prevision06: r.Prevision06,
      Prevision07: r.Prevision07,
      Prevision08: r.Prevision08,
      Prevision09: r.Prevision09,
      Prevision10: r.Prevision10,
      Prevision11: r.Prevision11,
      Prevision12: r.Prevision12,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Familles');
    XLSX.writeFile(wb, 'Familles_Articles_SALGES.xlsx');
  };

  const filteredGridRecords = sortedByOrdF.filter((r) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      r.CodeFamille.toLowerCase().includes(q) ||
      r.Famille.toLowerCase().includes(q) ||
      r.CodeEmballage.toLowerCase().includes(q) ||
      String(r.ordF).includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-2 select-none"
      style={{ fontFamily: 'Tahoma, "MS Sans Serif", sans-serif' }}
    >
      {/* FENÊTRE MS ACCESS [Famille] (T00 Familles) */}
      <div
        className="w-full max-w-[780px] flex flex-col shadow-2xl overflow-hidden"
        style={{
          backgroundColor: '#c0c0c0',
          borderTop: '2px solid #ffffff',
          borderLeft: '2px solid #ffffff',
          borderRight: '2px solid #404040',
          borderBottom: '2px solid #404040',
        }}
      >
        {/* BARRE DE TITRE WINDOWS / MS ACCESS */}
        <div
          className="flex items-center justify-between px-2 py-1 text-white"
          style={{
            background: 'linear-gradient(90deg, #000080 0%, #1084d0 100%)',
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-[13px]">🔑</span>
            <span className="font-bold text-[12px] tracking-wide">
              Familles d&apos;Articles — Référentiel Commercial
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'form' ? 'grid' : 'form')}
              className="px-2 py-0.5 text-[11px] font-bold text-black"
              style={raisedBtnStyle}
              title="Basculer entre Vue Fiche et Vue Grille"
            >
              {viewMode === 'form' ? '📋 Mode Grille' : '🪟 Mode Fiche'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-5 flex items-center justify-center text-black font-bold text-[12px] leading-none"
              style={raisedBtnStyle}
              title="Fermer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* =================================================================== */}
        {/* EN-TÊTE BLEU ROI MS ACCESS (#0000FF) - IDENTIQUE À LA CAPTURE       */}
        {/* =================================================================== */}
        <div
          className="relative w-full px-4 pt-2 pb-5"
          style={{
            backgroundColor: '#0000ff',
            borderBottom: '2px solid #808080',
          }}
        >
          {/* Ligne supérieure : "Famille" à gauche, "Nombre de Fic" à droite */}
          <div className="flex items-start justify-between">
            <h2
              className="text-white font-bold tracking-normal leading-none"
              style={{ fontSize: '21px', fontFamily: 'Tahoma, Arial, sans-serif' }}
            >
              Famille
            </h2>
            <div className="flex items-center gap-1.5 text-white text-[13px] font-normal">
              <span>Nombre de Fic</span>
              <span
                className="px-1.5 py-0.5 bg-[#0000aa] text-[#00ffff] font-bold text-[12px] border border-white/40"
                title="Nombre total de fiches familles"
              >
                {records.length}
              </span>
            </div>
          </div>

          {/* Zone centrale : "Recherche [ ComboBox ]" */}
          <div className="mt-3 flex items-center justify-center gap-3">
            <label className="text-white font-bold text-[13px]">Recherche</label>
            <div className="relative w-[340px]">
              <select
                value={rechercheValue}
                onChange={(e) => {
                  const code = e.target.value;
                  setRechercheValue(code);
                  if (!code) return;
                  const idx = records.findIndex((r) => r.CodeFamille === code);
                  if (idx >= 0) {
                    setCurrentIndex(idx);
                    setViewMode('form');
                  }
                }}
                className="w-full h-[24px] bg-white text-black text-[12px] font-bold px-1.5 outline-none"
                style={sunkenInputStyle}
              >
                <option value="">
                  {currentRecord.CodeFamille} — {currentRecord.Famille} (ordF: {currentRecord.ordF})
                </option>
                {sortedByOrdF.map((r) => (
                  <option key={r.CodeFamille} value={r.CodeFamille}>
                    {r.CodeFamille} | {r.Famille} [ordF: {r.ordF}] — {formatPrixUnitaireAccess(r.PrixUnitaire)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* BARRE D'ONGLETS SECONDAIRE (Formulaire / Prévisions 01..12 / Feuille T00 Familles / SQL) */}
        <div
          className="flex items-center justify-between px-3 py-1 bg-[#d4d0c8] border-b border-[#808080] text-[11px]"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode('form')}
              className={`px-2.5 py-1 font-bold ${
                viewMode === 'form' ? 'bg-[#000080] text-white' : 'text-black'
              }`}
              style={viewMode === 'form' ? undefined : raisedBtnStyle}
            >
              1. Fiche Famille
            </button>
            <button
              type="button"
              onClick={() => setViewMode('previsions')}
              className={`px-2.5 py-1 font-bold ${
                viewMode === 'previsions' ? 'bg-[#000080] text-white' : 'text-black'
              }`}
              style={viewMode === 'previsions' ? undefined : raisedBtnStyle}
            >
              2. Prévisions 01..12 &amp; Unité Emballage
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 font-bold ${
                viewMode === 'grid' ? 'bg-[#000080] text-white' : 'text-black'
              }`}
              style={viewMode === 'grid' ? undefined : raisedBtnStyle}
            >
              3. Liste Familles ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sql')}
              className={`px-2.5 py-1 font-bold ${
                viewMode === 'sql' ? 'bg-[#000080] text-white' : 'text-black'
              }`}
              style={viewMode === 'sql' ? undefined : raisedBtnStyle}
            >
              4. Structure &amp; Colonnes
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2 py-0.5 font-bold text-[#006400]"
            style={raisedBtnStyle}
          >
            📥 Excel Familles
          </button>
        </div>

        {/* =================================================================== */}
        {/* CORPS DU FORMULAIRE GRIS CLASSIQUE MS ACCESS (#C0C0C0)              */}
        {/* =================================================================== */}
        {viewMode === 'form' && (
          <div
            className="px-10 py-6 flex flex-col justify-between min-h-[420px]"
            style={{ backgroundColor: '#c0c0c0' }}
          >
            <div className="space-y-2.5 max-w-[650px]">
              {/* LIGNE 1 : Code Famille (fond Cyan #00ffff) + ordF + Bouton Liste (📜) */}
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                    Code Famille:
                  </label>
                  <input
                    type="text"
                    value={currentRecord.CodeFamille}
                    onChange={(e) => updateCurrentField('CodeFamille', e.target.value.toUpperCase())}
                    className="w-[155px] h-[25px] px-1.5 font-bold text-[13px] text-black outline-none"
                    style={{
                      ...sunkenInputStyle,
                      backgroundColor: '#00ffff', // Cyan exact de la capture MS Access
                    }}
                  />
                </div>

                {/* ordF + bouton icône parchemin/liste à droite */}
                <div className="flex items-center">
                  <label className="pr-3 font-bold text-[13px] text-black">ordF:</label>
                  <input
                    type="number"
                    value={currentRecord.ordF}
                    onChange={(e) => updateCurrentField('ordF', parseInt(e.target.value, 10) || 0)}
                    className="w-[155px] h-[25px] px-1.5 bg-white font-normal text-[13px] text-black text-right outline-none"
                    style={sunkenInputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="Afficher la liste des Familles triée par ordF"
                    className="ml-0.5 w-[24px] h-[25px] flex items-center justify-center text-[13px]"
                    style={raisedBtnStyle}
                  >
                    📜
                  </button>
                </div>
              </div>

              {/* LIGNE 2 : Famille */}
              <div className="flex items-center">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  Famille:
                </label>
                <input
                  type="text"
                  value={currentRecord.Famille}
                  onChange={(e) => updateCurrentField('Famille', e.target.value)}
                  className="flex-1 h-[25px] px-1.5 bg-white font-bold text-[13px] text-black outline-none"
                  style={sunkenInputStyle}
                />
              </div>

              {/* LIGNE 3 : Emballage (CodeEmballage) + UNITé_embalaga */}
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <label className="w-[125px] text-right pr-3 font-normal text-[13px] text-black">
                    Emballage
                  </label>
                  <select
                    value={currentRecord.CodeEmballage}
                    onChange={(e) => updateCurrentField('CodeEmballage', e.target.value)}
                    className="w-[270px] h-[25px] px-1 bg-white font-bold text-[13px] text-black outline-none"
                    style={sunkenInputStyle}
                  >
                    {emballageCodeOptions.map((code) => {
                      const abbr = resolveEmballageDisplayAbbreviation(code, liveEmballages);
                      return (
                        <option key={code} value={code}>
                          {abbr && abbr.toUpperCase() !== code.toUpperCase() ? `${abbr} (${code})` : abbr}
                        </option>
                      );
                    })}
                    {!emballageCodeOptions.includes(currentRecord.CodeEmballage) && currentRecord.CodeEmballage && (
                      <option value={currentRecord.CodeEmballage}>
                        {resolveEmballageDisplayAbbreviation(currentRecord.CodeEmballage, liveEmballages)}
                      </option>
                    )}
                  </select>
                </div>

                {/* Champ UNITé_embalaga issu de SELECT [T00 Familles].UNITé_embalaga */}
                <div className="flex items-center" title="Unité de colisage / emballage par défaut">
                  <label className="pr-2 font-bold text-[12px] text-[#333333]">
                    UNITé_embalaga:
                  </label>
                  <input
                    type="number"
                    value={currentRecord.UNITé_embalaga}
                    onChange={(e) =>
                      updateCurrentField('UNITé_embalaga', parseInt(e.target.value, 10) || 1)
                    }
                    className="w-[75px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none"
                    style={sunkenInputStyle}
                  />
                </div>
              </div>

              {/* LIGNE 4 : Prix Unitaire (ex: 5,20 DH) */}
              <div className="flex items-center">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  Prix Unitaire:
                </label>
                {isEditingPrix ? (
                  <input
                    type="number"
                    step="0.01"
                    autoFocus
                    value={currentRecord.PrixUnitaire}
                    onBlur={() => setIsEditingPrix(false)}
                    onChange={(e) =>
                      updateCurrentField('PrixUnitaire', parseFloat(e.target.value) || 0)
                    }
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none"
                    style={sunkenInputStyle}
                  />
                ) : (
                  <input
                    type="text"
                    readOnly
                    onFocus={() => setIsEditingPrix(true)}
                    onClick={() => setIsEditingPrix(true)}
                    value={formatPrixUnitaireAccess(currentRecord.PrixUnitaire)}
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none cursor-text"
                    style={sunkenInputStyle}
                  />
                )}
              </div>

              {/* LIGNE 5 : TauxComis (ex: 0,017000) */}
              <div className="flex items-center">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  TauxComis:
                </label>
                {isEditingComis ? (
                  <input
                    type="number"
                    step="0.0001"
                    autoFocus
                    value={currentRecord.TauxComis}
                    onBlur={() => setIsEditingComis(false)}
                    onChange={(e) =>
                      updateCurrentField('TauxComis', parseFloat(e.target.value) || 0)
                    }
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none"
                    style={sunkenInputStyle}
                  />
                ) : (
                  <input
                    type="text"
                    readOnly
                    onFocus={() => setIsEditingComis(true)}
                    onClick={() => setIsEditingComis(true)}
                    value={formatTauxComisAccess(currentRecord.TauxComis)}
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none cursor-text"
                    style={sunkenInputStyle}
                  />
                )}
              </div>

              {/* LIGNE 6 : HT ou TTC (HTTTC) */}
              <div className="flex items-center">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  HT ou TTC:
                </label>
                <select
                  value={currentRecord.HTTTC}
                  onChange={(e) => updateCurrentField('HTTTC', e.target.value as 'TTC' | 'HT')}
                  className="w-[155px] h-[25px] px-1 bg-white font-bold text-[13px] text-black outline-none"
                  style={sunkenInputStyle}
                >
                  <option value="TTC">TTC</option>
                  <option value="HT">HT</option>
                </select>
              </div>

              {/* LIGNE 7 : Taux TVA (ex: 20,00%) */}
              <div className="flex items-center">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  Taux TVA:
                </label>
                {isEditingTVA ? (
                  <input
                    type="number"
                    step="0.01"
                    autoFocus
                    value={
                      currentRecord.TauxTVA <= 1
                        ? Number((currentRecord.TauxTVA * 100).toFixed(2))
                        : currentRecord.TauxTVA
                    }
                    onBlur={() => setIsEditingTVA(false)}
                    onChange={(e) => {
                      const raw = parseFloat(e.target.value) || 0;
                      updateCurrentField('TauxTVA', raw > 1 ? raw / 100 : raw);
                    }}
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none"
                    style={sunkenInputStyle}
                  />
                ) : (
                  <input
                    type="text"
                    readOnly
                    onFocus={() => setIsEditingTVA(true)}
                    onClick={() => setIsEditingTVA(true)}
                    value={formatTauxTVAAccess(currentRecord.TauxTVA)}
                    className="w-[155px] h-[25px] px-1.5 bg-white font-bold text-[13px] text-black text-right outline-none cursor-text"
                    style={sunkenInputStyle}
                  />
                )}
              </div>

              {/* LIGNE 8 : Susp (CodeSusp) */}
              <div className="flex items-center pt-0.5">
                <label className="w-[125px] text-right pr-3 font-bold text-[13px] text-black">
                  Susp:
                </label>
                <input
                  type="checkbox"
                  checked={Boolean(currentRecord.CodeSusp)}
                  onChange={(e) => updateCurrentField('CodeSusp', e.target.checked)}
                  className="w-[16px] h-[16px] accent-[#000080] cursor-pointer"
                  style={sunkenInputStyle}
                />
                {currentRecord.CodeSusp && (
                  <span className="ml-3 px-2 py-0.5 bg-red-700 text-white font-bold text-[11px]">
                    FAMILLE SUSPENDUE (CodeSusp = -1)
                  </span>
                )}
              </div>
            </div>

            {statusMsg && (
              <div className="mt-4 px-3 py-1 bg-[#ffffcc] border border-[#808080] text-[11px] font-bold text-[#000080]">
                ℹ️ {statusMsg}
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* ONGLET 2 : PRÉVISIONS MENSUELLES (Prevision01 .. Prevision12)       */}
        {/* =================================================================== */}
        {viewMode === 'previsions' && (
          <div className="p-5 bg-[#c0c0c0] min-h-[420px]">
            <div className="mb-3 flex items-center justify-between border-b border-[#808080] pb-2">
              <div>
                <h3 className="font-bold text-[13px] text-[#000080]">
                  Prévisions Mensuelles — {currentRecord.CodeFamille} :{' '}
                  {currentRecord.Famille}
                </h3>
                <p className="text-[11px] text-[#333333]">
                  Champs de prévision : <code>Prevision01</code> à <code>Prevision12</code> &amp;{' '}
                  <code>Unité Emballage</code>
                </p>
              </div>
              <div className="text-[12px] font-bold text-black">
                UNITé_embalaga :{' '}
                <input
                  type="number"
                  value={currentRecord.UNITé_embalaga}
                  onChange={(e) =>
                    updateCurrentField('UNITé_embalaga', parseInt(e.target.value, 10) || 1)
                  }
                  className="w-[70px] h-[24px] px-1.5 bg-white text-right font-bold"
                  style={sunkenInputStyle}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['Prevision01', '01 - Janvier'],
                  ['Prevision02', '02 - Février'],
                  ['Prevision03', '03 - Mars'],
                  ['Prevision04', '04 - Avril'],
                  ['Prevision05', '05 - Mai'],
                  ['Prevision06', '06 - Juin'],
                  ['Prevision07', '07 - Juillet'],
                  ['Prevision08', '08 - Août'],
                  ['Prevision09', '09 - Septembre'],
                  ['Prevision10', '10 - Octobre'],
                  ['Prevision11', '11 - Novembre'],
                  ['Prevision12', '12 - Décembre'],
                ] as [keyof T00FamilleRecord, string][]
              ).map(([fieldKey, label]) => (
                <div
                  key={fieldKey}
                  className="flex items-center justify-between p-2 bg-[#d4d0c8] border border-[#808080]"
                >
                  <label className="font-bold text-[11px] text-black">{label} :</label>
                  <input
                    type="number"
                    value={Number(currentRecord[fieldKey] || 0)}
                    onChange={(e) =>
                      updateCurrentField(fieldKey, parseFloat(e.target.value) || 0)
                    }
                    className="w-[95px] h-[23px] px-1.5 bg-white font-bold text-[12px] text-right text-black outline-none"
                    style={sunkenInputStyle}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* ONGLET 3 : FEUILLE DE DONNÉES [T00 Familles] TRIÉE PAR ordF         */}
        {/* =================================================================== */}
        {viewMode === 'grid' && (
          <div className="p-3 bg-[#c0c0c0] min-h-[420px] flex flex-col">
            <div className="flex items-center justify-between mb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[12px] text-black">Filtrer les Familles :</span>
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="CodeFamille, Famille, Emballage, ordF..."
                  className="w-[260px] h-[24px] px-2 bg-white text-[12px] text-black outline-none"
                  style={sunkenInputStyle}
                />
              </div>
              <span className="text-[11px] font-bold text-[#000080]">
                Double-cliquez sur une ligne pour l&apos;ouvrir dans le formulaire [Famille]
              </span>
            </div>

            <div
              className="flex-1 max-h-[340px] overflow-auto bg-white"
              style={sunkenInputStyle}
            >
              <table className="w-full border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#d4d0c8] text-black font-bold border-b border-[#808080]">
                  <tr>
                    <th className="border border-[#808080] px-2 py-1 text-right">ordF</th>
                    <th className="border border-[#808080] px-2 py-1 text-left">CodeFamille</th>
                    <th className="border border-[#808080] px-2 py-1 text-left">Famille</th>
                    <th className="border border-[#808080] px-2 py-1 text-left">CodeEmballage</th>
                    <th className="border border-[#808080] px-2 py-1 text-right">UNITé_emb</th>
                    <th className="border border-[#808080] px-2 py-1 text-right">PrixUnitaire</th>
                    <th className="border border-[#808080] px-2 py-1 text-center">HTTTC</th>
                    <th className="border border-[#808080] px-2 py-1 text-right">TauxTVA</th>
                    <th className="border border-[#808080] px-2 py-1 text-right">TauxComis</th>
                    <th className="border border-[#808080] px-2 py-1 text-center">CodeSusp</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGridRecords.map((rec) => {
                    const isSelected = rec.CodeFamille === currentRecord.CodeFamille;
                    return (
                      <tr
                        key={rec.CodeFamille}
                        onClick={() => {
                          const realIdx = records.findIndex(
                            (r) => r.CodeFamille === rec.CodeFamille
                          );
                          if (realIdx >= 0) setCurrentIndex(realIdx);
                        }}
                        onDoubleClick={() => {
                          const realIdx = records.findIndex(
                            (r) => r.CodeFamille === rec.CodeFamille
                          );
                          if (realIdx >= 0) {
                            setCurrentIndex(realIdx);
                            setViewMode('form');
                          }
                        }}
                        className={`cursor-pointer ${
                          isSelected
                            ? 'bg-[#000080] text-white font-bold'
                            : 'hover:bg-[#e6f2ff] text-black'
                        }`}
                      >
                        <td className="border border-[#d0d0d0] px-2 py-1 text-right">{rec.ordF}</td>
                        <td
                          className={`border border-[#d0d0d0] px-2 py-1 font-bold ${
                            isSelected ? 'text-[#00ffff]' : 'bg-[#e0ffff] text-black'
                          }`}
                        >
                          {rec.CodeFamille}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1">{rec.Famille}</td>
                        <td title={rec.CodeEmballage} className="border border-[#d0d0d0] px-2 py-1 font-mono font-semibold">
                          {resolveEmballageDisplayAbbreviation(rec.CodeEmballage, liveEmballages)}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-right">
                          {rec.UNITé_embalaga}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-right font-bold">
                          {formatPrixUnitaireAccess(rec.PrixUnitaire)}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-center">
                          {rec.HTTTC}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-right">
                          {formatTauxTVAAccess(rec.TauxTVA)}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-right">
                          {formatTauxComisAccess(rec.TauxComis)}
                        </td>
                        <td className="border border-[#d0d0d0] px-2 py-1 text-center">
                          <input type="checkbox" readOnly checked={rec.CodeSusp} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* ONGLET 4 : REQUÊTE SQL EXACTE MS ACCESS [T00 Familles]              */}
        {/* =================================================================== */}
        {viewMode === 'sql' && (
          <div className="p-4 bg-[#c0c0c0] min-h-[420px]">
            <h3 className="font-bold text-[12px] text-[#000080] mb-2">
              Structure officielle des champs — Référentiel Familles (22 colonnes) :
            </h3>
            <pre
              className="p-3 bg-white text-black font-mono text-[11px] overflow-x-auto whitespace-pre-wrap"
              style={sunkenInputStyle}
            >
{`SELECT CodeFamille, Famille, CodeEmballage, PrixUnitaire, HTTTC, TauxTVA, TauxComis, Prevision01, Prevision02, Prevision03, Prevision04, Prevision05, Prevision06, Prevision07, Prevision08, Prevision09, Prevision10, Prevision11, Prevision12, UniteEmballage, ordF, CodeSusp
FROM Familles;`}
            </pre>
          </div>
        )}

        {/* =================================================================== */}
        {/* PIED DE FORMULAIRE MS ACCESS (Barre grise inférieure + Navigation)  */}
        {/* =================================================================== */}
        <div
          className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: '#c0c0c0',
            borderTop: '2px solid #808080',
          }}
        >
          {/* Sélecteur d'enregistrement MS Access : Enr: |< < [ 48 ] > >| >* sur 48 */}
          <div className="flex items-center gap-1 text-[11px] text-black">
            <span className="font-bold mr-1">Enr:</span>
            <button
              type="button"
              onClick={() => setCurrentIndex(0)}
              disabled={currentIndex <= 0}
              className="px-1.5 py-0.5 font-bold disabled:opacity-40"
              style={raisedBtnStyle}
              title="Premier enregistrement"
            >
              |&lt;
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex <= 0}
              className="px-1.5 py-0.5 font-bold disabled:opacity-40"
              style={raisedBtnStyle}
              title="Enregistrement précédent"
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
                if (!isNaN(v) && v >= 1 && v <= records.length) {
                  setCurrentIndex(v - 1);
                }
              }}
              className="w-[46px] h-[21px] bg-white text-center font-bold text-[11px] outline-none"
              style={sunkenInputStyle}
            />
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(records.length - 1, i + 1))}
              disabled={currentIndex >= records.length - 1}
              className="px-1.5 py-0.5 font-bold disabled:opacity-40"
              style={raisedBtnStyle}
              title="Enregistrement suivant"
            >
              &gt;
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex(records.length - 1)}
              disabled={currentIndex >= records.length - 1}
              className="px-1.5 py-0.5 font-bold disabled:opacity-40"
              style={raisedBtnStyle}
              title="Dernier enregistrement"
            >
              &gt;|
            </button>
            <button
              type="button"
              onClick={handleAddNew}
              className="px-1.5 py-0.5 font-bold text-[#000080]"
              style={raisedBtnStyle}
              title="Nouvel enregistrement (>*)"
            >
              &gt;*
            </button>
            <span className="ml-1 font-bold">sur {records.length}</span>
          </div>

          {/* Boutons d'actions CRUD MS Access */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleAddNew}
              className="px-3 py-1 text-[11px] font-bold text-black"
              style={raisedBtnStyle}
            >
              Ajouter
            </button>
            <button
              type="button"
              onClick={handleDeleteCurrent}
              className="px-3 py-1 text-[11px] font-bold text-[#800000]"
              style={raisedBtnStyle}
            >
              Supprimer
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              className="px-2.5 py-1 text-[11px] font-bold text-[#333333]"
              style={raisedBtnStyle}
              title="Réinitialiser les 48 familles Danone Nador"
            >
              Réinit. 48 Fic
            </button>
            {onSelectFamille && (
              <button
                type="button"
                onClick={() => {
                  onSelectFamille(currentRecord.Famille, currentRecord);
                  onClose();
                }}
                className="px-3 py-1 text-[11px] font-bold text-[#000080]"
                style={raisedBtnStyle}
              >
                ✓ Choisir ({currentRecord.CodeFamille})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1 text-[11px] font-bold text-black"
              style={raisedBtnStyle}
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
