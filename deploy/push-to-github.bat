@echo off
rem ============================================================
rem  First push of this project to GitHub (run once, on Windows).
rem  Double-click, or run from the project folder.
rem ============================================================
set "REMOTE=https://github.com/Shivamvats6/meethub.git"
cd /d "%~dp0.."
if not exist artisan (echo ERROR: run this from inside the Laravel project. & pause & exit /b 1)

rem files that must never go to git / must keep Linux line endings
findstr /C:"/public/uploads" .gitignore >nul 2>&1 || echo /public/uploads>>.gitignore
findstr /C:"/public/build" .gitignore >nul 2>&1 || echo /public/build>>.gitignore
findstr /C:"*.sh text eol=lf" .gitattributes >nul 2>&1 || echo *.sh text eol=lf>>.gitattributes

if not exist .git git init -b main
git remote get-url origin >nul 2>&1 || git remote add origin %REMOTE%
git add -A
git add --renormalize .
git ls-files --error-unmatch .env >nul 2>&1 && (echo STOP: .env is tracked by git. Run: git rm --cached .env & pause & exit /b 1)
git commit -m "BookMe21.com SaaS (meethub) with deployment setup"
git branch -M main
git push -u origin main
echo.
echo Pushed. Next: on the server run the commands from deploy\DEPLOY.md
pause
