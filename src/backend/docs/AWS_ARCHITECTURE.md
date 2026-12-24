# Atomica on AWS — "lean" architecture for a ~$25 budget

**Goal:** the best learning + demo value per dollar, then pause the project at ~$0/month.

## The decision

```text
Browser ──HTTPS──> Vercel (Next.js, free)
                      │  server-side rewrite  /v1/*
                      ▼
              api.<your-domain>  ──HTTPS──>  ONE EC2 instance (t4g.medium, ARM, 20 GB gp3)
                                              ├─ Caddy      (automatic HTTPS, only public ports 80/443)
                                              ├─ FastAPI    (the code in this zip)
                                              └─ PostgreSQL (Docker volume; pgvector image later for memory)
                                                       │
                                                       ▼  OpenAI-compatible HTTP (LLM_BASE_URL)
                       dev: mock / Ollama on laptop  →  demo: Hugging Face Inference Providers
                       optional finale: vLLM on a GPU *spot* instance for a few hours
```

| Piece | Choice | Why |
|---|---|---|
| Frontend | Vercel Hobby (free) | $0, native Next.js. AWS Amplify is a later learning swap. |
| Backend + DB | 1 × EC2 `t4g.medium` + Docker Compose | One bill line, you learn Linux/Docker/networking/security groups. |
| HTTPS | Caddy container | Automatic certificates, no load balancer needed. |
| Access to the box | SSM Session Manager (no SSH port) | Free, no key files, smaller attack surface. |
| LLM | Provider switch by env vars | Same code for mock, Ollama, Hugging Face router, vLLM. |
| GPU | **Not always-on.** Spot burst of 3–6 h at the very end | An always-on GPU would burn the whole budget in days. |

## Rough costs (my estimates from AWS list prices — verify in the AWS Pricing Calculator for your region)

| Item | ≈ per hour | ≈ always-on per month |
|---|---|---|
| EC2 t4g.medium | verify current rate | verify current monthly rate |
| Public IPv4 address (AWS now charges for it) | $0.005 | $3.7 |
| EBS gp3 20 GB (charged even when stopped) | — | $1.6 |
| **Total, always on** | | **≈ $17** |
| **Stopped when not demoing** (only EBS) | | **≈ $1.6** |

* Budget plan: develop **locally for $0** (steps 1–10 of the build). Deploy only when the app works.
  Run the server maybe 100–150 hours in total (≈ $3–5) plus EBS. That leaves most of the $25 for the second project.
* GPU: g4dn.xlarge is about $0.53/h on-demand ([source](https://www.thundercompute.com/blog/ec2-gpu-instances));
  spot is often 60–90% cheaper but not guaranteed. **New accounts usually start with a GPU quota of 0** — request an
  increase days before you need it.
* Hugging Face Inference Providers: free users get **no** monthly credits; you pay as you go by buying credits
  ([source](https://huggingface.co/docs/inference-providers/pricing)). Buy the smallest amount ($2–5).

## Services deliberately NOT used (each one can eat the whole budget)

| Service | Typical idle cost | Use instead |
|---|---|---|
| NAT Gateway | ≈ $32/month | Public subnet + security group |
| Application Load Balancer | ≈ $16/month | Caddy on the instance |
| RDS Postgres | ≈ $12+/month | Postgres in Docker on the same instance |
| ECS/Fargate + ALB, EKS | $20+/month | Docker Compose |
| SageMaker endpoint, OpenSearch, ElastiCache | $$ | vLLM spot burst / pgvector / in-memory |

## Guardrails (do these BEFORE launching anything)

1. Billing → **Budgets**: alerts at $5, $10, $20 (email).
2. Billing → check **Credits** for the real balance and expiry. AWS's own guide says new *Free Plan* accounts get
   $100 in credits and the plan **closes the account** when credits run out or after 6 months
   ([source](https://builder.aws.com/content/3Kkt4kNiDSUnO3n6db2weSNubzE/the-dollar0-aws-account-in-2026-free-plan-credits-guardrails)).
   If your account is on that plan you cannot be billed beyond the credits — but confirm what yours says.
3. Tag everything `project=atomica`. Check Billing → Cost Explorer every few days.
4. Never open the database port. Never commit `.env.prod`.

## Deploy runbook (when the app works locally)

1. **Region:** `ap-south-1` (Mumbai) for low latency from India (slightly pricier than us-east-1).
2. **EC2 → Launch instance:** Ubuntu 24.04 **ARM64**, `t4g.medium`, 20 GB gp3. IAM role with
   `AmazonSSMManagedInstanceCore`. No key pair. Security group inbound: TCP 80 and 443 from anywhere. Nothing else.
3. **Connect:** EC2 console → Connect → Session Manager. Install Docker:
   `sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git && sudo usermod -aG docker ubuntu`
   (log out/in).
4. **Code:** push this repository to GitHub, then on the server `git clone <repo> && cd <repo>/src/backend`.
5. **Config:** `cp deploy/.env.prod.example .env.prod`, then edit: strong `SECRET_KEY`
   (`python3 -c "import secrets;print(secrets.token_urlsafe(48))"`), `POSTGRES_PASSWORD`, `DOMAIN`,
   `ALLOWED_ORIGINS=https://<your-vercel-app>`.
6. **DNS:** point `DOMAIN` (a cheap domain, or a free dynamic-DNS name) to the instance's public IP.
   A stopped/started instance gets a **new** IP — update DNS each time (cheaper than an Elastic IP, which is charged too).
7. **Start:** `docker compose -f deploy/docker-compose.prod.yml --env-file .env.prod up -d --build`
8. **Verify:** `curl https://<DOMAIN>/v1/health`, then from your laptop `python scripts/smoke_test.py https://<DOMAIN>`.
9. **Vercel env vars:** `NEXT_PUBLIC_ATOMICA_DATA_MODE=api`,
   `NEXT_PUBLIC_ATOMICA_API_BASE_URL=` (empty: same-origin `/v1/*` proxy),
   `BACKEND_URL=https://atomica-api.duckdns.org`. Redeploy.
10. **Stop the instance** whenever you are not demoing (EC2 console → Instance state → Stop).

## Pause / teardown at ~$0

1. `deploy/backup.sh` → download the `.sql.gz` (Session Manager file transfer or `aws s3 cp` to a tiny bucket).
2. Terminate the instance, delete the EBS volume and any snapshots/Elastic IPs.
3. Next day: Billing → Bills must show ~$0/day. To resume: launch, clone, `restore.sh`, repoint DNS (~30 min).

## LLM upgrade path (no frontend changes at any step)

| Stage | `.env` |
|---|---|
| 1. Build & test | `LLM_PROVIDER=mock` |
| 2. Real model, free, on your laptop | Ollama → `LLM_PROVIDER=openai`, `LLM_BASE_URL=http://localhost:11434/v1`, `LLM_MODEL=<model you pulled>` |
| 3. Hosted demo | Hugging Face router → `LLM_BASE_URL=https://router.huggingface.co/v1`, `LLM_API_KEY=<HF token>`, `LLM_MODEL=<HF model id>` (confirm current values in HF docs) |
| 4. Portfolio finale | vLLM on a GPU spot instance → `LLM_BASE_URL=http://<gpu-host>:8000/v1`, `LLM_MODEL=<served model>` (keep the port private, e.g. VPC peering/SSH tunnel) |

Note: a pretrained model does not learn by itself. Personalisation = memory + context in the prompt (already built:
`app/services/ai/context.py`), later optionally LoRA fine-tuning on Kaggle.
