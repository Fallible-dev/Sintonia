# Cómo construir y publicar Sintonía

Nada de esto se ha subido a ningún sitio: el repositorio es solo local hasta que tú lo publiques.

## 1. Construir el ejecutable

```
pip install -r requirements.txt pyinstaller
tools\build.bat
```

Deja `%TEMP%\cabina-build\dist\Sintonia\Sintonia.exe` con su carpeta `_internal` (unos 70 MB) y, dentro del proyecto, `dist\Sintonia-<versión>-windows.zip`, que es esa misma carpeta comprimida: la versión portable, se descomprime y se ejecuta. La construcción se hace en la carpeta temporal para no chocar con OneDrive.

Es autónomo: no necesita Python ni ffmpeg en el equipo de destino. Decodifica MP3, FLAC, WAV y OGG con libsndfile; si el equipo tiene ffmpeg instalado, lo usa y admite además M4A y AAC.

## 2. Construir el instalador

Instala Inno Setup 6 (`winget install JRSoftware.InnoSetup`) y compila:

```
"%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" tools\installer.iss
```

Genera `dist\Sintonia-Setup-<versión>.exe`. Instala por usuario, sin permisos de administrador, con icono en el menú Inicio y desinstalador. Si Inno Setup se instaló para todos los usuarios, `ISCC.exe` está en `C:\Program Files (x86)\Inno Setup 6\`.

## 3. Publicar en GitHub

1. Crea un repositorio vacío en GitHub.
2. Enlázalo y sube el código:
   ```
   git remote add origin https://github.com/<usuario>/sintonia.git
   git push -u origin main
   ```
3. En GitHub: Releases → «Draft a new release» → etiqueta `v0.11.1` → adjunta `Sintonia-Setup-0.11.1.exe` y el `.zip` → publicar.

Los binarios no van dentro del repositorio (`dist/` está en `.gitignore`); se adjuntan a la *release*.

## Antes de publicar

- **Identidad en los commits.** Tu git no tiene nombre ni correo configurados, así que los commits iniciales van firmados con un autor neutro («Cabina», el nombre anterior de la app). Para que figure a tu nombre antes de subir: `git config user.name "Tu nombre"`, `git config user.email "tu@correo"` y `git commit --amend --reset-author --no-edit`. Lo que pongas ahí será público.
- **Aviso de Windows.** El instalador no va firmado, así que SmartScreen mostrará «editor desconocido» la primera vez. Quitarlo requiere un certificado de firma de código, de pago.
- **Versión.** Está en cuatro sitios: `server.py` (`VERSION`), `tools\build.bat` (`set VERSION`), `tools\installer.iss` (`AppVersion`) y `tools\version_info.txt` (lo que Windows muestra del .exe). Súbela en los cuatro en cada entrega.
- **Datos personales.** El repositorio no contiene música, base de datos ni rutas de tu equipo: la biblioteca y los ajustes viven en `%USERPROFILE%\.cabina` (la carpeta conserva el nombre anterior para no perder los datos al actualizar).
