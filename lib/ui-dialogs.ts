'use client'

export type SalgesDialogKind = 'confirm' | 'prompt' | 'alert'

export interface SalgesDialogOptions {
  title?: string
  confirmText?: string
  cancelText?: string
  placeholder?: string
  variant?: 'default' | 'danger' | 'warning'
}

export interface SalgesDialogRequest {
  id: string
  kind: SalgesDialogKind
  message: string
  defaultValue?: string
  options?: SalgesDialogOptions
  resolve: (value: any) => void
}

type DialogListener = (req: SalgesDialogRequest) => void

const listeners = new Set<DialogListener>()

export function subscribeSalgesDialogs(listener: DialogListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function enqueueDialog<T>(
  kind: SalgesDialogKind,
  message: string,
  defaultValue?: string,
  options?: SalgesDialogOptions
): Promise<T> {
  if (typeof window === 'undefined' || listeners.size === 0) {
    if (kind === 'confirm') return Promise.resolve(false as unknown as T)
    if (kind === 'prompt') return Promise.resolve(null as unknown as T)
    return Promise.resolve(undefined as unknown as T)
  }
  return new Promise<T>((resolve) => {
    const req: SalgesDialogRequest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      message,
      defaultValue,
      options,
      resolve,
    }
    listeners.forEach((fn) => fn(req))
  })
}

export function salgesConfirm(
  message: string,
  options?: SalgesDialogOptions
): Promise<boolean> {
  return enqueueDialog<boolean>('confirm', message, undefined, options)
}

export function salgesPrompt(
  message: string,
  defaultValue = '',
  options?: SalgesDialogOptions
): Promise<string | null> {
  return enqueueDialog<string | null>('prompt', message, defaultValue, options)
}

export function salgesAlert(
  message: string,
  options?: SalgesDialogOptions
): Promise<void> {
  return enqueueDialog<void>('alert', message, undefined, options)
}
