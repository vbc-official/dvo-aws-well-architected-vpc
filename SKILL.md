---
name: dvo-aws-well-architected-vpc
description: >-
  Use when: Provisioning a new AWS environment or refactoring a flat VPC where databases sit in public subnets. Designs fault-tolerant, cost-efficient AWS VPC topologies with public/private/isolated subnets, VPC endpoints, security group chaining, and flow log auditing. Produces: 3-tier multi-AZ CIDR allocation table and route table architecture. | Kích hoạt khi cần: Thiết kế mạng AWS VPC, Subnet, tối ưu chi phí NAT và Security Group - Kiến trúc mạng AWS VPC chịu lỗi và tiết kiệm chi phí với subnet public/private/isolated, VPC endpoint, Security Group phân tầng và kiểm toán flow log..
---

# AWS VPC Networking, Subnets, NAT Cost Control, and Security Groups (Thiết kế mạng AWS VPC, Subnet, tối ưu chi phí NAT và Security Group)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Cloud, DevOps & Platform | **Repository:** `vbc-official/dvo-aws-well-architected-vpc`
> **VI Summary:** Kiến trúc mạng AWS VPC chịu lỗi và tiết kiệm chi phí với subnet public/private/isolated, VPC endpoint, Security Group phân tầng và kiểm toán flow log.

## 1. When to Use / Khi nào kích hoạt
- Provisioning a new AWS environment or refactoring a flat VPC where databases sit in public subnets.
- Monthly AWS bills show high NAT Gateway data processing charges for S3, DynamoDB, or ECR traffic.
- Eliminating overly permissive 0.0.0.0/0 security group rules and establishing multi-AZ resilience.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Place only load balancers, bastions, and NAT Gateways in public subnets; run application workloads in private subnets and databases in isolated subnets with zero internet route.
- Route S3 and DynamoDB traffic through free Gateway VPC Endpoints to eliminate NAT Gateway per-GB charges.
- Reference Security Group IDs as sources instead of broad CIDR blocks for east-west microservice traffic.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Region & AZ Count** | AWS region and number of Availability Zones (2 or 3 for production). |
| **CIDR Plan** | Non-overlapping IPv4 CIDR block (e.g., 10.20.0.0/16) and peering/VPN constraints. |
| **Workload & Data Services** | ALB/NLB, EKS/ECS/EC2, RDS/ElastiCache, and AWS APIs accessed (S3, ECR, Secrets Manager). |
| **Compliance & Budget** | HA NAT Gateway requirement vs single-NAT dev cost optimization, and Flow Logs retention. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Plan Non-Overlapping CIDR and 3-Tier Subnets
  - Carve /16 VPC CIDR into balanced /20 or /21 subnets across 2-3 AZs for public, private-app, and isolated-data tiers.
  - Reserve spare CIDR space for future subnets, Transit Gateway attachments, or EKS pod networking.

### Step 2: Configure Route Tables and NAT Strategy
  - Attach Internet Gateway to public route tables; map each private AZ subnet to its own AZ NAT Gateway in production (or 1 NAT in non-prod).
  - Keep isolated-data route tables local-only with no 0.0.0.0/0 route.

### Step 3: Deploy Gateway and Interface VPC Endpoints
  - Create free Gateway Endpoints for S3 and DynamoDB attached to all private and isolated route tables.
  - Evaluate Interface Endpoints (ECR, Secrets Manager, STS, CloudWatch Logs) where high data volume justifies hourly endpoint cost over NAT processing.

### Step 4: Enforce Least-Privilege Security Groups
  - Allow 443/80 only on the edge ALB Security Group; allow app SG ingress only from ALB SG; allow DB SG ingress only from app SG.
  - Restrict outbound rules where compliance requires strict egress control.

### Step 5: Enable VPC Flow Logs and Verify Connectivity
  - Enable VPC Flow Logs (REJECT or ALL) to S3 or CloudWatch Logs with lifecycle expiration.
  - Test routing with AWS VPC Reachability Analyzer and verify S3 traffic bypasses NAT Gateway.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- NAT vs Interface Endpoint break-even: NAT processing is ~$0.045/GB; an Interface Endpoint is ~$0.01/hr/AZ (~$7.30/mo/AZ) + $0.01/GB -> break-even at ~210 GB/mo per AZ.
- Gateway Endpoints (S3, DynamoDB) are $0/hr and $0/GB: always deploy them.
- Never assign public IPv4 addresses (map_public_ip_on_launch = false) to private or database subnets.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Using overlapping 10.0.0.0/16 CIDRs across environments, breaking future VPC Peering or Transit Gateway.
- [!] Routing all AZ private subnets through a single NAT Gateway in production, creating a single point of failure and cross-AZ data transfer fees.
- [!] Opening RDS security groups to the entire VPC CIDR instead of the specific application Security Group ID.

### Verification Checklist
- [ ] 3-tier multi-AZ CIDR allocation table and route table architecture
- [ ] VPC IaC module with S3/DynamoDB Gateway Endpoints configured
- [ ] Chained least-privilege Security Group definitions
- [ ] VPC Flow Logs enabled and Reachability Analyzer verification passed
