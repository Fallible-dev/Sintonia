@echo off
rem Construye dist\Cabina\Cabina.exe (carpeta autonoma, sin Python ni ffmpeg instalados).
rem Requisitos: pip install -r requirements.txt pyinstaller
rem Despues, para el instalador: abrir tools\installer.iss con Inno Setup y compilar.
cd /d "%~dp0.."
python -m PyInstaller --noconfirm --clean --windowed --name Cabina --icon "%CD%\Cabina.ico" ^
  --add-data "%CD%\web;web" --collect-binaries soundfile ^
  --exclude-module tkinter --exclude-module matplotlib --exclude-module librosa --exclude-module numba ^
  --exclude-module pandas --exclude-module IPython --exclude-module pytest --exclude-module torch ^
  --exclude-module sklearn --exclude-module llvmlite ^
  --distpath dist --workpath "%TEMP%\cabina-build" --specpath "%TEMP%\cabina-build" cabina.py
if errorlevel 1 (echo FALLO la construccion & exit /b 1)
echo Listo: dist\Cabina\Cabina.exe
