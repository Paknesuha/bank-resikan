@echo off
title bank-resikan
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js belum terpasang. Lihat PANDUAN.md bagian 1. & pause & exit /b 1)
:ulang
node --no-warnings --env-file-if-exists=pengaturan.env server.js
echo.
echo Server berhenti. Dicoba lagi dalam 10 detik. Tekan Ctrl+C untuk keluar.
timeout /t 10 >nul
goto ulang
