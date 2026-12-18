import Logo from '../layout/Logo'

function SampleAnswer() {
  return (
    <figure aria-hidden className="mt-12 max-w-md rounded-2xl bg-sidebar-raised/70 p-6 ring-1 ring-white/10">
      <p className="text-[13px] font-medium text-sidebar-muted">How long do I have to submit an expense claim?</p>
      <p className="mt-3 font-serif text-[17px] leading-relaxed text-sidebar-ink">
        Claims must include a receipt and be submitted within 30 days of purchase
        <span className="ml-1 inline-flex h-[18px] min-w-[18px] -translate-y-[3px] items-center justify-center rounded bg-gold px-1 font-sans text-[11px] font-semibold text-[#0e2a22]">
          1
        </span>
      </p>
      <div className="mt-5 rounded-xl bg-black/20 p-4">
        <p className="text-[12px] text-sidebar-muted">
          <span className="font-semibold text-gold">1</span> &nbsp;expense-policy.pdf, page 4
        </p>
        <p className="mt-2 font-serif text-[14px] leading-relaxed text-sidebar-ink/85">
          …up to $300 per year for home office equipment.{' '}
          <mark className="rounded-sm bg-gold/30 px-0.5 text-sidebar-ink">
            Claims must include a receipt and be submitted within 30 days of purchase.
          </mark>
        </p>
      </div>
    </figure>
  )
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative hidden overflow-hidden bg-sidebar px-12 py-12 text-sidebar-ink lg:flex lg:flex-col">
        <Logo />
        <div className="mt-auto mb-auto pt-16">
          <h2 className="max-w-md font-serif text-[44px] leading-[1.08] font-semibold tracking-tight">
            Answers you can check.
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-sidebar-muted">
            Upload your reports, contracts and policies. Ask in plain language, and every answer points to the
            exact passage it came from.
          </p>
          <SampleAnswer />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full border-[40px] border-gold/10"
        />
      </section>

      <section className="flex flex-col px-6 py-10 sm:px-12">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="m-auto w-full max-w-sm py-10">
          <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </div>
  )
}
