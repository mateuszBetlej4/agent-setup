# Install Agent-Setup into a target project
param(
  [string]$Target = ".",
  [string]$Name = "Your Project",
  [string]$Slug = "your-project",
  [ValidateSet("generic", "next", "node-api", "python", "game", "monorepo", "fullstack")]
  [string]$Profile = "generic",
  [switch]$DryRun,
  [switch]$Force
)

$KitRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$Script = Join-Path $KitRoot "scripts\install-agent-setup.mjs"
$resolved = if (Test-Path $Target) { (Resolve-Path $Target).Path } else { $Target }
$args = @("--target", $resolved, "--name", $Name, "--slug", $Slug, "--profile", $Profile)
if ($Force) { $args += "--force" }
if ($DryRun) { $args += "--dry-run" }
node $Script @args
