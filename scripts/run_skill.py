#!/usr/bin/env python3
"""Python runner and input validator for dvo-aws-well-architected-vpc."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "134",
  "slug": "dvo-aws-well-architected-vpc",
  "title": "AWS VPC Networking, Subnets, NAT Cost Control, and Security Groups",
  "description": "Designs fault-tolerant, cost-efficient AWS VPC topologies with public/private/isolated subnets, VPC endpoints, security group chaining, and flow log auditing.",
  "category": "Cloud, DevOps & Platform",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Region & AZ Count",
      "detail": "AWS region and number of Availability Zones (2 or 3 for production)."
    },
    {
      "field": "CIDR Plan",
      "detail": "Non-overlapping IPv4 CIDR block (e.g., 10.20.0.0/16) and peering/VPN constraints."
    },
    {
      "field": "Workload & Data Services",
      "detail": "ALB/NLB, EKS/ECS/EC2, RDS/ElastiCache, and AWS APIs accessed (S3, ECR, Secrets Manager)."
    },
    {
      "field": "Compliance & Budget",
      "detail": "HA NAT Gateway requirement vs single-NAT dev cost optimization, and Flow Logs retention."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Plan Non-Overlapping CIDR and 3-Tier Subnets",
      "actions": [
        "Carve /16 VPC CIDR into balanced /20 or /21 subnets across 2-3 AZs for public, private-app, and isolated-data tiers.",
        "Reserve spare CIDR space for future subnets, Transit Gateway attachments, or EKS pod networking."
      ]
    },
    {
      "stepTitle": "Configure Route Tables and NAT Strategy",
      "actions": [
        "Attach Internet Gateway to public route tables; map each private AZ subnet to its own AZ NAT Gateway in production (or 1 NAT in non-prod).",
        "Keep isolated-data route tables local-only with no 0.0.0.0/0 route."
      ]
    },
    {
      "stepTitle": "Deploy Gateway and Interface VPC Endpoints",
      "actions": [
        "Create free Gateway Endpoints for S3 and DynamoDB attached to all private and isolated route tables.",
        "Evaluate Interface Endpoints (ECR, Secrets Manager, STS, CloudWatch Logs) where high data volume justifies hourly endpoint cost over NAT processing."
      ]
    },
    {
      "stepTitle": "Enforce Least-Privilege Security Groups",
      "actions": [
        "Allow 443/80 only on the edge ALB Security Group; allow app SG ingress only from ALB SG; allow DB SG ingress only from app SG.",
        "Restrict outbound rules where compliance requires strict egress control."
      ]
    },
    {
      "stepTitle": "Enable VPC Flow Logs and Verify Connectivity",
      "actions": [
        "Enable VPC Flow Logs (REJECT or ALL) to S3 or CloudWatch Logs with lifecycle expiration.",
        "Test routing with AWS VPC Reachability Analyzer and verify S3 traffic bypasses NAT Gateway."
      ]
    }
  ],
  "rules": [
    "NAT vs Interface Endpoint break-even: NAT processing is ~$0.045/GB; an Interface Endpoint is ~$0.01/hr/AZ (~$7.30/mo/AZ) + $0.01/GB -> break-even at ~210 GB/mo per AZ.",
    "Gateway Endpoints (S3, DynamoDB) are $0/hr and $0/GB: always deploy them.",
    "Never assign public IPv4 addresses (map_public_ip_on_launch = false) to private or database subnets."
  ],
  "pitfalls": [
    "Using overlapping 10.0.0.0/16 CIDRs across environments, breaking future VPC Peering or Transit Gateway.",
    "Routing all AZ private subnets through a single NAT Gateway in production, creating a single point of failure and cross-AZ data transfer fees.",
    "Opening RDS security groups to the entire VPC CIDR instead of the specific application Security Group ID."
  ],
  "checklist": [
    "3-tier multi-AZ CIDR allocation table and route table architecture",
    "VPC IaC module with S3/DynamoDB Gateway Endpoints configured",
    "Chained least-privilege Security Group definitions",
    "VPC Flow Logs enabled and Reachability Analyzer verification passed"
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
