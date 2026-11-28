from flask_login import UserMixin
from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime
from app.db import Base


class AdminUser(UserMixin, Base):
    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))

class Scenario(Base):
    __tablename__ = "scenarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    question: Mapped[str] = mapped_column(Text)
    context: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    options: Mapped[list["AnswerOption"]] = relationship(
        back_populates="scenario",
        cascade="all, delete-orphan",
        order_by="AnswerOption.id",
    )

class AnswerOption(Base):
    __tablename__ = "answer_options"
    __table_args__ = (
        CheckConstraint("score IN (0, 1, 3)", name="ck_option_score"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    scenario_id: Mapped[int] = mapped_column(ForeignKey("scenarios.id", ondelete="CASCADE"))
    text: Mapped[str] = mapped_column(Text)
    score: Mapped[int]
    feedback: Mapped[str] = mapped_column(Text)

    scenario: Mapped["Scenario"] = relationship(back_populates="options")


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(Text, unique=True)


class QuizAttempts(Base):
    __tablename__ = "quiz_attempts" # may want other types of attempts like login attempts
    __table_args__ = ( 
            CheckConstraint("score BETWEEN 0 and 30", name="ck_attempt_score"),
        )

    id: Mapped[int] = mapped_column(primary_key=True)
    participant_id: Mapped[str] = mapped_column(String(64), index=True)
    team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"))
    score: Mapped[int]
    date_completed: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    answers: Mapped[list["AnswerAttempts"]] = relationship(cascade="all, delete-orphan")


class AnswerAttempts(Base):
    __tablename__ = "answer_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("quiz_attempts.id", ondelete="CASCADE"))
    answer_option_id: Mapped[int] = mapped_column(ForeignKey("answer_options.id"))


