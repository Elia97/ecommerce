import { escapeHtml, layout } from '@/lib/emails/layout'
import { SITE } from '@/lib/site'

import { account } from '@/i18n/account'
import { useTranslations } from '@/i18n/translate'

interface RenderedEmail {
  subject: string
  html: string
}

type AccountKey = keyof typeof account.it

interface LinkEmailKeys {
  subject: AccountKey
  title: AccountKey
  body: AccountKey
  button: AccountKey
  expiry: AccountKey
}

function renderLinkEmail(keys: LinkEmailKeys, url: string, expiresInMinutes: number, locale?: string): RenderedEmail {
  const t = useTranslations(locale, account)
  const expiry = escapeHtml(t(keys.expiry)).replace('{minutes}', String(expiresInMinutes))
  const html = layout(
    t(keys.title),
    `<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3f3f46">${escapeHtml(t(keys.body))}</p>
     <p style="margin:0 0 20px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;background:#18181b;color:#ffffff;font-size:14px;text-decoration:none">${escapeHtml(t(keys.button))}</a></p>
     <p style="margin:0;font-size:13px;line-height:1.6;color:#71717a">${expiry}</p>
     <p style="margin:22px 0 0;font-size:13px;color:#71717a;letter-spacing:.08em;text-transform:uppercase">${escapeHtml(SITE.name)}</p>`,
    locale,
  )
  return { subject: `${t(keys.subject)} — ${SITE.name}`, html }
}

export function renderEmailVerification(verifyUrl: string, expiresInMinutes: number, locale?: string): RenderedEmail {
  return renderLinkEmail(
    {
      subject: 'account.verifyEmailSubject',
      title: 'account.verifyEmailTitle',
      body: 'account.verifyEmailBody',
      button: 'account.verifyEmailButton',
      expiry: 'account.verifyEmailExpiry',
    },
    verifyUrl,
    expiresInMinutes,
    locale,
  )
}

export function renderPasswordReset(resetUrl: string, expiresInMinutes: number, locale?: string): RenderedEmail {
  return renderLinkEmail(
    {
      subject: 'account.resetEmailSubject',
      title: 'account.resetTitle',
      body: 'account.resetEmailBody',
      button: 'account.resetEmailButton',
      expiry: 'account.resetEmailExpiry',
    },
    resetUrl,
    expiresInMinutes,
    locale,
  )
}
