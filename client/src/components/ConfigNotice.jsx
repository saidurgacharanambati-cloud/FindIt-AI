import { AlertTriangle } from 'lucide-react'

function ConfigNotice({ title, message }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <p className="font-semibold text-amber-950 dark:text-amber-100">{title}</p>
          <p className="mt-1 text-amber-800 dark:text-amber-200/90">{message}</p>
        </div>
      </div>
    </div>
  )
}

export default ConfigNotice
