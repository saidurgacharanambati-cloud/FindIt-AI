import { AlertTriangle } from 'lucide-react'

function ConfigNotice({ title, message }) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div>
          <p className="font-semibold text-amber-100">{title}</p>
          <p className="mt-1 text-amber-200/90">{message}</p>
        </div>
      </div>
    </div>
  )
}

export default ConfigNotice
