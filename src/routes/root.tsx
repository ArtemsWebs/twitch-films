import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { useI18n } from '@/i18n/I18nProvider'

function RootLayout() {
  const { t, locale, setLang } = useI18n()
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-5">
      <header className="flex flex-wrap items-baseline gap-3">
        <Link to="/" className="text-[17px] font-extrabold tracking-tight">
          twitch<span className="text-brand-light">films</span>
        </Link>
        <div className="ml-auto flex gap-0.5 rounded bg-surface-2 p-0.5">
          {(['ru', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLang(lang)}
              className={`rounded px-2.5 py-1 text-[10px] font-semibold uppercase ${
                locale.lang === lang ? 'bg-brand text-white' : 'text-txt-2'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </header>
      <Outlet />
      <footer className="mt-6 border-t border-line pt-3 text-[10px] leading-relaxed text-txt-3">
        {t('app.disclaimer')}
      </footer>
    </div>
  )
}

export const rootRoute = createRootRoute({ component: RootLayout })
