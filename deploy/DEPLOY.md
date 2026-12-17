# Going live: meethub.devobyte.in

Server: Ubuntu VPS, project folder `/var/www/meethub`, GitHub repo `Shivamvats6/meethub`.
Never put passwords in this repository.

## 1. DNS (once)
At your DNS provider for `devobyte.in` add an **A record**: name `meethub`, value `45.13.59.233`.

## 2. Push the project to GitHub (once, on your PC)
Double-click `deploy\push-to-github.bat` (or run it from the project folder). It checks `.env` is not uploaded,
keeps `.sh` files in Linux format and pushes to `main`.

## 3. Set up the server (once)
```bash
cd /var/www
git clone https://github.com/Shivamvats6/meethub.git
cd meethub
DB_PASS='YOUR_DB_PASSWORD' SUPER_EMAIL='you@example.com' SSL_EMAIL='you@example.com' bash deploy/setup-server.sh
```
It creates the database `meethub_db` + user, `.env`, installs everything, builds the frontend, creates the platform
tables and the super admin, adds the nginx/apache site, enables the scheduler cron and HTTPS (needs step 1 done).
It is safe to run again (for example after DNS is ready, to get HTTPS).

At the end it prints three values for GitHub: `SERVER_HOST`, `SERVER_USER`, `SSH_PRIVATE_KEY`.

## 4. Auto-deploy (CI/CD)
GitHub repo -> Settings -> Secrets and variables -> Actions -> New repository secret. Add the three values above.
From now on every `git push` to `main` runs `.github/workflows/deploy.yml`: checks -> build frontend -> upload -> `deploy/deploy.sh`
(pull, composer, migrations for the platform and every customer database, caches, restart).
You can also run it by hand: Actions tab -> "Deploy to meethub.devobyte.in" -> Run workflow.

## Handy commands (on the server)
```bash
bash /var/www/meethub/deploy/deploy.sh              # update by hand
tail -n 80 /var/www/meethub/storage/logs/laravel.log # errors
php artisan saas:reset-super you@example.com          # forgot super admin password
```

## Notes
* Customer databases are named `meethub_t_<customer>`; the MySQL user may only touch those and `meethub_db`.
* Change the DB password later: change it in MySQL (`ALTER USER`) and in `/var/www/meethub/.env` (`DB_PASSWORD`).
* Private repo? Add a GitHub *deploy key* for the server and clone with `git@github.com:Shivamvats6/meethub.git`.
* OAuth redirect URLs (Google/Zoom/...) become `https://meethub.devobyte.in/oauth/<provider>/callback`.
