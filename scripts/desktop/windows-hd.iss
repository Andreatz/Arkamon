; The game and its pages exceed the single-file NSIS limit.
[Setup]
AppId=com.arkamon.beta.hd
AppName=Arkamon HD
AppVersion=0.1.0
DefaultDirName={localappdata}\Programs\Arkamon HD
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\output\installers-hd
OutputBaseFilename=Arkamon-HD-Windows
SetupIconFile=..\..\src-tauri\icons\icon.ico
UninstallDisplayIcon={app}\arkamon.exe
Compression=none
DiskSpanning=yes
DiskSliceSize=1900000000
SlicesPerDisk=1
WizardStyle=modern
[Languages]
Name: "italian"; MessagesFile: "compiler:Languages\Italian.isl"
[Files]
Source: "..\..\src-tauri\target\release\arkamon.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\dist-desktop-hd-resources\*"; DestDir: "{app}\assets"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{autoprograms}\Arkamon HD"; Filename: "{app}\arkamon.exe"
Name: "{autodesktop}\Arkamon HD"; Filename: "{app}\arkamon.exe"
