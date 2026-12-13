# MediConnect AWS Deployment Checklist

Deploy in **Asia Pacific (Mumbai), `ap-south-1`**. This guide starts after the VPC, subnet pairs, routes, NAT/VPC endpoints, security groups, and private voice-recordings bucket have been created.

> Local development defaults to SQLite and local file storage. Production settings use PostgreSQL and private S3 when `DJANGO_ENV=production`; AWS resources and environment variables below are still required.

## 1. Prepare the Django backend for production

1. In `backend/requirements.txt`, add and test production dependencies:
   - Gunicorn
   - PostgreSQL driver (`psycopg`)
   - `django-storages` with its S3 support
   - WhiteNoise (for Django admin/static files)
2. Update `backend/mediconnect/settings.py` to:
   - Read PostgreSQL connection values from environment variables and use `django.db.backends.postgresql`.
   - Set `DEBUG=False`, `STATIC_ROOT`, and WhiteNoise middleware.
   - Configure private S3 media storage using the task's IAM role, not embedded AWS keys.
   - Read `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` from environment variables.
   - Enable secure proxy/HTTPS settings for traffic forwarded by the ALB.
3. Add a public, unauthenticated `GET /health/` endpoint returning HTTP 200. Configure the ALB target group's health check to use it. The health endpoint normalizes ALB's private-IP `Host` header only for `/health/`; keep `ALLOWED_HOSTS` restricted to the public API hostname.
4. Voice notes use private S3 objects and five-minute signed URLs in production. Uploads are limited to 10 MiB and validated as WebM, Ogg, or M4A audio. Keep S3 Block Public Access enabled and grant the ECS task role access only to the required bucket/prefix; API authorization must succeed before a signed URL is returned.
5. `backend/Dockerfile` installs requirements, collects static files, and runs:

   ```text
   gunicorn mediconnect.wsgi:application --bind 0.0.0.0:8000 --workers 2 --access-logfile - --error-logfile -
   ```

   Do not use Django's development `runserver` in ECS.

## 2. Create the remaining AWS resources

- **RDS PostgreSQL:** Create a DB subnet group from the two private subnets. Use encrypted storage, private access only, automatic backups (14 days), and deletion protection. Start with `db.t4g.medium` and 50 GB gp3; use Multi-AZ for production availability.
- **ECR:** Create a private repository such as `mediconnect-api`.
- **IAM:** Create an ECS task execution role for ECR image pulls and CloudWatch logs. Create a separate task role with least-privilege access to only the voice bucket/prefix.
- **Secrets Manager:** Store the Django secret key and database credentials. Do not put secrets in source control, Docker images, or frontend variables.
- **CloudWatch:** Create a log group with 30-day retention and alarms for task failures, high CPU/memory, ALB 5xx responses, and RDS storage/CPU.
- **Frontend hosting:** Create a separate private S3 bucket for the built React app and a CloudFront distribution with Origin Access Control. Do not use the voice bucket for frontend assets.
- **TLS/DNS:** Request an ACM certificate for the API hostname in `ap-south-1` for the ALB. For a CloudFront custom domain, request its ACM certificate in `us-east-1`. Add Route 53 records after validation.

## 3. Check network and security-group rules

- ALB: inbound HTTPS 443 from the internet; redirect HTTP 80 to HTTPS if enabled.
- ECS tasks: inbound TCP 8000 **only from the ALB security group**.
- RDS: inbound TCP 5432 **only from the ECS task security group**.
- RDS and ECS tasks must use private subnets; RDS must not have a public IP.
- S3: Block Public Access enabled; use encryption and the ECS task role.
- Ensure private tasks can reach ECR, CloudWatch Logs, Secrets Manager, and S3 through the configured endpoints or NAT.

## 4. Build and push the backend image

Install/configure Docker and AWS CLI locally, then authenticate:

```powershell
aws ecr get-login-password --region ap-south-1 |
  docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com
```

From the repository root:

```powershell
docker build -t mediconnect-api .\backend
docker tag mediconnect-api:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/mediconnect-api:latest
docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/mediconnect-api:latest
```

For ongoing deployments, use unique image tags (for example, the Git commit SHA) rather than reusing `latest`.

### Automatic deployment from GitHub

`.github/workflows/ci.yml` runs CI on pushes and pull requests. A push to `main` deploys to ECS only after both backend and frontend CI jobs pass. The deploy job uses the GitHub Environment named `mediconnect`, pushes an image tagged with the commit SHA, creates a new revision of the task definition currently used by the ECS service, updates the service, and waits for it to become stable. Configure the `mediconnect` environment with:

