@echo off
rem Construye Sintonia.exe (carpeta autonoma, sin Python ni ffmpeg instalados) y su zip portable.
rem Requisitos: pip install -r requirements.txt pyinstaller
rem Trabaja en %TEMP%\cabina-build para no chocar con OneDrive u otros sincronizadores.
rem Resultado:  %TEMP%\cabina-build\dist\Sintonia\Sintonia.exe   y   dist\Sintonia-<version>-windows.zip
rem Despues, para el instalador: compilar tools\installer.iss con Inno Setup.
setlocal
set VERSION=0.11.1
set OUT=%TEMP%\cabina-build
cd /d "%~dp0.."
python -m PyInstaller --noconfirm --clean --windowed --name Sintonia --icon "%CD%\Cabina.ico" --version-file "%CD%\tools\version_info.txt" ^
  --add-data "%CD%\web;web" --add-data "%CD%\Cabina.ico;." --collect-binaries soundfile ^
  --exclude-module tkinter --exclude-module matplotlib --exclude-module librosa --exclude-module numba ^
  --exclude-module pandas --exclude-module IPython --exclude-module pytest --exclude-module torch ^
  --exclude-module sklearn --exclude-module llvmlite --exclude-module scipy ^
  --distpath "%OUT%\dist" --workpath "%OUT%\work" --specpath "%OUT%" cabina.py
if errorlevel 1 (echo FALLO la construccion & exit /b 1)
if not exist dist mkdir dist
python -c "import shutil; shutil.make_archive(r'dist\Sintonia-%VERSION%-windows', 'zip', r'%OUT%\dist', 'Sintonia')"
if errorlevel 1 (echo FALLO al comprimir & exit /b 1)
echo Listo: %OUT%\dist\Sintonia\Sintonia.exe  y  dist\Sintonia-%VERSION%-windows.zip
