@echo off
title Build - Projeto
cd /d "%~dp0"

echo.
echo ========================================
echo   Instalando dependencias e fazendo build...
echo ========================================
echo.

npm install && npm run build

echo.
echo ========================================
if %errorlevel% equ 0 (
    echo   Build concluido com sucesso!
) else (
    echo   Ocorreu um erro no processo.
)
echo ========================================
echo.
pause