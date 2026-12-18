#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
