import datetime
import secrets
import uuid
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc)


def gen_uuid() -> str:
    return str(uuid.uuid4())


def gen_node_token() -> str:
    return f"nxs_{secrets.token_urlsafe(24)}"


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="both", nullable=False)  # consumer | provider | both | admin
    wallet_balance: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    total_spent: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_earned: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="verified", nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    nodes: Mapped[list["ComputeNode"]] = relationship("ComputeNode", back_populates="owner", cascade="all, delete-orphan")
    jobs: Mapped[list["Job"]] = relationship("Job", back_populates="consumer", cascade="all, delete-orphan")
    transactions: Mapped[list["Transaction"]] = relationship("Transaction", back_populates="user", cascade="all, delete-orphan")


class ComputeNode(Base):
    __tablename__ = "compute_nodes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    owner_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    node_token: Mapped[str] = mapped_column(String(64), unique=True, index=True, default=gen_node_token)
    hostname: Mapped[str] = mapped_column(String(120), default="unknown-host")
    os_info: Mapped[str] = mapped_column(String(120), default="Linux")
    region: Mapped[str] = mapped_column(String(64), default="us-east")

    # Hardware specs
    gpu_model: Mapped[str] = mapped_column(String(120), default="None")
    gpu_count: Mapped[int] = mapped_column(Integer, default=1)
    vram_gb: Mapped[float] = mapped_column(Float, default=0.0)
    cpu_model: Mapped[str] = mapped_column(String(120), default="x86_64 CPU")
    cpu_cores: Mapped[int] = mapped_column(Integer, default=4)
    ram_gb: Mapped[float] = mapped_column(Float, default=16.0)
    storage_gb: Mapped[float] = mapped_column(Float, default=100.0)

    # Pricing & comparison
    price_per_hour: Mapped[float] = mapped_column(Float, default=0.45)
    cloud_ref_price_per_hour: Mapped[float] = mapped_column(Float, default=1.80)

    # Status & Trust
    status: Mapped[str] = mapped_column(String(32), default="offline", index=True)  # online | busy | offline
    verification_tier: Mapped[str] = mapped_column(String(32), default="verified")  # unverified | verified | enterprise
    docker_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    reliability_score: Mapped[float] = mapped_column(Float, default=99.2)
    total_jobs_completed: Mapped[int] = mapped_column(Integer, default=0)
    total_uptime_hours: Mapped[float] = mapped_column(Float, default=0.0)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)

    # Live telemetry snapshot
    current_cpu_util: Mapped[float] = mapped_column(Float, default=0.0)
    current_ram_util: Mapped[float] = mapped_column(Float, default=0.0)
    current_gpu_util: Mapped[float] = mapped_column(Float, default=0.0)
    current_vram_used_gb: Mapped[float] = mapped_column(Float, default=0.0)
    current_temp_c: Mapped[float] = mapped_column(Float, default=42.0)
    last_heartbeat: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    owner: Mapped["User"] = relationship("User", back_populates="nodes")
    telemetry: Mapped[list["NodeTelemetry"]] = relationship("NodeTelemetry", back_populates="node", cascade="all, delete-orphan")
    jobs: Mapped[list["Job"]] = relationship("Job", back_populates="node")


class NodeTelemetry(Base):
    __tablename__ = "node_telemetry"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(String(36), ForeignKey("compute_nodes.id", ondelete="CASCADE"), index=True)
    cpu_util: Mapped[float] = mapped_column(Float, default=0.0)
    ram_util: Mapped[float] = mapped_column(Float, default=0.0)
    gpu_util: Mapped[float] = mapped_column(Float, default=0.0)
    vram_used_gb: Mapped[float] = mapped_column(Float, default=0.0)
    temp_c: Mapped[float] = mapped_column(Float, default=40.0)
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    node: Mapped["ComputeNode"] = relationship("ComputeNode", back_populates="telemetry")


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    consumer_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    node_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("compute_nodes.id", ondelete="SET NULL"), nullable=True)

    title: Mapped[str] = mapped_column(String(160), nullable=False)
    workload_type: Mapped[str] = mapped_column(String(64), default="ai_inference")  # ai_inference | ml_training | data_processing | custom_container
    docker_image: Mapped[str] = mapped_column(String(255), default="python:3.11-slim")
    command: Mapped[str] = mapped_column(Text, nullable=False)

    # Requirements
    min_vram_gb: Mapped[float] = mapped_column(Float, default=0.0)
    min_ram_gb: Mapped[float] = mapped_column(Float, default=4.0)
    min_cpu_cores: Mapped[int] = mapped_column(Integer, default=2)
    max_price_per_hour: Mapped[float] = mapped_column(Float, default=5.0)
    gpu_required: Mapped[bool] = mapped_column(Boolean, default=True)
    timeout_seconds: Mapped[int] = mapped_column(Integer, default=300)

    # Execution & Billing
    status: Mapped[str] = mapped_column(String(32), default="queued", index=True)  # queued | matched | running | completed | failed | cancelled
    match_score: Mapped[float] = mapped_column(Float, default=0.0)
    isolation_mode: Mapped[str] = mapped_column(String(64), default="docker")  # docker | sandbox_subprocess
    started_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    total_cost: Mapped[float] = mapped_column(Float, default=0.0)
    provider_payout_amount: Mapped[float] = mapped_column(Float, default=0.0)
    platform_fee_amount: Mapped[float] = mapped_column(Float, default=0.0)
    cloud_estimated_cost: Mapped[float] = mapped_column(Float, default=0.0)
    exit_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    consumer: Mapped["User"] = relationship("User", back_populates="jobs")
    node: Mapped["ComputeNode | None"] = relationship("ComputeNode", back_populates="jobs")
    logs: Mapped[list["JobLog"]] = relationship("JobLog", back_populates="job", cascade="all, delete-orphan")


class JobLog(Base):
    __tablename__ = "job_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), index=True)
    stream: Mapped[str] = mapped_column(String(16), default="stdout")  # stdout | stderr | system
    message: Mapped[str] = mapped_column(Text, nullable=False)
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    job: Mapped["Job"] = relationship("Job", back_populates="logs")


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    job_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True)
    tx_type: Mapped[str] = mapped_column(String(32), nullable=False)  # deposit | job_charge | provider_earning | payout | refund
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    user: Mapped["User"] = relationship("User", back_populates="transactions")


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    actor_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    target_type: Mapped[str] = mapped_column(String(64), nullable=False)
    target_id: Mapped[str] = mapped_column(String(64), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
