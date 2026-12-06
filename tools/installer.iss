; Instalador de Sintonía (antes Cabina DJ) para Windows (Inno Setup 6).
; 1) tools/build.bat  ->  %TEMP%/cabina-build/dist/Sintonia/
; 2) Compilar este archivo con Inno Setup  ->  dist\Sintonia-Setup-<version>.exe
; Instala por usuario (no pide permisos de administrador).

#define AppName "Sintonía"
#define AppVersion "0.11.0"
; tools/build.bat deja el ejecutable fuera del proyecto, en la carpeta temporal del usuario
#define Dist GetEnv("TEMP") + "\cabina-build\dist\Sintonia"

[Setup]
AppId={{6B0F2D0C-7C1E-4E0B-9D53-CAB1A0000001}
AppName={#AppName}
AppVersion={#AppVersion}
; en la lista de aplicaciones de Windows, solo el nombre (la versión ya sale en su columna)
AppVerName={#AppName}
UninstallDisplayName={#AppName}
AppPublisher=Sintonía
DefaultDirName={localappdata}\Programs\Sintonia
DefaultGroupName=Sintonía
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=Sintonia-Setup-{#AppVersion}
SetupIconFile=..\Cabina.ico
UninstallDisplayIcon={app}\Sintonia.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
LicenseFile=..\LICENSE

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#Dist}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[InstallDelete]
; restos de cuando se llamaba Cabina DJ (mismo AppId: esta versión la sustituye)
Type: files; Name: "{app}\Cabina.exe"
Type: files; Name: "{group}\Cabina DJ.lnk"
Type: files; Name: "{userdesktop}\Cabina DJ.lnk"

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\Sintonia.exe"
Name: "{userdesktop}\{#AppName}"; Filename: "{app}\Sintonia.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Sintonia.exe"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; La biblioteca analizada y los ajustes (%USERPROFILE%\.cabina) se conservan al desinstalar.
