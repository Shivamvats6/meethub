#!/usr/bin/env bash
# =====================================================================
#  meethub / BookMe21.com - one-time server setup (safe to run again)
#
#  Run on the server as root, from inside the cloned project:
#     cd /var/www/meethub
#     DB_PASS='your-db-password' bash deploy/setup-server.sh
#
#  What it does: installs missing tools, creates the MySQL database + user,
#  writes .env, installs PHP/JS dependencies, builds the frontend, creates the
#  platform tables + super admin, adds an nginx/apache site for the domain,
#  turns on the scheduler (cron), gets a free SSL certificate and prepares an
#  SSH key for GitHub Actions auto-deploy.
#
#  Optional settings (environment variables):
#    DOMAIN        meethub.devobyte.in         APP_DIR     /var/www/meethub
#    REPO_URL      https://github.com/Shivamvats6/meethub.git   BRANCH  main
#    DB_NAME       meethub_db                  DB_USER     meethub_user
#    DB_PASS       (required, asked if missing; never stored in git)
#    SUPER_EMAIL / SUPER_NAME / SUPER_PASS   first platform admin (password is generated if empty)
#    SSL_EMAIL     email for Let's Encrypt notices
#    MYSQL_ROOT_PASS   only if root needs a password for MySQL
# =====================================================================
set -Eeuo pipefail
trap 'echo; echo "!! Stopped at line $LINENO. Fix the problem above and run this script again (it is safe to repeat)."' ERR

DOMAIN="${DOMAIN:-meethub.devobyte.in}"
APP_DIR="${APP_DIR:-/var/www/meethub}"
REPO_URL="${REPO_URL:-https://github.com/Shivamvats6/meethub.git}"
BRANCH="${BRANCH:-main}"
DB_NAME="${DB_NAME:-meethub_db}"
DB_USER="${DB_USER:-meethub_user}"
TENANT_PREFIX="${TENANT_PREFIX:-meethub_t_}"   # every customer database starts with this
WEB_USER="www-data"
WWW_ALIAS="${WWW_ALIAS:-0}"                      # 1 = also serve www.<DOMAIN> (needs a DNS A record for www too)
SLUG="$(basename "$APP_DIR")"                    # used to keep cron/key names of two installs apart
# "noreply@" mail domain: bookme21.com -> bookme21.com ; meethub.devobyte.in -> devobyte.in
MAIL_DOMAIN="$DOMAIN"; [ "$(printf '%s' "$DOMAIN" | tr -cd . | wc -c)" -ge 2 ] && MAIL_DOMAIN="${DOMAIN#*.}"

say()  { printf '\n\033[1;31m==> %s\033[0m\n' "$*"; }
ok()   { printf '   \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '   \033[33m! %s\033[0m\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }

[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo -i)."; exit 1; }
have apt-get || { echo "This script supports Ubuntu/Debian (apt) servers."; exit 1; }
export DEBIAN_FRONTEND=noninteractive

# ---------------------------------------------------------------- 1. code
say "1/10  Project files in $APP_DIR"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ "$HERE" != "$APP_DIR" ] && [ -f "$HERE/artisan" ] && [ ! -e "$APP_DIR/artisan" ]; then
  warn "Script was started from $HERE; using that folder as APP_DIR."
  APP_DIR="$HERE"
fi
have git || { apt-get update -y -qq; apt-get install -y -qq git; }
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch origin "$BRANCH" -q
  git -C "$APP_DIR" reset --hard "origin/$BRANCH" -q
  ok "Updated from $BRANCH"
elif [ -e "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null)" ]; then
  echo "$APP_DIR exists but is not a git checkout. Move it away or set APP_DIR."; exit 1
else
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  ok "Cloned $REPO_URL"
fi
cd "$APP_DIR"
[ -f artisan ] || { echo "artisan not found in $APP_DIR - is the full Laravel project pushed to git?"; exit 1; }

# ---------------------------------------------------------------- 2. tools
say "2/10  Required software"
apt-get update -y -qq
PKGS=(unzip curl rsync openssl ca-certificates)
have composer || PKGS+=(composer)
have mysql    || PKGS+=(mysql-server)
have php      || PKGS+=(php-cli)
apt-get install -y -qq "${PKGS[@]}"

PHPV="$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;')"
php -r 'exit(version_compare(PHP_VERSION,"8.2.0",">=")?0:1);' || { echo "PHP $PHPV is too old - Laravel 12 needs PHP 8.2+."; exit 1; }
MISSING=()
for pair in mbstring:mbstring xml:xml curl:curl zip:zip pdo_mysql:mysql bcmath:bcmath intl:intl; do
  mod="${pair%%:*}"; pkg="${pair##*:}"
  php -m | grep -qix "$mod" || MISSING+=("php${PHPV}-${pkg}")
done
if [ "${#MISSING[@]}" -gt 0 ]; then apt-get install -y -qq "${MISSING[@]}"; ok "Installed PHP extensions: ${MISSING[*]}"; fi
ok "PHP $PHPV, composer $(composer --version --no-ansi 2>/dev/null | awk '{print $3}')"

NODE_OK=0
if have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]; then
  NODE_OK=1
