import { ChevronDown, HelpCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const FAQS = [
  {
    q: 'How do I report a lost or found item?',
    a: 'Sign in, open Report Item, choose Lost or Found, upload a photo (optional Gemini AI pre-fills title, category, color, and tags), select the spot using GPS or the interactive map, confirm your pin, and publish.',
  },
  {
    q: 'When does FindIt AI request my GPS location permission?',
    a: 'Only when you explicitly click "Use My Current Location" inside a reporting or recovery form. FindIt AI never runs background tracking; if permission is denied or GPS times out, you can retry or click/drag the map pin manually.',
  },
  {
    q: 'How does AI matching use location proximity?',
    a: 'FindIt AI combines visual and text similarity from Gemini AI (or heuristic matching if AI is busy) with the Haversine distance between lost and found pins. Nearby reports receive a matching boost, though unrelated items are never matched solely by distance.',
  },
  {
    q: 'Does FindIt AI automatically approve ownership claims using AI?',
    a: 'No. Gemini AI provides an advisory confidence summary to assist the item holder or administrator, but final ownership approval is always performed manually by a human reviewer.',
  },
  {
    q: 'Who can see exact GPS coordinates and my email address?',
    a: 'Unauthenticated users see no coordinates or emails. Other students see only an approximate (~110 m) area on listings, while pending and rejected claimants cannot access exact or recovery coordinates. Exact pickup spots and reporter emails unlock only after claim approval.',
  },
  {
    q: 'How do Google Maps walking directions work?',
    a: 'Once a claim is approved, My Claims and Item Details display a "Get Directions in Google Maps" button using your device’s current location as the starting point and the authorized recovery spot coordinates as the walking destination.',
  },
  {
    q: 'What if a found item is moved to campus security or handed over?',
    a: 'Original found coordinates remain fixed once saved, while the finder or an admin can record a separate recovery location. Approved claimants navigate to that updated spot until the item is marked handed over, after which active pickup directions are automatically hidden.',
  },
  {
    q: 'Can students assign themselves administrator roles or modify other users’ reports?',
    a: 'No. Registration always creates a standard student account enforced by PostgreSQL triggers and Row Level Security, and edits, deletions, or recovery location updates are restricted to the item reporter or verified administrators.',
  },
]

function FAQPage() {
  const { user } = useAuth()
  const [openIndex, setOpenIndex] = useState(0)

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 sm:py-16">
      <section className="text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
          <HelpCircle className="h-5 w-5" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
          Answers on GPS location capture, AI matching, ownership verification, privacy,
          and authorized recovery navigation.
        </p>
      </section>

      <section className="space-y-3">
        {FAQS.map((faq, idx) => {
          const isOpen = openIndex === idx
          return (
            <div
              key={faq.q}
              className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white sm:text-base"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  {faq.a}
                </div>
              )}
            </div>
          )
        })}
      </section>

      <section className="rounded-3xl bg-indigo-600 px-6 py-10 text-center text-white shadow-lg sm:px-10">
        <h2 className="text-xl font-bold sm:text-2xl">
          Still want to explore how recovery works?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-indigo-100">
          Review the 10-step workflow or open your FindIt AI workspace.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/how-it-works"
            className="rounded-xl border border-indigo-400 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            How It Works
          </Link>
          <Link
            to={user ? '/dashboard' : '/register'}
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            {user ? 'Open Dashboard' : 'Create Free Account'}
          </Link>
        </div>
      </section>
    </div>
  )
}

export default FAQPage
