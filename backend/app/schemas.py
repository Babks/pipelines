"""Общий контракт параметров вмятин для API и Excel."""
from pydantic import BaseModel, Field
from typing import Literal

class DentMaterial(BaseModel):
    youngMpa: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    yieldMpa: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    tensileMpa: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    limitStrain: float | None = Field(default=None, gt=0, lt=1, allow_inf_nan=False)
    toughness: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    workingPressure: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    steel: Literal['domestic','imported'] | None = None


class DentAssessment(BaseModel):
    pressureSource: Literal['manual','anom.pd','anom.maop','anom.psw','weld.pd','weld.maop','weld.psw'] = 'manual'
    material: DentMaterial | None = None
    evidence: str = Field(min_length=10, max_length=2000)
    secondary: Literal['absent','present','unknown'] = 'absent'
    surfaceDepthMm: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    sector: Literal['upper','lower','unknown'] = 'unknown'
    weldZone: Literal['yes','no','unknown'] = 'unknown'