elif ! have node; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - >/dev/null 2>&1 && apt-get install -y -qq nodejs && NODE_OK=1 || warn "Could not install Node.js"
else
  warn "Node $(node -v) is older than 18; leaving it alone (the frontend will be built by GitHub Actions instead)."
fi
[ "$NODE_OK" = 1 ] && ok "Node $(node -v)"

# ---------------------------------------------------------------- 3. database
say "3/10  MySQL database"
if [ -z "${DB_PASS:-}" ] && [ -f .env ]; then DB_PASS="$(grep -E '^DB_PASSWORD=' .env | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')"; fi
if [ -z "${DB_PASS:-}" ]; then read -rsp "Choose the MySQL password for user $DB_USER: " DB_PASS; echo; fi
[ -n "$DB_PASS" ] || { echo "A database password is required."; exit 1; }

systemctl enable --now mysql >/dev/null 2>&1 || systemctl enable --now mariadb >/dev/null 2>&1 || true
MYSQL=(mysql -uroot); [ -n "${MYSQL_ROOT_PASS:-}" ] && MYSQL=(mysql -uroot "-p${MYSQL_ROOT_PASS}")
"${MYSQL[@]}" -e "SELECT 1" >/dev/null 2>&1 || { echo "Cannot log in to MySQL as root. Re-run with MYSQL_ROOT_PASS='...' in front of the command."; exit 1; }

