import { Calendar, CheckCircle2, MapPin, Package, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'

function ItemCard({ item }) {
  const isLost = item.type === 'lost'
  const isResolved = item.status === 'resolved'

  return (
    <Link
      to={`/items/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 transition hover:border-indigo-500/50 hover:bg-slate-900"
    >
      <div className="relative h-44 w-full overflow-hidden bg-slate-950">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-600">
            <Package className="h-10 w-10" />
            <span className="text-xs">{item.category}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
              isLost
                ? 'bg-rose-500/90 text-white'
                : 'bg-emerald-500/90 text-slate-950'
            }`}
          >
            {item.type}
          </span>
          {isResolved && (
            <span className="flex items-center gap-1 rounded-full bg-slate-900/90 px-2.5 py-0.5 text-xs font-medium text-sky-300">
              <CheckCircle2 className="h-3 w-3" />
              Resolved
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
            {item.category}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {item.eventDate || item.createdAt?.slice(0, 10)}
          </span>
        </div>

        <h3 className="mt-1 line-clamp-1 text-base font-semibold text-white group-hover:text-indigo-300">
          {item.title}
        </h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-400">
          {item.description}
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
          <span className="truncate">
            {item.building || item.locationName || 'Campus Grounds'}
          </span>
        </div>

        {item.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-slate-400"
              >
                <Tag className="h-2.5 w-2.5" />
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  )
}

export default ItemCard
