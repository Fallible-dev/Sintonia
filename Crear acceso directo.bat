@echo off
rem Crea el acceso directo "Sintonia" en el Escritorio apuntando a esta carpeta.
rem Vuelve a ejecutarlo si mueves la carpeta de sitio.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d = '%~dp0'.TrimEnd('\'); $py = (Get-Command pythonw -All -ErrorAction Stop | Where-Object { $_.Source -notmatch 'WindowsApps' } | Select-Object -First 1).Source; $s = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Sintonia.lnk'); $s.TargetPath = $py; $s.Arguments = 'cabina.py --app'; $s.WorkingDirectory = $d; $s.IconLocation = $d + '\Cabina.ico'; $s.Description = 'Sintonía'; $s.Save(); Write-Host 'Acceso directo Sintonía creado en el Escritorio.'"
if errorlevel 1 echo No se pudo crear: comprueba que Python esta instalado.
pause
