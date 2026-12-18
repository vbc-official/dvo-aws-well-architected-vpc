<#
.SYNOPSIS
PowerShell runner for standalone skill repository dvo-aws-well-architected-vpc.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/dvo-aws-well-architected-vpc'
)

$ErrorActionPreference = 'Stop'
$SkillId = '134'
$SkillSlug = 'dvo-aws-well-architected-vpc'
$RepoUrl = 'https://github.com/vbc-official/dvo-aws-well-architected-vpc.git'

$RequiredInputs = @(
    @{ Field = 'Region & AZ Count'; Detail = 'AWS region and number of Availability Zones (2 or 3 for production).' },
    @{ Field = 'CIDR Plan'; Detail = 'Non-overlapping IPv4 CIDR block (e.g., 10.20.0.0/16) and peering/VPN constraints.' },
    @{ Field = 'Workload & Data Services'; Detail = 'ALB/NLB, EKS/ECS/EC2, RDS/ElastiCache, and AWS APIs accessed (S3, ECR, Secrets Manager).' },
    @{ Field = 'Compliance & Budget'; Detail = 'HA NAT Gateway requirement vs single-NAT dev cost optimization, and Flow Logs retention.' }
)
$Checklist = @(
    '3-tier multi-AZ CIDR allocation table and route table architecture',
    'VPC IaC module with S3/DynamoDB Gateway Endpoints configured',
    'Chained least-privilege Security Group definitions',
    'VPC Flow Logs enabled and Reachability Analyzer verification passed'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'AWS VPC Networking, Subnets, NAT Cost Control, and Security Groups'
            Category = 'Cloud, DevOps & Platform'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
