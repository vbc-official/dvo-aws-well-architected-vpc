import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
