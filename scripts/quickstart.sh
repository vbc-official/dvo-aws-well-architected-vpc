#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="134"
SKILL_SLUG="dvo-aws-well-architected-vpc"
REPO_URL="https://github.com/vbc-official/dvo-aws-well-architected-vpc.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Region & AZ Count" "AWS region and number of Availability Zones (2 or 3 for production)."
  printf '  - %s: %s\n' "CIDR Plan" "Non-overlapping IPv4 CIDR block (e.g., 10.20.0.0/16) and peering/VPN constraints."
  printf '  - %s: %s\n' "Workload & Data Services" "ALB/NLB, EKS/ECS/EC2, RDS/ElastiCache, and AWS APIs accessed (S3, ECR, Secrets Manager)."
  printf '  - %s: %s\n' "Compliance & Budget" "HA NAT Gateway requirement vs single-NAT dev cost optimization, and Flow Logs retention."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] 3-tier multi-AZ CIDR allocation table and route table architecture"
  printf '%s\n' "2. [ ] VPC IaC module with S3/DynamoDB Gateway Endpoints configured"
  printf '%s\n' "3. [ ] Chained least-privilege Security Group definitions"
  printf '%s\n' "4. [ ] VPC Flow Logs enabled and Reachability Analyzer verification passed"
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --playbook)
    printf 'Workflow Playbook for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. Plan Non-Overlapping CIDR and 3-Tier Subnets"
  printf '   - %s\n' "Carve /16 VPC CIDR into balanced /20 or /21 subnets across 2-3 AZs for public, private-app, and isolated-data tiers."
  printf '   - %s\n' "Reserve spare CIDR space for future subnets, Transit Gateway attachments, or EKS pod networking."
  printf '%s\n' "2. Configure Route Tables and NAT Strategy"
  printf '   - %s\n' "Attach Internet Gateway to public route tables; map each private AZ subnet to its own AZ NAT Gateway in production (or 1 NAT in non-prod)."
  printf '   - %s\n' "Keep isolated-data route tables local-only with no 0.0.0.0/0 route."
  printf '%s\n' "3. Deploy Gateway and Interface VPC Endpoints"
  printf '   - %s\n' "Create free Gateway Endpoints for S3 and DynamoDB attached to all private and isolated route tables."
  printf '   - %s\n' "Evaluate Interface Endpoints (ECR, Secrets Manager, STS, CloudWatch Logs) where high data volume justifies hourly endpoint cost over NAT processing."
  printf '%s\n' "4. Enforce Least-Privilege Security Groups"
  printf '   - %s\n' "Allow 443/80 only on the edge ALB Security Group; allow app SG ingress only from ALB SG; allow DB SG ingress only from app SG."
  printf '   - %s\n' "Restrict outbound rules where compliance requires strict egress control."
  printf '%s\n' "5. Enable VPC Flow Logs and Verify Connectivity"
  printf '   - %s\n' "Enable VPC Flow Logs (REJECT or ALL) to S3 or CloudWatch Logs with lifecycle expiration."
  printf '   - %s\n' "Test routing with AWS VPC Reachability Analyzer and verify S3 traffic bypasses NAT Gateway."
    printf '\nRules & Guardrails:\n'
  printf '  * %s\n' "NAT vs Interface Endpoint break-even: NAT processing is ~$0.045/GB; an Interface Endpoint is ~$0.01/hr/AZ (~$7.30/mo/AZ) + $0.01/GB -> break-even at ~210 GB/mo per AZ."
  printf '  * %s\n' "Gateway Endpoints (S3, DynamoDB) are $0/hr and $0/GB: always deploy them."
  printf '  * %s\n' "Never assign public IPv4 addresses (map_public_ip_on_launch = false) to private or database subnets."
    ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
