param([Parameter(Mandatory = $true)][string]$Message)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$branch = git branch --show-current
if ($LASTEXITCODE -ne 0 -or $branch -ne 'main') { throw 'Run from the main branch.' }
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { throw 'Existing staged changes must be committed first.' }
git add -- index.html assets blender vendor README.md AGENTS.md publish-game.ps1 .gitignore .gitattributes .github
if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Output 'No changes to publish.'; exit 0 }
git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw 'git commit failed.' }
git push origin main
if ($LASTEXITCODE -ne 0) { throw 'git push failed.' }
