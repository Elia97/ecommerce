#!/usr/bin/env bash
# GitHub-side config no file in the tree can carry. Idempotent — re-run it whenever (README.md).
set -euo pipefail

echo "==> 1/5 Labels: dependabot's (without them every dependabot PR logs 'label could not be found') and lighthouse's (the Lighthouse CI workflow runs on a PR only when it carries it)"
gh label create dependencies --color 0366D6 --description "Dependency updates" --force
gh label create github-actions --color 000000 --description "GitHub Actions updates" --force
gh label create lighthouse --color FBCA04 --description "Run Lighthouse CI on this PR" --force

echo "==> 2/5 Merge policy: squash ONLY (1 commit/PR on main); title=PR, body empty; auto-merge allowed"
# [HARD] Squash body stays empty; breaking changes need `!` in the title — docs/guides/deploy-ops.md § Release flow.
gh repo edit \
  --enable-auto-merge \
  --enable-squash-merge \
  --enable-merge-commit=false \
  --enable-rebase-merge=false \
  --squash-merge-commit-message pr-title

echo "==> 3/5 Actions permissions: let release-please open the release PRs"
# Default stays READ — the token every workflow gets when it declares none; release-please.yml asks for write itself.
gh api -X PUT "repos/{owner}/{repo}/actions/permissions/workflow" \
  -f default_workflow_permissions=read \
  -F can_approve_pull_request_reviews=true \
  || echo "   (if it fails: Settings → Actions → General → Workflow permissions → ☑ Allow GitHub Actions to create and approve pull requests)"

echo "==> 4/5 Vercel: create GitHub deployments (the content panel reads the preview link from them)"
# Not settable in vercel.json: only PATCH /v9/projects/{id} (gitProviderOptions.createDeployments).
vercel_project_id=${VERCEL_PROJECT_ID:-}
vercel_org_id=${VERCEL_ORG_ID:-}
if [ -f .vercel/project.json ]; then
  [ -n "$vercel_project_id" ] || vercel_project_id=$(node -p 'require("./.vercel/project.json").projectId ?? ""')
  [ -n "$vercel_org_id" ] || vercel_org_id=$(node -p 'require("./.vercel/project.json").orgId ?? ""')
fi
if [ -z "${VERCEL_TOKEN:-}" ] || [ -z "$vercel_project_id" ]; then
  echo "   skipped: needs VERCEL_TOKEN in the environment and the project id (VERCEL_PROJECT_ID or .vercel/project.json from vercel link)"
  echo "   re-run once the repo is linked to Vercel: VERCEL_TOKEN=... bash scripts/bootstrap-github.sh"
else
  vercel_url="https://api.vercel.com/v9/projects/$vercel_project_id"
  case "$vercel_org_id" in team_*) vercel_url="$vercel_url?teamId=$vercel_org_id" ;; esac
  curl -fsS -X PATCH "$vercel_url" \
    -H "Authorization: Bearer $VERCEL_TOKEN" \
    -H 'Content-Type: application/json' \
    -d '{"gitProviderOptions":{"createDeployments":"enabled"}}' > /dev/null
  create_deployments=$(curl -fsS "$vercel_url" -H "Authorization: Bearer $VERCEL_TOKEN" \
    | node -e 'let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => console.log(JSON.parse(s).gitProviderOptions?.createDeployments ?? "unset"))')
  if [ "$create_deployments" != "enabled" ]; then
    echo "   ✗ Vercel still reports createDeployments=$create_deployments on $vercel_project_id" >&2
    exit 1
  fi
  echo "   createDeployments=enabled on $vercel_project_id"
fi

echo "==> 5/5 Ruleset on main: CI becomes a gate, not a signal"
# [HARD] Without it CI runs but binds nothing — bypass policy and strict checks: docs/guides/deploy-ops.md.
# actor_id 5 is GitHub's admin repository role.
if [ "${ADMIN_BYPASS:-0}" = "1" ]; then
  bypass_actors='[{ "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always" }]'
  echo "   ADMIN_BYPASS=1 → the admin role can still push straight to main"
else
  bypass_actors='[]'
fi

ruleset_payload=$(cat << JSON
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_linear_history" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false,
        "require_extra_approval_for_unattributed_changes": true,
        "allowed_merge_methods": ["squash"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [{ "context": "ci" }]
      }
    }
  ],
  "bypass_actors": ${bypass_actors}
}
JSON
)
# The rulesets API takes duplicate names: without this lookup a re-run stacks a second 'main'.
if ! ruleset_id=$(gh api "repos/{owner}/{repo}/rulesets" --jq '[.[] | select(.name == "main") | .id] | first // empty'); then
  cat >&2 << 'EOF'
   ✗ GitHub refused the rulesets API (error above): main is NOT protected, with no required PR
     and no required 'ci' check.
     On a private repository rulesets need GitHub Pro on a personal account, or GitHub Team or
     Enterprise Cloud on an organization: GitHub Free has them on public repositories only.
     Upgrade the plan of whoever owns the repository, then re-run this script: steps 1-4 are
     already applied, and every step is idempotent.
EOF
  exit 1
fi
if [ -n "$ruleset_id" ]; then
  echo "$ruleset_payload" | gh api -X PUT "repos/{owner}/{repo}/rulesets/$ruleset_id" --input - > /dev/null
  echo "   ruleset 'main' updated (id $ruleset_id)"
else
  echo "$ruleset_payload" | gh api -X POST "repos/{owner}/{repo}/rulesets" --input - > /dev/null
  echo "   ruleset 'main' created"
fi
if [ "${ADMIN_BYPASS:-0}" = "1" ]; then
  echo "   main now takes PRs with a green 'ci' check — the admin role can still push directly"
else
  echo "   from now on main only accepts PRs with a green 'ci' check — direct pushes are refused"
fi

cat << 'EOF'

==> TO DO BY HAND (secrets/settings that cannot safely be automated here):

  1. RELEASE_PLEASE_TOKEN — fine-grained PAT (contents:write + pull_requests:write).
     Needed for CI to run on the release PRs (with GITHUB_TOKEN it does NOT).
       gh secret set RELEASE_PLEASE_TOKEN

  2. Vercel secrets (automatic production deploy on release):
       gh secret set VERCEL_TOKEN
       gh secret set VERCEL_ORG_ID
       gh secret set VERCEL_PROJECT_ID

  3. (With release auto-deploy active) the 'production' environment is created on
     the workflow's first run; optional: Settings → Environments → production →
     required reviewers, if you ever want a manual gate on the deploy.

EOF
echo "✓ GitHub bootstrap complete."
