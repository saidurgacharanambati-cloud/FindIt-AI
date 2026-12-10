import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 text-slate-300">
          <Compass className="h-4 w-4 text-indigo-400" />
          <span className="font-semibold text-white">FindIt AI</span>
          <span>• Campus Lost &amp; Found Platform</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link to="/explore" className="hover:text-white">
            Explore
          </Link>
          <Link to="/map" className="hover:text-white">
            Campus Map
          </Link>
          <Link to="/report" className="hover:text-white">
            Report Item
          </Link>
          <Link to="/dashboard" className="hover:text-white">
            Dashboard
          </Link>
        </div>
      </div>
    </footer>
  )
}

export default Footer
