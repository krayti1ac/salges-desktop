'use client'

import React from 'react'
import { CheckCircle2, AlertTriangle, Lock, Clock } from 'lucide-react'

export type StageStatus = 'pending' | 'active' | 'done' | 'blocked'

export interface Stage {
  id: number
  label: string
  sublabel: string
  status: StageStatus
  color: 'blue' | 'red' | 'green' | 'slate'
}

interface Props {
  stages: Stage[]
  currentStage: number
  onStageClick?: (id: number) => void
}

const colorClasses: Record<Stage['color'], string> = {
  blue: 'bg-sky-100 text-sky-800 border-sky-300',
  red: 'bg-rose-100 text-rose-800 border-rose-300',
  green: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  slate: 'bg-slate-100 text-slate-600 border-slate-300',
}

export default function ClotureStagedAuditBar({ stages, currentStage, onStageClick }: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      <div className="flex items-center gap-2 overflow-x-auto">
        {stages.map((stage, idx) => {
          const isActive = stage.id === currentStage
          const isDone = stage.status === 'done'
          const isBlocked = stage.status === 'blocked'
          return (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                onClick={() => onStageClick?.(stage.id)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'ring-2 ring-sky-400 ' + colorClasses[stage.color]
                    : isDone
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isBlocked
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : colorClasses[stage.color]
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/60 text-[10px] font-black">
                  {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : isBlocked ? <AlertTriangle className="h-3.5 w-3.5" /> : stage.id}
                </span>
                <div className="flex flex-col items-start">
                  <span>{stage.label}</span>
                  <span className="text-[9px] font-medium opacity-70">{stage.sublabel}</span>
                </div>
              </button>
              {idx < stages.length - 1 && (
                <ArrowRightIcon />
              )}
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}

function ArrowRightIcon() {
  return <span className="text-slate-300 text-xs">→</span>
}
