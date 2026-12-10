'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createMagicLink, sendMagicLinkEmail, slugifyName } from '@/lib/auth'
import { db } from '@/lib/db'
import { safeNext } from '@/lib/safe-next'
import { SITE_URL } from '@/lib/site'
import { deleteSession } from '@/lib/session'

export type SignInState =
  | { step: 'email'; error?: string }
  | { step: 'name'; email: string; error?: string }
  | { step: 'sent'; email: string; devLink?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function requestSignIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const firstName = String(formData.get('firstName') ?? '').trim().slice(0, 40)
  const next = safeNext(formData.get('next'))
  if (!EMAIL_PATTERN.test(email)) return { step: 'email', error: 'Enter a valid email address.' }

  // Imported users have @imported.invalid addresses and can't sign in (see scripts/import-tier-lists.mjs).
  if (email.endsWith('.invalid')) return { step: 'email', error: 'Enter a valid email address.' }
  let user = await db.user.findUnique({ where: { email }, select: { id: true, importSource: true } })
  if (user?.importSource) return { step: 'email', error: 'Enter a valid email address.' }
  const isNewUser = !user
  if (!user) {
    if (!firstName) return { step: 'name', email }
    const suffix = Math.random().toString(36).slice(2, 6)
    user = await db.user.create({
      data: { email, firstName, lastName: '', username: `${slugifyName(firstName)}-${suffix}` },
      select: { id: true, importSource: true },
    })
  }

  const recent = await db.magicLink.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 10 * 60 * 1000) } },
  })
  if (recent >= 3) return { step: 'email', error: 'Too many sign-in links. Check your inbox or try again in a few minutes.' }

  const token = await createMagicLink(user.id)
  // In production the link always points at SITE_URL. Request headers like X-Forwarded-Host can be
  // set by the client (Fly's proxy passes them through), and a link built from them would send the
  // victim's token to an attacker's host. Local development uses the request's own host.
  const url = `${await linkOrigin()}/auth/verify?token=${token}&next=${encodeURIComponent(next)}`

  // Local development shows the link on the page instead of sending real email.
  if (process.env.NODE_ENV !== 'production') return { step: 'sent', email, devLink: url }

  try {
    await sendMagicLinkEmail(email, url, isNewUser)
  } catch (error) {
    console.error('Failed to send sign-in email', error)
    return { step: 'email', error: "We couldn't send the email. Try again in a minute." }
  }
  return { step: 'sent', email }
}

export async function signOut(): Promise<void> {
  await deleteSession()
  redirect('/')
}

async function linkOrigin(): Promise<string> {
  if (process.env.NODE_ENV === 'production') return SITE_URL.replace(/\/$/, '')
  const requestHeaders = await headers()
  const host = requestHeaders.get('host') ?? 'localhost:3000'
  return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`
}

