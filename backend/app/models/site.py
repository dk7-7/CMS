"""SQLAlchemy ORM models for Multi-Page Sites, Shared Blocks, Releases, and Redirects."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Site(Base):
    __tablename__ = "sites"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    home_page_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("pages.id", ondelete="SET NULL", deferrable=True, initially="DEFERRED"),
        nullable=True,
    )
    active_release_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("site_releases.id", ondelete="SET NULL"),
        nullable=True,
    )
    theme: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    nav: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    settings: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    blocks: Mapped[List["SiteBlock"]] = relationship("SiteBlock", back_populates="site", cascade="all, delete-orphan")
    releases: Mapped[List["SiteRelease"]] = relationship(
        "SiteRelease",
        back_populates="site",
        foreign_keys="SiteRelease.site_id",
        cascade="all, delete-orphan",
        order_by="SiteRelease.release_number.desc()",
    )
    redirects: Mapped[List["PageRedirect"]] = relationship(
        "PageRedirect", back_populates="site", cascade="all, delete-orphan"
    )


class SiteBlock(Base):
    __tablename__ = "site_blocks"
    __table_args__ = (
        UniqueConstraint("site_id", "name", name="uq_site_block_name"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    site_id: Mapped[UUID] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    block_type: Mapped[str] = mapped_column(String(40), default="custom", nullable=False)
    json_tree: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    compiled_css: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    css_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    site: Mapped["Site"] = relationship("Site", back_populates="blocks")


class SiteRelease(Base):
    __tablename__ = "site_releases"
    __table_args__ = (
        UniqueConstraint("site_id", "release_number", name="uq_site_release_number"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    site_id: Mapped[UUID] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False, index=True)
    release_number: Mapped[int] = mapped_column(Integer, nullable=False)
    manifest: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    theme_css: Mapped[str] = mapped_column(Text, nullable=False)
    theme_css_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    block_hashes: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    published_by_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    change_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    site: Mapped["Site"] = relationship("Site", back_populates="releases", foreign_keys=[site_id])


class PageRedirect(Base):
    __tablename__ = "page_redirects"
    __table_args__ = (
        UniqueConstraint("site_id", "from_path", name="uq_site_from_path"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    site_id: Mapped[UUID] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False, index=True)
    from_path: Mapped[str] = mapped_column(String(255), nullable=False)
    to_path: Mapped[str] = mapped_column(String(255), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, default=302, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    promoted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    site: Mapped["Site"] = relationship("Site", back_populates="redirects")
