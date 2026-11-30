from dataclasses import dataclass
from app.models import ComputeNode


@dataclass
class MatchResult:
    node: ComputeNode
    total_score: float
    cost_score: float
    performance_score: float
    reliability_score: float
    availability_score: float
    estimated_savings_pct: float
    reason: str


TIER_BONUS = {
    "enterprise": 100.0,
    "verified": 85.0,
    "unverified": 55.0,
}


def score_nodes(
    nodes: list[ComputeNode],
    min_vram_gb: float = 0.0,
    min_ram_gb: float = 4.0,
    min_cpu_cores: int = 2,
    max_price_per_hour: float = 10.0,
    gpu_required: bool = True,
    preferred_region: str | None = None,
) -> list[MatchResult]:
    """
    Intelligent Resource-Matching Engine:
    Filters eligible nodes by hard hardware & price constraints, then scores each
    candidate across 4 weighted dimensions:
      - Cost Efficiency (35%): Lower $/hr relative to budget & cloud reference
      - Performance Headroom (30%): VRAM, GPU count, CPU cores, RAM headroom
      - Trust & Reliability (20%): Reliability score + verification tier + Docker isolation
      - Availability & Load (15%): Online status, low current utilization, region affinity
    """
    candidates: list[MatchResult] = []

    for node in nodes:
        if node.status == "offline":
            continue
        if gpu_required and (node.gpu_count < 1 or node.vram_gb < min_vram_gb):
            continue
        if node.ram_gb < min_ram_gb:
            continue
        if node.cpu_cores < min_cpu_cores:
            continue
        if node.price_per_hour > max_price_per_hour:
            continue

        # 1. Cost efficiency score (0-100)
        budget_ratio = max(0.0, 1.0 - (node.price_per_hour / max(max_price_per_hour, 0.01)))
        savings_pct = 0.0
        if node.cloud_ref_price_per_hour > 0:
            savings_pct = max(0.0, (1.0 - node.price_per_hour / node.cloud_ref_price_per_hour) * 100.0)
        cost_score = min(100.0, (budget_ratio * 55.0) + (savings_pct * 0.45))

        # 2. Performance headroom score (0-100)
        vram_headroom = min(1.0, node.vram_gb / max(min_vram_gb, 8.0)) if gpu_required else 0.7
        ram_headroom = min(1.0, node.ram_gb / max(min_ram_gb * 2.0, 16.0))
        cpu_headroom = min(1.0, node.cpu_cores / max(min_cpu_cores * 2.0, 8.0))
        performance_score = (vram_headroom * 50.0 + ram_headroom * 25.0 + cpu_headroom * 25.0)

        # 3. Trust & Reliability score (0-100)
        tier_val = TIER_BONUS.get(node.verification_tier, 60.0)
        docker_val = 100.0 if node.docker_enabled else 70.0
        reliability_score = min(100.0, node.reliability_score * 0.55 + tier_val * 0.30 + docker_val * 0.15)

        # 4. Availability & current load score (0-100)
        status_val = 100.0 if node.status == "online" else 25.0  # busy nodes penalized heavily
        load_penalty = (node.current_cpu_util * 0.4 + node.current_gpu_util * 0.6) * 0.5
        region_bonus = 10.0 if (preferred_region and node.region == preferred_region) else 0.0
        availability_score = max(0.0, min(100.0, status_val - load_penalty + region_bonus))

        total_score = (
            cost_score * 0.35
            + performance_score * 0.30
            + reliability_score * 0.20
            + availability_score * 0.15
        )

        # Prefer real live nodes over demo nodes when scores are close
        if not node.is_demo:
            total_score = min(100.0, total_score + 4.0)

        reason_parts = [
            f"{savings_pct:.0f}% cheaper than cloud",
            f"{node.vram_gb:.0f}GB VRAM / {node.ram_gb:.0f}GB RAM",
            f"{node.verification_tier} tier",
        ]
        if not node.is_demo:
            reason_parts.append("live hardware node")

        candidates.append(
            MatchResult(
                node=node,
                total_score=round(total_score, 2),
                cost_score=round(cost_score, 1),
                performance_score=round(performance_score, 1),
                reliability_score=round(reliability_score, 1),
                availability_score=round(availability_score, 1),
                estimated_savings_pct=round(savings_pct, 1),
                reason=" · ".join(reason_parts),
            )
        )

    candidates.sort(key=lambda c: c.total_score, reverse=True)
    return candidates
