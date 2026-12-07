import { escapeHtml, layout } from '@/lib/emails/layout'
import { SITE } from '@/lib/site'

import { account } from '@/i18n/account'
import { useTranslations } from '@/i18n/translate'

interface RenderedEmail {
  subject: string
  html: string
}

export function renderEmailVerification(verifyUrl: string, expiresInMinutes: number, locale?: string): RenderedEmail {
  const t = useTranslations(locale, account)
  const expiry = escapeHtml(t('account.verifyEmailExpiry')).replace('{minutes}', String(expiresInMinutes))
  const html = layout(
    t('account.verifyEmailTitle'),
    `<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3f3f46">${escapeHtml(t('account.verifyEmailBody'))}</p>
     <p style="margin:0 0 20px"><a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:12px 20px;background:#18181b;color:#ffffff;font-size:14px;text-decoration:none">${escapeHtml(t('account.verifyEmailButton'))}</a></p>
     <p style="margin:0;font-size:13px;line-height:1.6;color:#71717a">${expiry}</p>
     <p style="margin:22px 0 0;font-size:13px;color:#71717a;letter-spacing:.08em;text-transform:uppercase">${escapeHtml(SITE.name)}</p>`,
    locale,
  )
  return { subject: `${t('account.verifyEmailSubject')} — ${SITE.name}`, html }
}
