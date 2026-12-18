@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo  Imprenta Sanchez - Exportar datos
echo ==========================================
echo.
where python >nul 2>nul
if %errorlevel%==0 (
  python exportar-datos.py
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    py -3 exportar-datos.py
  ) else (
    echo ERROR: No se encontro Python. Instala Python 3 desde https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
  )
)
echo.
pause
