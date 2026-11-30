import datetime
from pydantic import BaseModel, ConfigDict, Field


# --- Auth ---
class UserCreate(BaseModel):
    email: str = Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="both", pattern="^(consumer|provider|both)$")


class UserLogin(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    name: str
    role: str
    wallet_balance: float
    total_spent: float
    total_earned: float
    verification_status: str
    created_at: datetime.datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Compute Nodes ---
class NodeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    region: str = "us-east"
    gpu_model: str = "NVIDIA RTX 4090"
    gpu_count: int = Field(default=1, ge=0, le=16)
    vram_gb: float = Field(default=24.0, ge=0.0)
    cpu_model: str = "AMD Ryzen 9 7950X"
    cpu_cores: int = Field(default=16, ge=1, le=512)
    ram_gb: float = Field(default=64.0, ge=1.0)
    storage_gb: float = Field(default=500.0, ge=10.0)
    price_per_hour: float = Field(default=0.45, gt=0.01, le=100.0)
    cloud_ref_price_per_hour: float = Field(default=1.85, gt=0.01)


class NodePublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    owner_id: str
    name: str
    hostname: str
    os_info: str
    region: str
    gpu_model: str
    gpu_count: int
    vram_gb: float
    cpu_model: str
    cpu_cores: int
    ram_gb: float
    storage_gb: float
    price_per_hour: float
    cloud_ref_price_per_hour: float
    status: str
    verification_tier: str
    docker_enabled: bool
    reliability_score: float
    total_jobs_completed: int
    total_uptime_hours: float
    is_demo: bool
    current_cpu_util: float
    current_ram_util: float
    current_gpu_util: float
    current_vram_used_gb: float
    current_temp_c: float
    last_heartbeat: datetime.datetime | None
    created_at: datetime.datetime


class NodeOwnerOut(NodePublicOut):
    node_token: str


class TelemetryPointOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    cpu_util: float
    ram_util: float
    gpu_util: float
    vram_used_gb: float
    temp_c: float
    timestamp: datetime.datetime


# --- Worker Agent ---
class AgentHeartbeatIn(BaseModel):
    hostname: str | None = None
    os_info: str | None = None
    gpu_model: str | None = None
    gpu_count: int | None = None
    vram_gb: float | None = None
    cpu_model: str | None = None
    cpu_cores: int | None = None
    ram_gb: float | None = None
    storage_gb: float | None = None
    docker_enabled: bool = True
    cpu_util: float = 0.0
    ram_util: float = 0.0
    gpu_util: float = 0.0
    vram_used_gb: float = 0.0
    temp_c: float = 42.0
    status: str = "online"


class AgentLogIn(BaseModel):
    stream: str = "stdout"
    message: str


class AgentCompleteIn(BaseModel):
    status: str = Field(pattern="^(completed|failed)$")
    exit_code: int = 0
    duration_seconds: float = Field(ge=0.0)
    isolation_mode: str = "docker"
    error_message: str | None = None


# --- Jobs & Matching ---
class MatchPreviewRequest(BaseModel):
    workload_type: str = "ai_inference"
    min_vram_gb: float = 0.0
    min_ram_gb: float = 4.0
    min_cpu_cores: int = 2
    max_price_per_hour: float = 10.0
    gpu_required: bool = True
    preferred_region: str | None = None


class MatchCandidateOut(BaseModel):
    node: NodePublicOut
    total_score: float
    cost_score: float
    performance_score: float
    reliability_score: float
    availability_score: float
    estimated_savings_pct: float
    reason: str


class JobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    workload_type: str = Field(default="ai_inference", pattern="^(ai_inference|ml_training|data_processing|custom_container)$")
    docker_image: str = "python:3.11-slim"
    command: str = Field(min_length=1)
    min_vram_gb: float = Field(default=0.0, ge=0.0)
    min_ram_gb: float = Field(default=4.0, ge=1.0)
    min_cpu_cores: int = Field(default=2, ge=1)
    max_price_per_hour: float = Field(default=10.0, gt=0.0)
    gpu_required: bool = True
    timeout_seconds: int = Field(default=300, ge=10, le=86400)
    target_node_id: str | None = None  # If None, use Intelligent Resource-Matching Engine
    preferred_region: str | None = None


class JobLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    job_id: str
    stream: str
    message: str
    timestamp: datetime.datetime


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    consumer_id: str
    node_id: str | None
    title: str
    workload_type: str
    docker_image: str
    command: str
    min_vram_gb: float
    min_ram_gb: float
    min_cpu_cores: int
    max_price_per_hour: float
    gpu_required: bool
    timeout_seconds: int
    status: str
    match_score: float
    isolation_mode: str
    started_at: datetime.datetime | None
    completed_at: datetime.datetime | None
    duration_seconds: float
    total_cost: float
    provider_payout_amount: float
    platform_fee_amount: float
    cloud_estimated_cost: float
    exit_code: int | None
    error_message: str | None
    created_at: datetime.datetime
    node_name: str | None = None
    node_gpu: str | None = None


# --- Billing & Trust ---
class TopUpRequest(BaseModel):
    amount: float = Field(gt=0.0, le=10000.0)


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    user_id: str
    job_id: str | None
    tx_type: str
    amount: float
    description: str
    created_at: datetime.datetime


class AuditEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    actor_id: str | None
    event_type: str
    target_type: str
    target_id: str
    details: str
    created_at: datetime.datetime