SQLPASS="${DB_PASS//\\/\\\\}"; SQLPASS="${SQLPASS//\'/\\\'}"
ESC_PREFIX="${TENANT_PREFIX//_/\\_}"
"${MYSQL[@]}" <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${SQLPASS}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${SQLPASS}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
GRANT ALL PRIVILEGES ON \`${ESC_PREFIX}%\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL
ok "Database $DB_NAME + user $DB_USER ready (customer databases will be named ${TENANT_PREFIX}<customer>)"

# ---------------------------------------------------------------- 4. .env
say "4/10  Environment file"
dq() { local v="$1"; v="${v//\\/\\\\}"; v="${v//\"/\\\"}"; v="${v//\$/\\\$}"; printf '"%s"' "$v"; }
setenv() { # setenv KEY VALUE  (replace or append)
  local k="$1" v="$2"
  if grep -qE "^${k}=" .env; then
    local esc="${v//\\/\\\\}"; esc="${esc//&/\\&}"; esc="${esc//|/\\|}"
    sed -i "s|^${k}=.*|${k}=${esc}|" .env
  else printf '%s=%s\n' "$k" "$v" >> .env; fi
}
if [ ! -f .env ]; then
  cat > .env <<ENV
APP_NAME=BookMe21.com
APP_ENV=production
APP_KEY=
APP_DEBUG=false
APP_URL=http://${DOMAIN}

LOG_CHANNEL=stack
LOG_LEVEL=warning

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=${DB_NAME}
DB_USERNAME=${DB_USER}
DB_PASSWORD=$(dq "$DB_PASS")

TENANCY_DB_PREFIX=${TENANT_PREFIX}

SESSION_DRIVER=database
SESSION_LIFETIME=120
QUEUE_CONNECTION=database
CACHE_STORE=database
FILESYSTEM_DISK=local

MAIL_MAILER=log
MAIL_FROM_ADDRESS="noreply@${MAIL_DOMAIN}"
MAIL_FROM_NAME="BookMe21.com"
ENV
  ok "Created .env"
else
  setenv DB_DATABASE "$DB_NAME"; setenv DB_USERNAME "$DB_USER"; setenv DB_PASSWORD "$(dq "$DB_PASS")"
  setenv TENANCY_DB_PREFIX "$TENANT_PREFIX"; setenv APP_ENV production; setenv APP_DEBUG false
  ok "Updated database settings in existing .env"
fi
chown root:"$WEB_USER" .env   # php-fpm runs as www-data and must be able to read it
chmod 640 .env

# ---------------------------------------------------------------- 5. dependencies
say "5/10  PHP dependencies"
export COMPOSER_ALLOW_SUPERUSER=1
composer install --no-dev --optimize-autoloader --no-interaction --no-progress
grep -qE '^APP_KEY=base64:' .env || php artisan key:generate --force
mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache public/uploads
ok "Composer done"

say "6/10  Frontend build"
if [ -f public/build/manifest.json ]; then
  ok "public/build already exists - skipped"
elif [ "$NODE_OK" = 1 ]; then
  export NODE_OPTIONS="--max-old-space-size=1024"
  (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npm run build
  ok "Frontend built"
else
  warn "No usable Node.js. Run the 'Deploy' workflow in GitHub Actions once - it builds the frontend and uploads it."
fi

# ---------------------------------------------------------------- 7. platform install
say "7/10  Platform tables and super admin"
SUPER_NAME="${SUPER_NAME:-Platform Owner}"
if [ -z "${SUPER_EMAIL:-}" ]; then read -rp "Super admin email (you will sign in at /super with this): " SUPER_EMAIL; fi
GENERATED=0
if [ -z "${SUPER_PASS:-}" ]; then SUPER_PASS="$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-16)Aa1"; GENERATED=1; fi
php artisan saas:install --force --name="$SUPER_NAME" --email="$SUPER_EMAIL" --password="$SUPER_PASS"
php artisan tenants:migrate
php artisan view:cache >/dev/null 2>&1 || true

chown -R "$WEB_USER:$WEB_USER" storage bootstrap/cache public/uploads
chmod -R ug+rwX storage bootstrap/cache public/uploads

# ---------------------------------------------------------------- 8. web server
say "8/10  Web server site for $DOMAIN"
LISTENER="$(ss -ltnp 2>/dev/null | awk '$4 ~ /:80$/' | grep -oE 'nginx|apache2|httpd' | head -1 || true)"
if   [ "$LISTENER" = "nginx" ];  then WS=nginx
elif [ "$LISTENER" = "apache2" ] || [ "$LISTENER" = "httpd" ]; then WS=apache
elif systemctl is-active --quiet nginx; then WS=nginx
elif systemctl is-active --quiet apache2; then WS=apache
else apt-get install -y -qq nginx; WS=nginx; fi
ok "Using $WS"

if [ "$WS" = nginx ]; then
  SOCK="/run/php/php${PHPV}-fpm.sock"
  if [ ! -S "$SOCK" ]; then
    SOCK="$(ls /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -1 || true)"
    if [ -z "$SOCK" ]; then apt-get install -y -qq "php${PHPV}-fpm"; systemctl enable --now "php${PHPV}-fpm"; SOCK="/run/php/php${PHPV}-fpm.sock"; fi
  fi
  WWW_NAMES=""; [ "$WWW_ALIAS" = 1 ] && WWW_NAMES=" www.${DOMAIN}"
  CONF="/etc/nginx/sites-available/${DOMAIN}"
  # Certbot rewrites this file when it adds HTTPS, so only (re)write it if it is not there yet.
  if [ ! -f "$CONF" ]; then
  cat > "$CONF" <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN}${WWW_NAMES};
    root ${APP_DIR}/public;
    index index.php;
    charset utf-8;
    client_max_body_size 12M;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    location / { try_files \$uri \$uri/ /index.php?\$query_string; }

    location ~ \.php\$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:${SOCK};
    }
    # uploaded logos/favicons must never be executed
    location ~* ^/uploads/.*\.(php|phtml|phar)\$ { return 403; }
    location ~ /\.(?!well-known).* { deny all; }
    access_log /var/log/nginx/${DOMAIN}.access.log;
    error_log  /var/log/nginx/${DOMAIN}.error.log;
}
NGINX
  fi
  ln -sf "$CONF" "/etc/nginx/sites-enabled/${DOMAIN}"
  nginx -t && systemctl reload nginx
else
  WWW_APACHE=""; [ "$WWW_ALIAS" = 1 ] && WWW_APACHE="ServerAlias www.${DOMAIN}"
  a2enmod rewrite headers >/dev/null 2>&1 || true
  CONF="/etc/apache2/sites-available/${DOMAIN}.conf"
  if [ ! -f "$CONF" ]; then
  cat > "$CONF" <<APACHE
<VirtualHost *:80>
    ServerName ${DOMAIN}
    ${WWW_APACHE}
    DocumentRoot ${APP_DIR}/public
    <Directory ${APP_DIR}/public>
        AllowOverride All
        Require all granted
        Options -Indexes +FollowSymLinks
    </Directory>
    <DirectoryMatch "^${APP_DIR}/public/uploads">
        <FilesMatch "\.(php|phtml|phar)\$">
            Require all denied
        </FilesMatch>
    </DirectoryMatch>
    ErrorLog \${APACHE_LOG_DIR}/${DOMAIN}.error.log
    CustomLog \${APACHE_LOG_DIR}/${DOMAIN}.access.log combined
</VirtualHost>
APACHE
  fi
  a2ensite "${DOMAIN}.conf" >/dev/null
  apache2ctl configtest && systemctl reload apache2
fi

# ---------------------------------------------------------------- 9. scheduler + SSL
say "9/10  Scheduler (cron) and SSL"
cat > "/etc/cron.d/${SLUG}" <<CRON
# ${SLUG}: reminders, workflows and queued jobs run through Laravel's scheduler
* * * * * ${WEB_USER} cd ${APP_DIR} && $(command -v php) artisan schedule:run >> /dev/null 2>&1
CRON
chmod 644 "/etc/cron.d/${SLUG}"
ok "Cron added (runs every minute)"

SERVER_IP="$(curl -4 -fsS --max-time 8 https://api.ipify.org 2>/dev/null || true)"
DNS_IP="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}' || true)"
SSL_DONE=0
if [ -n "$SERVER_IP" ] && [ "$DNS_IP" = "$SERVER_IP" ]; then
  if ! have certbot; then
    if [ "$WS" = nginx ]; then apt-get install -y -qq certbot python3-certbot-nginx; else apt-get install -y -qq certbot python3-certbot-apache; fi
  fi
  MAILARG=(--register-unsafely-without-email); [ -n "${SSL_EMAIL:-}" ] && MAILARG=(-m "$SSL_EMAIL")
  PLUGIN=--nginx; [ "$WS" = apache ] && PLUGIN=--apache
  CERT_DOMAINS=(-d "$DOMAIN")
  if [ "$WWW_ALIAS" = 1 ]; then
    WWW_IP="$(getent ahostsv4 "www.$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}' || true)"
    if [ "$WWW_IP" = "$SERVER_IP" ]; then CERT_DOMAINS+=(-d "www.$DOMAIN"); else warn "www.$DOMAIN does not point to this server yet - certificate covers $DOMAIN only."; fi
  fi
  if certbot "$PLUGIN" "${CERT_DOMAINS[@]}" --non-interactive --agree-tos "${MAILARG[@]}" --redirect; then
    SSL_DONE=1; ok "HTTPS enabled for $DOMAIN"
  else warn "Certbot failed - the site works on http for now."; fi
else
  warn "DNS for $DOMAIN points to '${DNS_IP:-nothing}' but this server is '${SERVER_IP:-unknown}'."
  warn "Add an A record  ${DOMAIN%%.*}  ->  ${SERVER_IP:-45.13.59.233}  at your DNS provider, wait a few minutes, then run this script again to get HTTPS."
fi
if [ "$SSL_DONE" = 1 ]; then setenv APP_URL "https://${DOMAIN}"; setenv SESSION_SECURE_COOKIE true
else setenv APP_URL "http://${DOMAIN}"; fi
php artisan config:clear >/dev/null 2>&1 || true
chown -R "$WEB_USER:$WEB_USER" storage bootstrap/cache

# ---------------------------------------------------------------- 10. CI/CD key
say "10/10 Key for GitHub Actions auto-deploy"
KEY="/root/.ssh/${SLUG}_actions"
mkdir -p /root/.ssh && chmod 700 /root/.ssh
if [ ! -f "$KEY" ]; then
  ssh-keygen -t ed25519 -N "" -C "github-actions-${SLUG}" -f "$KEY" -q
  cat "$KEY.pub" >> /root/.ssh/authorized_keys
  chmod 600 /root/.ssh/authorized_keys
  ok "Created deploy key"
  SHOW_KEY=1
else ok "Deploy key already exists"; SHOW_KEY=0; fi

# ---------------------------------------------------------------- summary
SCHEME=http; [ "$SSL_DONE" = 1 ] && SCHEME=https
echo
printf '\033[1;32m=========================  DONE  =========================\033[0m\n'
echo "  Site:            ${SCHEME}://${DOMAIN}"
echo "  Platform admin:  ${SCHEME}://${DOMAIN}/super"
echo "  Admin email:     ${SUPER_EMAIL}"
[ "$GENERATED" = 1 ] && echo "  Admin password:  ${SUPER_PASS}   <- shown only now, change it after login"
echo "  Database:        ${DB_NAME}  (user ${DB_USER})"
echo
if [ "$SHOW_KEY" = 1 ]; then
  echo "GitHub secrets (repo -> Settings -> Secrets and variables -> Actions -> New repository secret):"
  echo "  SERVER_HOST      ${SERVER_IP:-45.13.59.233}"
  echo "  SERVER_USER      root"
  echo "  SSH_PRIVATE_KEY  (copy everything between the lines below, including BEGIN/END)"
  echo "------------------------------------------------------------"
  cat "$KEY"
  echo "------------------------------------------------------------"
fi
