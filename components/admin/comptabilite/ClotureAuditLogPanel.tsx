'use client'

import React from 'react'
import { BookOpen } from 'lucide-react'

export interface AuditLogEntry {
  time: string
  actor: string
  stage: string
  status: 'EXISTE_DEJA' | 'INCOMPLETE' | 'VALIDE'
  message: string
}

interface Props {
  entries: AuditLogEntry[]
  title?: string
}

const statusColor: Record<AuditLogEntry['status'], string> = {
  EXISTE_DEJA: 'text-sky-700 bg-sky-50 border-sky-200',
  INCOMPLETE: 'text-rose-700 bg-rose-50 border-rose-200',
  VALIDE: 'text-emerald-700 bg-emerald-50 border-emerald-200',
}

export default function ClotureAuditLogPanel({ entries, title = 'LOG — Audit de Clôture' }: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
          <BookOpen className="h-4 w-4 text-indigo-600" />
          {title}
        </span>
        <span className="text-[10px] font-mono text-slate-500">{entries.length} entrée(s)</span>
      </div>
      <div className="max-h-48 overflow-y-auto">
        {entries.length === 0 ? (
          <div className="p-4 text-xs text-slate-400 text-center">Aucune entrée de log pour le moment.</div>
        ) : (
          <table className="w-full text-[11px] border-collapse">
            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-1.5 px-2 text-left font-mono">Heure</th>
                <th className="py-1.5 px-2 text-left">Acteur</th>
                <th className="py-1.5 px-2 text-left">Étape</th>
                <th className="py-1.5 px-2 text-center">Statut</th>
                <th className="py-1.5 px-2 text-left">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-1.5 px-2 font-mono text-slate-500">{e.time}</td>
                  <td className="py-1.5 px-2 font-bold text-slate-800">{e.actor}</td>
                  <td className="py-1.5 px-2 text-slate-700">{e.stage}</td>
                  <td className="py-1.5 px-2 text-center">
                    <span className={`inline-block rounded border px-1.5 py-0.2 text-[9px] font-bold ${statusColor[e.status]}`}>
                      {e.status}
                    </span>
                  </td>
                  <td className="py-1.5 px-2 text-slate-600">{e.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
