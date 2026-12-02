# Cómo construir y publicar Cabina

Nada de esto se ha subido a ningún sitio: el repositorio es solo local hasta que tú lo publiques.

## 1. Construir el ejecutable

```
pip install -r requirements.txt pyinstaller
tools\build.bat
```

Deja `dist\Cabina\Cabina.exe` y su carpeta `_internal` (unos 140 MB). Es autónomo: no necesita Python ni ffmpeg en el equipo de destino. Decodifica MP3, FLAC, WAV y OGG con libsndfile; si el equipo tiene ffmpeg instalado, lo usa y admite además M4A y AAC.

`dist\Cabina-<versión>-windows.zip` es la misma carpeta comprimida: versión portable, se descomprime y se ejecuta.

## 2. Construir el instalador

Instala Inno Setup 6 (`winget install JRSoftware.InnoSetup`) y compila:

```
"%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" tools\installer.iss
```

Genera `dist\Cabina-Setup-<versión>.exe`. Instala por usuario, sin permisos de administrador, con icono en el menú Inicio y desinstalador. Si Inno Setup se instaló para todos los usuarios, `ISCC.exe` está en `C:\Program Files (x86)\Inno Setup 6\`.

## 3. Publicar en GitHub

1. Crea un repositorio vacío en GitHub.
2. Enlázalo y sube el código:
   ```
   git remote add origin https://github.com/<usuario>/cabina.git
   git push -u origin main
   ```
3. En GitHub: Releases → «Draft a new release» → etiqueta `v0.3.0` → adjunta `Cabina-Setup-0.3.0.exe` y el `.zip` → publicar.

Los binarios no van dentro del repositorio (`dist/` está en `.gitignore`); se adjuntan a la *release*.

## Antes de publicar

- **Identidad en los commits.** Tu git no tiene nombre ni correo configurados, así que el commit inicial va firmado con un autor neutro («Cabina»). Para que figure a tu nombre antes de subir: `git config user.name "Tu nombre"`, `git config user.email "tu@correo"` y `git commit --amend --reset-author --no-edit`. Lo que pongas ahí será público.
- **Aviso de Windows.** El instalador no va firmado, así que SmartScreen mostrará «editor desconocido» la primera vez. Quitarlo requiere un certificado de firma de código, de pago.
- **Versión.** Está en `tools\installer.iss` (`AppVersion`). Súbela en cada entrega.
- **Datos personales.** El repositorio no contiene música, base de datos ni rutas de tu equipo: la biblioteca y los ajustes viven en `%USERPROFILE%\.cabina`.
