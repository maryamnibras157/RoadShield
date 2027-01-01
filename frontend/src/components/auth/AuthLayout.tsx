import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { BrandMark } from "../layout/BrandMark";

function RoadNetworkIllustration() {
  return (
    <svg
      viewBox="0 0 640 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full"
      aria-hidden="true"
    >
      {/* Subtle coordinate grid */}
      <g stroke="#223A57" strokeWidth="1" strokeOpacity="0.45">
        <line x1="0" y1="80" x2="640" y2="80" />
        <line x1="0" y1="160" x2="640" y2="160" />
        <line x1="0" y1="240" x2="640" y2="240" />
        <line x1="0" y1="320" x2="640" y2="320" />
        <line x1="0" y1="400" x2="640" y2="400" />
        <line x1="80" y1="0" x2="80" y2="520" />
        <line x1="160" y1="0" x2="160" y2="520" />
        <line x1="240" y1="0" x2="240" y2="520" />
        <line x1="320" y1="0" x2="320" y2="520" />
        <line x1="400" y1="0" x2="400" y2="520" />
        <line x1="480" y1="0" x2="480" y2="520" />
        <line x1="560" y1="0" x2="560" y2="520" />
      </g>

      {/* Secondary local street grid */}
      <g stroke="#2C4A6E" strokeWidth="1.25" strokeOpacity="0.6">
        <path d="M-10 385L135 332L245 275L350 242L470 198L650 112" />
        <path d="M40 530L155 415L220 315L265 200L342 95L428 -10" />
        <path d="M295 530L335 410L390 312L465 225L535 125L612 -10" />
        <path d="M-10 175L145 215L265 235L420 285L650 365" />
        <path d="M-10 295L160 285L285 330L435 390L650 455" />
        <path d="M125 -10L165 115L195 235L175 375L140 530" />
        <path d="M495 -10L475 110L465 225L505 340L575 530" />
      </g>

      {/* Ring corridor arc */}
      <path
        d="M172 342C140 265 162 178 232 135C308 88 412 104 468 174C520 238 518 332 456 388C392 446 278 450 210 392"
        stroke="#3B628F"
        strokeWidth="2.5"
        strokeOpacity="0.7"
      />
      <path
        d="M172 342C140 265 162 178 232 135C308 88 412 104 468 174C520 238 518 332 456 388C392 446 278 450 210 392"
        stroke="#8BB4DE"
        strokeWidth="1"
        strokeDasharray="6 8"
        strokeOpacity="0.65"
      />

      {/* Primary highway corridors */}
      <g stroke="#4E7EB1" strokeWidth="6" strokeLinecap="round" strokeOpacity="0.32">
        <path d="M-15 445C110 392 195 340 292 268C388 196 482 142 655 58" />
        <path d="M192 -15C228 96 254 180 292 268C334 366 376 442 432 535" />
      </g>
      <g stroke="#9BC1E8" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.88">
        <path d="M-15 445C110 392 195 340 292 268C388 196 482 142 655 58" />
        <path d="M192 -15C228 96 254 180 292 268C334 366 376 442 432 535" />
      </g>
      <g
        stroke="#0F1F33"
        strokeWidth="1"
        strokeDasharray="5 7"
        strokeOpacity="0.65"
      >
        <path d="M-15 445C110 392 195 340 292 268C388 196 482 142 655 58" />
        <path d="M192 -15C228 96 254 180 292 268C334 366 376 442 432 535" />
      </g>

      {/* Stylized interchange geometry */}
      <g stroke="#7FA9D4" strokeWidth="1.5" strokeOpacity="0.75">
        <circle cx="292" cy="268" r="26" fill="#0F1F33" fillOpacity="0.65" />
        <circle cx="292" cy="268" r="10" stroke="#A6C8EB" strokeOpacity="0.85" />
      </g>

      {/* Abstract corridor analysis nodes (decorative only, non-data) */}
      <g>
        <circle cx="292" cy="268" r="4" fill="#FFFFFF" />
        <circle cx="465" cy="225" r="18" stroke="#C25E00" strokeWidth="1" strokeOpacity="0.45" />
        <circle cx="465" cy="225" r="9" fill="#C25E00" fillOpacity="0.22" />
        <circle cx="465" cy="225" r="3.5" fill="#E07B24" />

        <circle cx="200" cy="336" r="22" stroke="#B42318" strokeWidth="1" strokeOpacity="0.45" />
        <circle cx="200" cy="336" r="11" fill="#B42318" fillOpacity="0.24" />
        <circle cx="200" cy="336" r="4" fill="#D94B40" />

        <circle cx="242" cy="130" r="12" fill="#2A69AC" fillOpacity="0.25" />
        <circle cx="242" cy="130" r="3" fill="#7FB5E8" />

        <circle cx="388" cy="410" r="14" stroke="#7FB5E8" strokeWidth="1" strokeOpacity="0.35" />
        <circle cx="388" cy="410" r="3" fill="#A6C8EB" />
      </g>

      {/* Corner registration ticks */}
      <g stroke="#5A7EA6" strokeWidth="1.25" strokeOpacity="0.6">
        <path d="M24 38V24H38" />
        <path d="M602 24H616V38" />
        <path d="M24 482V496H38" />
        <path d="M602 496H616V482" />
      </g>
    </svg>
  );
}

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface lg:grid-cols-12">
      {/* Left branding & road-network visualization panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-navy-900 px-8 py-10 text-white sm:px-12 lg:col-span-6 lg:min-h-screen xl:col-span-7">
        <div className="pointer-events-none absolute inset-0 opacity-90">
          <RoadNetworkIllustration />
        </div>
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-900/35 to-navy-950/70"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border border-white/20 bg-white/10">
            <BrandMark className="h-7 w-7" />
          </div>
          <div>
            <p className="text-base font-bold tracking-[0.12em] text-white">
              ROADSHIELD
            </p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-300">
              Road Safety Intelligence
            </p>
          </div>
        </div>

        <div className="relative z-10 my-12 max-w-xl lg:my-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-sky-300">
            India &middot; Tamil Nadu Focus
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
            Road Accident Hotspot Detection &amp; Safety Intelligence
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
            Built to examine verified historical accident records, locate
            high-risk road corridors, and support practical, evidence-based road
            safety decisions.
          </p>

          <div className="mt-8 border-l-2 border-severity-moderate pl-4">
            <p className="text-sm font-medium leading-relaxed text-slate-100">
              Safer roads begin with clear evidence. Every insight in RoadShield
              is grounded in authentic data rather than assumptions.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-[11px] text-slate-300">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 bg-[#7FB5E8]" aria-hidden="true" />
              Corridor view
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 bg-[#E07B24]" aria-hidden="true" />
              Moderate severity
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 bg-[#D94B40]" aria-hidden="true" />
              High severity
            </span>
          </div>
          <span className="font-mono uppercase tracking-wider text-slate-400">
            EPSG:4326 &middot; Geographic Intelligence
          </span>
        </div>
      </aside>

      {/* Right form panel */}
      <main className="flex items-center justify-center bg-surface-canvas px-6 py-12 sm:px-10 lg:col-span-6 xl:col-span-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="w-full max-w-md border border-surface-line bg-surface p-7 sm:p-9"
        >
          <div className="mb-7">
            <h2 className="text-2xl font-semibold tracking-tight text-navy-900">
              {title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-navy-600">
              {subtitle}
            </p>
          </div>

          {children}
        </motion.div>
      </main>
    </div>
  );
}
