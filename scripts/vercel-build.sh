#!/usr/bin/env bash
# Lo lancia l'Override del Build Command di Vercel, che `vercel pull` passa anche a `vercel build --prod`
# di deploy.yml: lì la produzione l'ha già migrata `actions/deploy` di officina.
set -euo pipefail

if [[ "${VERCEL_ENV:-}" == "preview" ]]; then
  pnpm run db:migrate
fi

pnpm run build