- **Environment secret** `AWS_ROLE_ARN`: ARN of an AWS IAM role trusted for GitHub OIDC from `repo:chandu-59/mediconnect:environment:mediconnect`.
- **Environment variables** `AWS_REGION=ap-south-1`, `ECR_REPOSITORY=mediconnect-django-api`, `ECS_CLUSTER=mediconnect-cluster`, `ECS_SERVICE=mediconnect-django-task-service-eqbcyqaj` (confirm this exact service name in ECS), and `ECS_CONTAINER_NAME=django-api`.

Restrict the `mediconnect` environment's deployment branches to `main`. Configure the IAM role's OIDC trust policy to require audience `sts.amazonaws.com` and the exact environment `sub` above. Grant only ECR push permissions for this repository, ECS describe/register/update permissions for the deployment, and `iam:PassRole` for the task's existing execution and task roles. No AWS access keys should be stored in GitHub. ECS task secrets and runtime environment are inherited from the current task definition; the workflow only changes its container image.

At minimum, the role needs `ecr:GetAuthorizationToken` on `*`; `ecr:BatchCheckLayerAvailability`, `ecr:CompleteLayerUpload`, `ecr:InitiateLayerUpload`, `ecr:PutImage`, and `ecr:UploadLayerPart` on the target repository; `ecs:DescribeServices`, `ecs:DescribeTaskDefinition`, `ecs:RegisterTaskDefinition`, and `ecs:UpdateService`; and `iam:PassRole` limited to the task's execution and task roles with `iam:PassedToService=ecs-tasks.amazonaws.com`.

## 5. Configure and deploy ECS

1. Create an ECS cluster using Fargate.
2. Create a task definition:
   - Linux/x86_64 unless the image is deliberately built for ARM.
   - Start with **1 vCPU / 2 GB RAM** and container port **8000**.
   - Use the ECR image, execution role, task role, and CloudWatch log group.
   - Inject secrets from Secrets Manager.
3. Set environment variables. At minimum:

   ```text
   DJANGO_ENV=production
   SECRET_KEY=<from Secrets Manager>
   ALLOWED_HOSTS=api.example.com
   CORS_ALLOWED_ORIGINS=https://app.example.com
   CSRF_TRUSTED_ORIGINS=https://app.example.com
   DB_NAME=<database name>
   DB_USER=<database user>
   DB_PASSWORD=<from Secrets Manager>
   DB_HOST=<RDS endpoint>
   DB_PORT=5432
   DB_SSLMODE=require
   DB_CONN_MAX_AGE=60
   AWS_STORAGE_BUCKET_NAME=<private voice bucket>
   AWS_S3_REGION_NAME=ap-south-1
   ```

   Django keeps `DEBUG=False`. The ECS task role must grant access only to the private voice bucket/prefix; do not set AWS access keys in the task environment. Add any other values required by the PostgreSQL/S3 settings added in Step 1. Never expose secrets as `VITE_*` variables.
4. Create an ALB target group for HTTP port 8000, with `/health/` as the health check. Create an HTTPS listener using the API certificate and forward to this target group.
5. Create the ECS service in the two private subnets, attach the ALB target group, and initially run one task for validation. For production availability, use at least two tasks across separate Availability Zones.
6. Run migrations as a **one-off ECS task** using the same image and environment, with command override:

   ```text
   python manage.py migrate
   ```

   Do not run migrations independently in every application task at startup.
7. Confirm targets are healthy, inspect CloudWatch logs, and test the API over HTTPS.

## 6. Build and publish the frontend

1. Set `VITE_API_BASE` to the final HTTPS API URL (for example, `https://api.example.com`) before building. Vite embeds this value at build time.
2. Build from `frontend/`:

   ```powershell
   npm ci
   npm run build
   ```

3. Upload the contents of `frontend/dist/` to the frontend S3 bucket.
4. Configure CloudFront to use the private bucket through Origin Access Control. For React Router paths, configure the distribution to serve `index.html` for SPA 403/404 responses.
5. Add the frontend domain to Django's CORS allowlist, then invalidate the CloudFront cache after releases.

## 7. Validate before real use

- Register and log in as a patient and doctor; verify JWT refresh works.
- Create, view, reschedule, and cancel appointments.
- Confirm each role can only access the records it is permitted to see.
- Upload and retrieve a voice recording; verify the S3 object remains private.
- Check `/health/`, HTTPS redirects, admin static files, CloudWatch logs, alarms, and database backups.
- Run `python manage.py check --deploy`, backend tests, and `npm run build`.
- Restore a database backup in a test environment before relying on backups.

## 8. Operational safeguards

- Add an AWS Budget and billing alerts before leaving resources running.
- Keep RDS backups, encryption, deletion protection, and S3 versioning/lifecycle policies enabled.
- Review IAM permissions, security-group ingress, and CloudTrail activity regularly.
- Use only synthetic data until authorization, privacy, and applicable healthcare/data-protection requirements have been reviewed.
- Do not migrate `backend/db.sqlite3` directly into production. Create the PostgreSQL schema with migrations and import data only through a planned, verified migration.
