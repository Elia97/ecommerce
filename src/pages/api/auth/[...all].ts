import type { APIRoute } from 'astro'

import { screenAuthRequest } from '@/lib/auth/request-screen'
import { getAuth } from '@/lib/auth/server'

export const prerender = false

export const ALL: APIRoute = async (context) =>
  (await screenAuthRequest(context.request, context.clientAddress)) ?? getAuth().handler(context.request)
