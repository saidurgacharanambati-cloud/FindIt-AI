import {
  ArrowRight,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Compass,
  FileSearch,
  GraduationCap,
  Handshake,
  HelpCircle,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import PublicFooter from '../components/PublicFooter'
import PublicNavbar from '../components/PublicNavbar'
import { useAuth } from '../context/useAuth'

const PROBLEMS = [
  {
    issue: 'Manual reporting',
    solution:
      'Snap a photo or jot quick notes—Gemini AI extracts category, color, brand, and tags in seconds.',
  },
  {
    issue: 'Difficulty locating missing belongings',
    solution:
      'Interactive geographical campus mapping helps students inspect exactly which building a report belongs to.',
  },
  {
    issue: 'Delayed communication',
    solution:
      'Realtime in-app notifications alert reporters immediately when a matching item or ownership claim arrives.',
  },
  {
    issue: 'Unverified ownership claims',
    solution:
      'Private verification questions and advisory AI checks protect personal items before any contact details are shared.',
  },
  {
    issue: 'Lack of centralized information',
    solution:
      'One unified, searchable campus hub replaces scattered noticeboards, chat groups, and paper logs.',
  },
]

const FEATURES = [
  {
    icon: Camera,
    title: 'AI-Powered Image Recognition',
    description:
      'Upload a photo to identify object type, color, brand, and physical traits using Gemini Vision.',
  },
  {
    icon: Sparkles,
    title: 'Intelligent Item Matching',
    description:
      'Automatically compares lost and found reports semantically to highlight high-confidence counterpart matches.',
  },
  {
    icon: MapPin,
    title: 'Real Geographical Campus Mapping',
    description:
      'Explore campus locations on an OpenStreetMap-powered map with direct links for Google Maps directions.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Ownership Verification',
    description:
      'Founders attach hidden verification prompts so claimants must prove ownership before handover approval.',
  },
  {
    icon: Bell,
    title: 'Realtime Notifications',
    description:
      'Receive scoped instant alerts when potential matches appear or claim statuses are updated.',
  },
  {
    icon: ClipboardList,
    title: 'Organized Personal Reports',
    description:
      'Track every lost and found listing you publish, edit item details, or mark recoveries cleanly.',
  },
  {
    icon: Handshake,
    title: 'Safe Item Recovery & Handover',
    description:
      'Human-in-the-loop claim approval records verified handovers while protecting reporter emails until approval.',
  },
  {
    icon: Users,
    title: 'Campus Community Collaboration',
    description:
      'Built for students and campus staff to work together transparently across libraries, labs, and quads.',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Create an account',
    description: 'Register with your student email and verify your account securely.',
  },
  {
    step: '02',
    title: 'Report a lost or found item',
    description: 'Add a photo, campus building location, date, and optional verification prompt.',
  },
  {
    step: '03',
    title: 'Gemini AI analyzes item information',
    description: 'Multi-agent analysis extracts attributes, tags, and structured descriptions.',
  },
  {
    step: '04',
    title: 'The system identifies potential matches',
    description: 'Semantic matching compares your report against open opposite-type listings.',
  },
  {
    step: '05',
    title: 'Users complete ownership verification',
    description: 'Claimants answer verification prompts while the reporter reviews advisory insights.',
  },
  {
    step: '06',
    title: 'The rightful owner safely recovers the item',
    description: 'Upon manual approval, handover contacts unlock and recovery is recorded.',
  },
]

const FAQS = [
  {
    q: 'Does FindIt AI automatically approve ownership claims using AI?',
    a: 'No. Gemini AI provides objective advisory assessments to help the reporter or administrator review proof, but final claim approval is always made by an authorized human decision-maker.',
  },
  {
    q: 'Is my email address visible to everyone on public listings?',
    a: 'No. Personal contact details stay hidden on listings and search results, and are only shared between the approved claimant and item holder once a claim is approved.',
  },
  {
    q: 'What happens if I upload a photo of a found item?',
    a: 'Images are compressed in your browser, stored in a private storage bucket accessed via short-lived signed URLs, and optionally analyzed by Gemini AI to help pre-fill item details.',
  },
  {
    q: 'Can I assign myself as an administrator during registration?',
    a: 'No. Self-registration always creates a standard student account. Administrator privileges are strictly protected at the database level and can only be managed by authorized admins.',
  },
]

function HomePage() {
  const { user } = useAuth()
  const [openFaq, setOpenFaq] = useState(0)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicNavbar />

      <main>
        {/* Hero */}
        <section
          id="hero"
          className="relative overflow-hidden border-b border-slate-200 bg-white dark:border-slate-800/80 dark:bg-slate-950"
        >
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                Intelligent Campus Lost &amp; Found
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
                Lost Something? Find It Smarter with{' '}
                <span className="text-indigo-600 dark:text-indigo-400">AI.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                FindIt AI helps students reconnect with lost belongings through
                intelligent image recognition, AI-powered matching, real campus
                locations and secure ownership verification.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to={user ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
                >
                  {user ? 'Open Dashboard' : 'Get Started'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!user && (
                  <Link
                    to="/login"
                    className="rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Login
                  </Link>
                )}
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:text-indigo-500 dark:text-indigo-400"
                >
                  How It Works
                  <ChevronDown className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Lightweight Product Workflow Visual (zero fabricated numbers) */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Guided Recovery Workflow
                    </span>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    Privacy-First
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                      <Camera className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        1. Photo &amp; Attribute Extraction
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Gemini Vision suggests category, color, tags, and verification prompts.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <FileSearch className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        2. Semantic Match &amp; Map Pinning
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Matches lost and found reports across mapped campus buildings.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                      <Lock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        3. Human-Approved Handover
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Private answers are checked before contact info is unlocked.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Why FindIt AI
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Fixing fragmented campus lost &amp; found workflows
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              Traditional lost and found desks rely on scattered spreadsheets and
              informal group chats. FindIt AI brings structure, speed, and trust
              to every step.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PROBLEMS.map((item) => (
              <div
                key={item.issue}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                  Challenge: {item.issue}
                </span>
                <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item.solution}</span>
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className="border-y border-slate-200 bg-white py-16 dark:border-slate-800/80 dark:bg-slate-900/40 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Capabilities
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Built for speed, accuracy, and privacy
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              From report to verified return in six clear steps
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Benefits for Students & Institutions */}
        <section className="border-y border-slate-200 bg-white py-16 dark:border-slate-800/80 dark:bg-slate-900/40 sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <GraduationCap className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                For Students
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Report missing electronics, IDs, keys, or notebooks in under a minute.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Pin locations on a real campus map and open directions directly in Google Maps.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Keep personal email hidden until you verify and approve a claim.
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <Building2 className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                For Educational Institutions
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Role-based moderation console with activity logs and recovery records.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Configurable campus building coordinates for accurate facility mapping.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  Row Level Security and private object storage aligned with strict campus privacy.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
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
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <div className="rounded-3xl bg-indigo-600 px-6 py-12 text-center text-white shadow-lg dark:bg-indigo-600 sm:px-12">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Ready to reunite campus items more safely?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-indigo-100 sm:text-base">
              Create your account to access the interactive campus map, AI-assisted
              reporting, and verified ownership recovery.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
              >
                {user ? 'Go to Dashboard' : 'Create Free Account'}
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="rounded-xl border border-indigo-400 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}

export default HomePage
