# Scaling Guide

**Last Updated:** 2026-12-07  
**Status:** Ready for horizontal scaling up to ~5,000 req/sec; Kubernetes docs cover beyond that.

---

## Capacity Reference

| Stage | Orders/day | Peak req/sec | Infrastructure |
|-------|-----------|--------------|----------------|
| Dev/MVP | 1,000 | 350 | 1 app server (2 vCPU / 4 GB) |
| Month 1 | 2,000 | 700 | 2 app servers behind load balancer |
| Month 2 | 5,000 | 1,750 | Add read replicas to database |
| Month 3 | 10,000 | 3,500 | Database sharding or PgBouncer |
| Month 4+ | 10,000+ | 5,000+ | Kubernetes HPA |

**Scale trigger rules:**
- CPU > 70% sustained for 24 hours → consider vertical scale
- Single server at 80% CPU → add second app server
- Database read latency > 100 ms P95 → add read replica

---

## Vertical Scaling (single server upgrade)

**When:** Database CPU > 70% for 24 hours

**Server tiers:**

| Tier | vCPU | RAM | Disk | Expected throughput |
|------|------|-----|------|---------------------|
| Small | 4 | 8 GB | 50 GB | ~500 req/sec |
| Medium | 8 | 16 GB | 100 GB | ~2,000 req/sec |
| Large | 16 | 32 GB | 200 GB | ~5,000 req/sec |

**Procedure:**
1. Create snapshot of current server
2. Launch new instance with the target spec
3. Restore database from snapshot
4. Run smoke tests (`npm run test:e2e`)
5. Switch DNS / load-balancer target
6. Monitor for 4 hours (CPU, memory, error rate)
7. Keep old server as standby for 24 hours before decommissioning

---

## Horizontal Scaling (multiple app servers)

**When:** Single server consistently at 80% CPU

**Architecture:**

```
        ┌──────────────┐
        │ Load Balancer │  (Cloudflare / AWS ALB / nginx)
        └──────┬───────┘
               │
      ┌────────┴────────┐
      │                 │
 ┌────▼──┐         ┌────▼──┐
 │App #1 │   ...   │App #N │
 │(4 GB) │         │(4 GB) │
 └───┬───┘         └───┬───┘
     │                 │
     └────────┬────────┘
              │
         ┌────▼────┐
         │Database  │  (Primary)
         └──────────┘
```

**Requirements before adding servers:**
- Session storage must be in Redis, **not** in-memory (already uses JWT — stateless ✅)
- File uploads go to Cloudinary/Vercel Blob (not local disk) ✅

**Procedure:**
1. Build a golden image from the current working server
2. Launch second server from that image
3. Configure load balancer (round-robin, health check `/api/health`)
4. Run load test at 50 % traffic on each server
5. Monitor error rate and latency for 1 hour
6. Gradually add more servers as load grows

---

## Database Scaling (read replicas)

**When:** Read latency P95 > 100 ms, or DB CPU > 60 %

**Architecture:**

```
Write queries ──► Primary Database
                        │  (streaming replication)
                 ┌──────┴──────┐
                 │             │
           ┌─────▼──┐    ┌─────▼──┐
           │Replica 1│    │Replica 2│
           └─────────┘    └─────────┘
                 ▲               ▲
            Report queries   Dashboard queries
```

**Procedure:**
1. Enable streaming replication on the primary (Postgres `wal_level = replica`)
2. Create 2–3 read replicas (Neon branching, RDS read replica, etc.)
3. Add `DATABASE_READ_URL` env var pointing at a replica connection pool
4. Update read-heavy service functions (reports, analytics) to use the replica client
5. Monitor replication lag (target: < 100 ms)
6. Set up automated failover (Patroni or cloud-managed HA)

---

## Auto-Scaling with Kubernetes

For 10,000+ req/sec, deploy to Kubernetes and use Horizontal Pod Autoscaler:

```yaml
# k8s/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: oowapp-app
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: oowapp-app
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300   # wait 5 min before scaling down
    scaleUp:
      stabilizationWindowSeconds: 60    # react in 60 s to traffic spikes
```

---

## Scaling Checklists

### Before Scaling
- [ ] Monitor metrics for 48 hours
- [ ] Identify bottleneck (CPU / Memory / Disk / Network / DB)
- [ ] Run load test to simulate target traffic (`k6`, `artillery`)
- [ ] Document current baseline (CPU %, P95 latency, error rate)
- [ ] Plan rollback procedure

### Vertical Scaling
- [ ] Create server snapshot
- [ ] Launch larger instance
- [ ] Restore data / config
- [ ] Run smoke tests
- [ ] Switch load balancer
- [ ] Monitor for 4 hours
- [ ] Keep old server 24 hours for rollback

### Horizontal Scaling
- [ ] Set up second server from golden image
- [ ] Configure load balancer
- [ ] Test with 50 % traffic split
- [ ] Run load tests
- [ ] Monitor error rate and latency
- [ ] Add to monitoring dashboard
- [ ] Document new architecture

### Post-Scaling
- [ ] Update capacity documentation
- [ ] Review monitoring alert thresholds
- [ ] Plan next scaling trigger point
- [ ] Document lessons learned

---

## Load Testing

```bash
# k6 load test — ramp to 500 virtual users over 2 minutes
k6 run --vus 500 --duration 2m scripts/load-test.js

# artillery quick smoke test
npx artillery quick --count 100 --num 10 https://your-app.com/api/health
```

Target thresholds:
- Error rate < 1 %
- P95 latency < 1 s
- P99 latency < 2.5 s
