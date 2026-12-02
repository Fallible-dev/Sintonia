@echo off
rem Construye Cabina.exe (carpeta autonoma, sin Python ni ffmpeg instalados) y su zip portable.
rem Requisitos: pip install -r requirements.txt pyinstaller
rem Trabaja en %TEMP%\cabina-build para no chocar con OneDrive u otros sincronizadores.
rem Resultado:  %TEMP%\cabina-build\dist\Cabina\Cabina.exe   y   dist\Cabina-<version>-windows.zip
rem Despues, para el instalador: compilar tools\installer.iss con Inno Setup.
setlocal
set VERSION=0.3.0
set OUT=%TEMP%\cabina-build
cd /d "%~dp0.."
python -m PyInstaller --noconfirm --clean --windowed --name Cabina --icon "%CD%\Cabina.ico" ^
  --add-data "%CD%\web;web" --collect-binaries soundfile ^
  --exclude-module tkinter --exclude-module matplotlib --exclude-module librosa --exclude-module numba ^
  --exclude-module pandas --exclude-module IPython --exclude-module pytest --exclude-module torch ^
  --exclude-module sklearn --exclude-module llvmlite ^
  --distpath "%OUT%\dist" --workpath "%OUT%\work" --specpath "%OUT%" cabina.py
if errorlevel 1 (echo FALLO la construccion & exit /b 1)
if not exist dist mkdir dist
python -c "import shutil; shutil.make_archive(r'dist\Cabina-%VERSION%-windows', 'zip', r'%OUT%\dist', 'Cabina')"
if errorlevel 1 (echo FALLO al comprimir & exit /b 1)
echo Listo: %OUT%\dist\Cabina\Cabina.exe  y  dist\Cabina-%VERSION%-windows.zip
