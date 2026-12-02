; Instalador de Cabina para Windows (Inno Setup 6).
; 1) tools/build.bat  ->  %TEMP%/cabina-build/dist/Cabina/
; 2) Compilar este archivo con Inno Setup  ->  dist\Cabina-Setup-<version>.exe
; Instala por usuario (no pide permisos de administrador).

#define AppName "Cabina"
#define AppVersion "0.3.0"
; tools/build.bat deja el ejecutable fuera del proyecto, en la carpeta temporal del usuario
#define Dist GetEnv("TEMP") + "\cabina-build\dist\Cabina"

[Setup]
AppId={{6B0F2D0C-7C1E-4E0B-9D53-CAB1A0000001}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Cabina
DefaultDirName={localappdata}\Programs\Cabina
DefaultGroupName=Cabina
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=Cabina-Setup-{#AppVersion}
SetupIconFile=..\Cabina.ico
UninstallDisplayIcon={app}\Cabina.exe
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

[Icons]
Name: "{group}\Cabina"; Filename: "{app}\Cabina.exe"
Name: "{userdesktop}\Cabina"; Filename: "{app}\Cabina.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Cabina.exe"; Description: "{cm:LaunchProgram,Cabina}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; La biblioteca analizada y los ajustes (%USERPROFILE%\.cabina) se conservan al desinstalar.
