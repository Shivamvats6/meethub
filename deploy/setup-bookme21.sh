#!/usr/bin/env bash
# =====================================================================
#  BookMe21.com - second, completely separate install on the SAME server as meethub.devobyte.in
#
#  Nothing of the existing meethub site is changed or deleted: own folder, own database,
#  own customer-database prefix, own nginx site, own cron file, own SSL certificate.
#
#  On the server, as root:
#     git clone https://github.com/Shivamvats6/meethub.git /var/www/bookme21
#     cd /var/www/bookme21
#     DB_PASS='choose-a-new-db-password' SUPER_EMAIL='you@devobyte.in' SSL_EMAIL='you@devobyte.in' bash deploy/setup-bookme21.sh
#
#  Before running: GoDaddy DNS must have  A  @  45.13.59.233  (and A  www  45.13.59.233 if you want www).
# =====================================================================
set -Eeuo pipefail
export DOMAIN="${DOMAIN:-bookme21.com}"
export APP_DIR="${APP_DIR:-/var/www/bookme21}"
export DB_NAME="${DB_NAME:-bookme21_db}"
export DB_USER="${DB_USER:-bookme21_user}"
export TENANT_PREFIX="${TENANT_PREFIX:-bookme21_t_}"
export WWW_ALIAS="${WWW_ALIAS:-1}"

# safety: never point the new install at the existing meethub database
if [ "$DB_NAME" = "meethub_db" ] || [ "$TENANT_PREFIX" = "meethub_t_" ] || [ "$APP_DIR" = "/var/www/meethub" ]; then
  echo "Refusing to run: this would touch the existing meethub install."; exit 1
fi
if [ -z "${DB_PASS:-}" ]; then echo "Set DB_PASS='...' (a NEW password for the bookme21 database user)."; exit 1; fi

exec bash "$(dirname "${BASH_SOURCE[0]}")/setup-server.sh"
