# Crea (o recrea) la base de datos ServiGest y carga estructura + datos de prueba.
# Uso:  .\crear_bd.ps1                      (localhost:5432, usuario postgres)
#       .\crear_bd.ps1 -Puerto 5433 -Usuario postgres -Base servigest
# Si el usuario tiene clave, definala antes:  $env:PGPASSWORD = 'su_clave'
param(
  [string]$Servidor = 'localhost',
  [int]$Puerto = 5432,
  [string]$Usuario = 'postgres',
  [string]$Base = 'servigest',
  [string]$PsqlBin = ''
)
$ErrorActionPreference = 'Continue'
$env:PGCLIENTENCODING = 'UTF8'
$env:PGOPTIONS = '-c client_min_messages=warning'  # oculta los NOTICE de DROP IF EXISTS

if (-not $PsqlBin) {
  $cmd = Get-Command psql -ErrorAction SilentlyContinue
  if ($cmd) { $PsqlBin = $cmd.Source }
  else {
    $PsqlBin = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
  }
}
if (-not $PsqlBin) { throw 'No se encontro psql. Instale PostgreSQL o indique -PsqlBin.' }

$dir = $PSScriptRoot
$conn = @('-h', $Servidor, '-p', $Puerto, '-U', $Usuario)

Write-Host "Recreando la base '$Base' en ${Servidor}:${Puerto}..."
& $PsqlBin @conn -d postgres -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS $Base WITH (FORCE);" -c "CREATE DATABASE $Base ENCODING 'UTF8';"
if ($LASTEXITCODE) { throw 'No se pudo crear la base de datos.' }

foreach ($script in '01_schema.sql', '02_seed.sql') {
  Write-Host "Ejecutando $script..."
  & $PsqlBin @conn -d $Base -v ON_ERROR_STOP=1 -q -f (Join-Path $dir $script)
  if ($LASTEXITCODE) { throw "Fallo $script" }
}
& $PsqlBin @conn -d $Base -f (Join-Path $dir '03_verificacion.sql')
Write-Host 'Base de datos lista.'
