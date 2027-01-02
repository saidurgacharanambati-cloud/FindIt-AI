import { ArrowRight, Calendar, CheckCircle2, MapPin, Package, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'

function ItemCard({ item, viewMode = 'grid' }) {
  const isLost = item.type === 'lost'
  const isResolved = item.status === 'resolved'
  const isList = viewMode === 'list'

  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40 ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-950 ${
          isList ? 'h-44 w-full sm:h-auto sm:w-56' : 'h-44 w-full'
        }`}
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full min-h-36 w-full flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-600">
            <Package className="h-10 w-10" />
            <span className="text-xs font-medium">{item.category}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide shadow-xs ${
              isLost
                ? 'bg-rose-600 text-white'
                : 'bg-emerald-600 text-white'
            }`}
          >
            {item.type}
          </span>
          {isResolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
              <CheckCircle2 className="h-3 w-3" />
              Recovered
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {item.category}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {item.eventDate || item.createdAt?.slice(0, 10)}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-1 text-base font-bold text-slate-900 transition group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
          {item.title}
        </h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-600 dark:text-slate-400">
          {item.description}
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span className="truncate">
            {item.locationName || item.locationDescription || item.building || 'Location shared on map'}
          </span>
        </div>

        {item.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              >
                <Tag className="h-2.5 w-2.5" />
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Link
            to={`/items/${item.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  )
}

export default ItemCard
