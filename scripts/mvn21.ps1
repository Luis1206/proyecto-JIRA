# Runs Maven with Java 21 scoped ONLY to this process (does not touch global JAVA_HOME)
param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$MavenArgs
)

$ErrorActionPreference = "Stop"

$jdk21 = Get-ChildItem "C:\Program Files\Eclipse Adoptium\jdk-21*" -Directory -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $jdk21) {
  throw "No se encontro JDK 21 en C:\Program Files\Eclipse Adoptium\jdk-21*. Verifica la instalacion."
}

$env:JAVA_HOME = $jdk21
$env:PATH = "$jdk21\bin;$env:PATH"

Push-Location (Join-Path $PSScriptRoot "..\fms-ops-portal-api")
try {
  & mvn @MavenArgs
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
