#!/usr/bin/env bash
# Update the live site to the latest commit. Used by GitHub Actions and safe to run by hand:
#     bash /var/www/meethub/deploy/deploy.sh
# Never touches .env, storage/ or public/uploads/.
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
BRANCH="${BRANCH:-main}"
export COMPOSER_ALLOW_SUPERUSER=1

php artisan down --retry=15 >/dev/null 2>&1 || true
trap 'php artisan up >/dev/null 2>&1 || true' EXIT

echo "-> pulling $BRANCH"
git fetch origin "$BRANCH" -q
git reset --hard "origin/$BRANCH" -q

echo "-> composer"
composer install --no-dev --optimize-autoloader --no-interaction --no-progress

if [ -z "${SKIP_BUILD:-}" ]; then
  echo "-> building frontend"
  export NODE_OPTIONS="--max-old-space-size=1024"
  (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npm run build
else
  echo "-> frontend build was uploaded by CI"
fi

echo "-> database migrations (platform + every customer)"
php artisan migrate --database=central --path=database/migrations_central --force
php artisan tenants:migrate

php artisan view:clear >/dev/null 2>&1 || true
php artisan config:clear >/dev/null 2>&1 || true
php artisan view:cache  >/dev/null 2>&1 || true
php artisan queue:restart >/dev/null 2>&1 || true

mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache public/uploads
chown -R www-data:www-data storage bootstrap/cache public/uploads
echo "-> deployed $(git rev-parse --short HEAD)"
